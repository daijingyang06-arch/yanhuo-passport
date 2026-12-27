import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Video,
} from 'lucide-react';
import type { ChallengeDetail, MatchResult } from '../../shared/types';
import { useCatalog } from '../CatalogContext';
import { getChallenge, reviewChallenge, uploadChallengeClip } from '../api';
import { EvidenceCompare } from '../components/EvidenceCompare';
import { CameraRecorder } from '../components/CameraRecorder';
import { CaptureMedia } from '../components/FindingCard';
import { ErrorState, LoadingState } from '../components/States';
import {
  captureLabel,
  cn,
  copyText,
  formatShortDate,
  matchClass,
  matchLabel,
  publicUrl,
  qualitySummary,
} from '../lib';

const CHALLENGE_STEPS = ['发起挑战', '卖家录制', '买家核验'];

function ChallengeProgress({ status }: { status: string }) {
  const active = status === 'pending' ? 1 : status === 'submitted' ? 2 : 3;
  return (
    <ol className="challenge-progress">
      {CHALLENGE_STEPS.map((step, index) => (
        <li
          key={step}
          className={cn(index < active && 'is-done', index === active && 'is-active')}
          aria-current={index === active ? 'step' : undefined}
        >
          <span>{index < active ? <Check size={13} strokeWidth={3} /> : index + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}

export function ChallengePage() {
  const catalog = useCatalog();
  const { id } = useParams();
  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [reviewResult, setReviewResult] = useState<MatchResult>('match');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getChallenge(id)
      .then((data) => {
        if (!active) return;
        setChallenge(data);
        if (data.result) setReviewResult(data.result.result);
        setReviewNote(data.result?.note ?? '');
      })
      .catch((caught) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : '挑战加载失败');
      });
    return () => {
      active = false;
    };
  }, [id]);

  const originalCaptures = useMemo(() => {
    if (!challenge) return [];
    const stepKeys = new Set(challenge.items.flatMap((item) => item.stepKeys));
    return catalog.captureSteps
      .filter((step) => stepKeys.has(step.key))
      .map((step) => challenge.passport.captures.find((capture) => capture.stepKey === step.key))
      .filter((capture): capture is NonNullable<typeof capture> => Boolean(capture));
  }, [catalog.captureSteps, challenge]);

  if (!id) return null;
  if (loadError && !challenge) {
    return (
      <div className="challenge-page">
        <ErrorState message={loadError} />
      </div>
    );
  }
  if (!challenge) {
    return (
      <div className="challenge-page">
        <LoadingState label="正在打开挑战记录…" />
      </div>
    );
  }

  const link = publicUrl(`/challenge/${challenge.id}`);
  const passportPath = `/p/${challenge.passportSlug}`;

  const handleCopy = async () => {
    const ok = await copyText(link);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleUpload = async (payload: {
    clip: Blob;
    poster: Blob;
    durationMs: number;
    quality: unknown;
  }) => {
    const updated = await uploadChallengeClip(challenge.id, {
      nonce: challenge.nonce,
      clip: payload.clip,
      poster: payload.poster,
      durationMs: payload.durationMs,
      quality: payload.quality,
    });
    setChallenge(updated);
  };

  const handleReview = async () => {
    setReviewing(true);
    setError('');
    try {
      const updated = await reviewChallenge(challenge.id, reviewResult, reviewNote);
      setChallenge(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '提交核验失败');
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="challenge-page">
      {challenge.clipPath && !challenge.passport.isDemo && <EvidenceCompare kind="challenge" id={challenge.id}/> }
      <div className="flow-topline">
        <Link to={passportPath} className="back-link">
          <ArrowLeft size={16} />
          返回商品护照
        </Link>
        <span className="flow-topline-note">
          <Lock size={14} />
          挑战编号 {challenge.id}
        </span>
      </div>

      <ChallengeProgress status={challenge.status} />

      <div className="challenge-heading">
        <div>
          <p className="eyebrow">LIVE CHALLENGE</p>
          <h1>
            {challenge.status === 'pending' ? (
              <>
                让卖家，
                <br />
                再拍一次。
              </>
            ) : (
              <>
                同一件商品，
                <br />
                对得上吗？
              </>
            )}
          </h1>
        </div>
        <div className="challenge-heading-side">
          <p>
            {challenge.passport.modelName} · {challenge.passport.storage} · 卖家{' '}
            {challenge.passport.sellerName}
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? '已复制挑战链接' : '复制挑战链接'}
          </button>
        </div>
      </div>

      {challenge.passport.isDemo && (
        <div className="notice notice-demo">
          <Sparkles size={17} />
          示例挑战：画面与挑战项目仅用于演示完整流程。
        </div>
      )}

      {error && (
        <div className="notice notice-error">
          <TriangleAlert size={17} />
          {error}
        </div>
      )}

      {challenge.status === 'pending' ? (
        <>
          <div className="challenge-share-band">
            <div>
              <span className="eyebrow">SHARE WITH THE SELLER</span>
              <strong>把挑战链接发给卖家，由卖家完成录制。</strong>
              <p>买家无需把账号密码交给任何人。卖家只需要打开链接、允许摄像头、按清单拍摄。</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleCopy}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? '已复制' : '复制挑战链接'}
            </button>
          </div>

          <div className="challenge-grid">
            <section className="challenge-panel">
              <div className="challenge-panel-head">
                <div>
                  <p className="eyebrow">CHALLENGE ITEMS</p>
                  <h2>请卖家展示这些</h2>
                </div>
                <span className="mini-pill">{challenge.items.length} 项</span>
              </div>
              <div className="challenge-item-list">
                {challenge.items.map((item) => (
                  <div className="challenge-item" key={item.key}>
                    <span className="challenge-item-check">
                      <Check size={15} strokeWidth={3} />
                    </span>
                    <div>
                      <strong>{item.label}</strong>
                      <p>{item.description}</p>
                      <div className="challenge-item-steps">
                        {item.stepKeys.map((stepKey) => (
                          <span key={stepKey}>{captureLabel(stepKey)}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="challenge-code-card">
                <div>
                  <span className="eyebrow">ONE-TIME CODE</span>
                  <strong>{challenge.nonce}</strong>
                </div>
                <p>录制时，系统会把口令写进画面。它用于绑定本次挑战，不代表身份认证。</p>
              </div>
              <div className="challenge-original-links">
                <span>原始证据</span>
                {challenge.items.slice(0, 3).map((item) => (
                  <span key={item.key} className="challenge-step-chip">
                    {captureLabel(item.stepKeys[0])}
                  </span>
                ))}
              </div>
            </section>

            <section className="challenge-panel challenge-record-panel">
              <div className="challenge-panel-head">
                <div>
                  <p className="eyebrow">SELLER RECORDING</p>
                  <h2>卖家录制挑战</h2>
                </div>
                <span className="mini-pill mini-pill-dark">
                  <Video size={13} />
                  连续录制
                </span>
              </div>
              <p className="challenge-panel-lede">
                请按清单依次展示。不要使用相册视频，也不要剪辑。录满后点击提交。
              </p>
              <CameraRecorder
                durationSec={30} manualStop
                nonce={challenge.nonce}
                title="实时挑战"
                onRecorded={handleUpload}
                hint="挑战视频会与原始护照放在一起展示给买家。"
              />
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="challenge-compare-head">
            <div>
              <span className="eyebrow">SIDE BY SIDE</span>
              <strong>把原始证据与挑战视频放在一起看。</strong>
            </div>
            <span className={cn('match-pill', challenge.result && matchClass(challenge.result.result))}>
              {challenge.result ? matchLabel(challenge.result.result) : '等待买家核验'}
            </span>
          </div>

          <div className="challenge-compare-grid">
            <section className="challenge-panel">
              <div className="challenge-panel-head">
                <div>
                  <p className="eyebrow">ORIGINAL EVIDENCE</p>
                  <h2>原始护照</h2>
                </div>
                <Link to={passportPath} className="text-link">
                  打开护照 <ArrowUpRight size={15} />
                </Link>
              </div>
              {originalCaptures.length > 0 ? (
                <div className="challenge-original-grid">
                  {originalCaptures.map((capture) => (
                    <CaptureMedia
                      key={capture.stepKey}
                      capture={capture}
                      label={captureLabel(capture.stepKey)}
                      compact
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-inline">
                  <TriangleAlert size={18} />
                  <p>原始护照中没有这些项目的拍摄记录。</p>
                </div>
              )}
              <div className="challenge-item-list challenge-item-list-compact">
                {challenge.items.map((item) => (
                  <div className="challenge-item" key={item.key}>
                    <span className="challenge-item-check">
                      <Check size={15} strokeWidth={3} />
                    </span>
                    <div>
                      <strong>{item.label}</strong>
                      <p>{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="challenge-panel">
              <div className="challenge-panel-head">
                <div>
                  <p className="eyebrow">CHALLENGE VIDEO</p>
                  <h2>挑战记录</h2>
                </div>
                <span className="mini-pill">口令 {challenge.nonce}</span>
              </div>
              <div className="challenge-video-box">
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={challenge.posterPath ?? undefined}
                  src={challenge.clipPath ?? undefined}
                />
              </div>
              <div className="challenge-video-meta">
                <span>
                  <Lock size={14} />
                  口令 {challenge.nonce}
                </span>
                <span>
                  <ShieldCheck size={14} />
                  {challenge.hash ? `SHA ${challenge.hash.slice(0, 10)}…` : '已记录'}
                </span>
                <span>{formatShortDate(challenge.submittedAt)}</span>
              </div>
              {challenge.quality && (
                <p className="challenge-quality">{qualitySummary(challenge.quality)}</p>
              )}
              {challenge.status === 'submitted' ? (
                <div className="challenge-review">
                  <h3>这次对得上吗？</h3>
                  <div className="review-options">
                    {(
                      [
                        { value: 'match', label: '一致', hint: '序列号、外观与配件都与护照相符' },
                        { value: 'mismatch', label: '发现不一致', hint: '有调包、额外瑕疵或配件缺失' },
                        { value: 'unclear', label: '无法判断', hint: '画面不足，需要补拍' },
                      ] as Array<{ value: MatchResult; label: string; hint: string }>
                    ).map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        className={cn(
                          'review-option',
                          reviewResult === option.value && 'is-selected',
                          `review-${option.value}`,
                        )}
                        onClick={() => setReviewResult(option.value)}
                      >
                        <span>{option.label}</span>
                        <small>{option.hint}</small>
                      </button>
                    ))}
                  </div>
                  <label className="text-field">
                    <span>补充说明（可选）</span>
                    <textarea
                      rows={3}
                      value={reviewNote}
                      onChange={(event) => setReviewNote(event.target.value)}
                      placeholder="例如：序列号一致，但屏幕左下角多了一道新划痕。"
                      maxLength={500}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={handleReview}
                    disabled={reviewing}
                  >
                    {reviewing ? '正在提交…' : '提交核验结果'}
                    {!reviewing && <Send size={16} />}
                  </button>
                  <p className="challenge-review-note">
                    核验结果会和挑战视频一起记录在证据包里。这不是平台仲裁，而是买家自己的确认。
                  </p>
                </div>
              ) : (
                <div className={cn('review-result-banner', challenge.result && matchClass(challenge.result.result))}>
                  <div>
                    <CheckCircle2 size={19} />
                    <strong>{matchLabel(challenge.result?.result)}</strong>
                  </div>
                  {challenge.result?.note && <p>{challenge.result.note}</p>}
                  <div className="review-result-actions">
                    <Link to={`/evidence/${challenge.passportSlug}`} className="text-link">
                      <FileText size={15} />
                      打开证据包
                    </Link>
                    <Link to={`/unbox/${challenge.passportSlug}`} className="text-link">
                      <ArrowRight size={15} />
                      继续封条与开箱
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>

          <div className="challenge-bottom-note">
            <MessageCircle size={15} />
            <span>
              如果对不上，保留这一页和商品护照，再继续开箱记录。证据包会把它们放在同一条时间线上。
            </span>
          </div>
        </>
      )}
    </div>
  );
}
