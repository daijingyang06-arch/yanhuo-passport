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
  Info,
  Lock,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Truck,
  Video,
} from 'lucide-react';
import type { MatchResult, PassportDetail } from '../../shared/types';
import { getPublicPassport, sealPassport, submitUnboxing } from '../api';
import { EvidenceCompare } from '../components/EvidenceCompare';
import { CameraRecorder } from '../components/CameraRecorder';
import { ErrorState, LoadingState } from '../components/States';
import { cn, copyText, formatShortDate, makeSealCode, matchLabel, publicUrl } from '../lib';

function MatchSelector({
  label,
  value,
  onChange,
}: {
  label: string;
  value: MatchResult | null;
  onChange: (value: MatchResult) => void;
}) {
  const options: Array<{ value: MatchResult; label: string; hint: string }> = [
    { value: 'match', label: '一致', hint: '与护照记录相符' },
    { value: 'mismatch', label: '不一致', hint: '发现差异' },
    { value: 'unclear', label: '无法判断', hint: '画面不足' },
  ];
  return (
    <div className="unbox-match">
      <div className="field-label">{label}</div>
      <div className="unbox-match-options">
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            className={cn(
              'unbox-match-option',
              value === option.value && 'is-selected',
              `review-${option.value}`,
            )}
            onClick={() => onChange(option.value)}
          >
            <strong>{option.label}</strong>
            <small>{option.hint}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

export function UnboxPage() {
  const { slug } = useParams();
  const [detail, setDetail] = useState<PassportDetail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [sealInput, setSealInput] = useState('');
  const [sealing, setSealing] = useState(false);
  const [sealError, setSealError] = useState('');
  const [unboxClip, setUnboxClip] = useState<{
    blob: Blob;
    poster: Blob;
    durationMs: number;
  } | null>(null);
  const [unboxPreview, setUnboxPreview] = useState('');
  const [unboxPosterPreview, setUnboxPosterPreview] = useState('');
  const [serialMatch, setSerialMatch] = useState<MatchResult | null>(null);
  const [appearanceMatch, setAppearanceMatch] = useState<MatchResult | null>(null);
  const [unboxNote, setUnboxNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unboxError, setUnboxError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    getPublicPassport(slug)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((caught) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : '护照加载失败');
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!unboxClip) {
      setUnboxPreview('');
      setUnboxPosterPreview('');
      return;
    }
    const videoUrl = URL.createObjectURL(unboxClip.blob);
    const posterUrl = URL.createObjectURL(unboxClip.poster);
    setUnboxPreview(videoUrl);
    setUnboxPosterPreview(posterUrl);
    return () => {
      URL.revokeObjectURL(videoUrl);
      URL.revokeObjectURL(posterUrl);
    };
  }, [unboxClip]);

  const sealStatus = useMemo(() => {
    if (!detail) return 'waiting';
    if (detail.unboxing) return 'unboxed';
    if (detail.seal.sealId && detail.seal.videoPath) return 'ready';
    if (detail.seal.sealId) return 'sealed';
    return 'waiting';
  }, [detail]);

  if (!slug) return null;
  if (loadError && !detail) {
    return (
      <div className="unbox-page">
        <ErrorState message={loadError} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="unbox-page">
        <LoadingState label="正在打开封条与开箱记录…" />
      </div>
    );
  }

  const passportPath = `/p/${detail.slug}`;
  const challengeLink = publicUrl(`/p/${detail.slug}`);
  const sealId = detail.seal.sealId;

  const handleRegisterSeal = async () => {
    if (!sealInput.trim()) {
      setSealError('请填写封条编号，或将编号写在一次性防拆封条上。');
      return;
    }
    setSealError('');
    setSealing(true);
    try {
      const updated = await sealPassport(detail.slug!, sealInput);
      setDetail(updated);
    } catch (caught) {
      setSealError(caught instanceof Error ? caught.message : '登记封条失败');
    } finally {
      setSealing(false);
    }
  };

  const handleSealVideo = async (payload: { clip: Blob; poster: Blob }) => {
    if (!sealId) return;
    const updated = await sealPassport(detail.slug!, sealId, {
      video: payload.clip,
      poster: payload.poster,
    });
    setDetail(updated);
  };

  const handleCopy = async () => {
    const ok = await copyText(challengeLink);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleUnboxSubmit = async () => {
    if (!unboxClip) {
      setUnboxError('请先录制连续开箱视频。');
      return;
    }
    if (!serialMatch || !appearanceMatch) {
      setUnboxError('请选择序列号与外观的核对结果。');
      return;
    }
    setUnboxError('');
    setSubmitting(true);
    try {
      const updated = await submitUnboxing(detail.slug!, {
        serialMatch,
        appearanceMatch,
        note: unboxNote.trim(),
        video: unboxClip.blob,
        poster: unboxClip.poster,
      });
      setDetail(updated);
      setUnboxClip(null);
    } catch (caught) {
      setUnboxError(caught instanceof Error ? caught.message : '提交开箱核验失败');
    } finally {
      setSubmitting(false);
    }
  };

  const unboxing = detail.unboxing;

  return (
    <div className="unbox-page">
      {!detail.isDemo && detail.seal.videoPath && <EvidenceCompare kind="delivery" id={slug} compareSeal compareUnbox={!!unboxing?.videoPath}/> }
      <div className="flow-topline">
        <Link to={passportPath} className="back-link">
          <ArrowLeft size={16} />
          返回商品护照
        </Link>
        <span className="flow-topline-note">
          <Lock size={14} />
          成交后 · 证据接力
        </span>
      </div>

      <div className="unbox-heading">
        <div>
          <p className="eyebrow">SEAL & UNBOXING</p>
          <h1>
            从发货到开箱，
            <br />
            把同一件商品接上。
          </h1>
        </div>
        <div className="unbox-heading-side">
          <p>
            {detail.modelName} · {detail.storage} · 卖家 {detail.sellerName}
          </p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? '已复制' : '复制护照链接'}
          </button>
        </div>
      </div>

      {detail.isDemo && (
        <div className="notice notice-demo">
          <Sparkles size={17} />
          示例流程：封条编号与开箱画面仅用于演示，不会产生真实物流。
        </div>
      )}

      <div className="delivery-steps">
        <div className={cn('delivery-step', detail.seal.sealId && 'is-done')}>
          <span>{detail.seal.sealId ? <Check size={14} strokeWidth={3} /> : 1}</span>
          <div>
            <strong>卖家登记封条</strong>
            <small>把编号写在一次性防拆封条上</small>
          </div>
        </div>
        <div className={cn('delivery-step', detail.seal.videoPath && 'is-done')}>
          <span>{detail.seal.videoPath ? <Check size={14} strokeWidth={3} /> : 2}</span>
          <div>
            <strong>发货前封样记录</strong>
            <small>展示封条与包装</small>
          </div>
        </div>
        <div className={cn('delivery-step', unboxing && 'is-done')}>
          <span>{unboxing ? <Check size={14} strokeWidth={3} /> : 3}</span>
          <div>
            <strong>买家连续开箱</strong>
            <small>先拍封条，再拆封核对</small>
          </div>
        </div>
        <div className={cn('delivery-step', unboxing && 'is-done')}>
          <span>{unboxing ? <Check size={14} strokeWidth={3} /> : 4}</span>
          <div>
            <strong>生成证据包</strong>
            <small>把这一路记录放在一起</small>
          </div>
        </div>
      </div>

      <div className="unbox-layout">
        <section className="unbox-panel">
          <div className="unbox-panel-head">
            <div className="unbox-panel-title">
              <span className="unbox-step-number">01</span>
              <div>
                <p className="eyebrow">SELLER SIDE</p>
                <h2>发货前封样</h2>
              </div>
            </div>
            <span className="mini-pill">
              {sealStatus === 'waiting' ? '等待卖家' : sealStatus === 'sealed' ? '封条已登记' : sealStatus === 'ready' ? '封样已记录' : '已完成开箱'}
            </span>
          </div>
          <p className="unbox-panel-lede">
            使用一次性防拆封条，把编号写在封条和快递面单备注里。先登记编号，
            再录制一段展示封条与包装的视频。
          </p>

          {!sealId ? (
            <div className="seal-form">
              <label className="text-field">
                <span>封条编号</span>
                <div className="seal-input-row">
                  <input
                    type="text"
                    value={sealInput}
                    onChange={(event) => setSealInput(event.target.value.toUpperCase())}
                    placeholder="例如 YH-8F3-K2P"
                    maxLength={24}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSealInput(makeSealCode())}
                  >
                    生成编号
                  </button>
                </div>
              </label>
              <p className="field-help">
                请把这个编号真实写在防拆封条上。没有实物封条时，也可以先用带编号的封签袋。
              </p>
              {sealError && <p className="form-error">{sealError}</p>}
              <button type="button" className="btn btn-primary" onClick={handleRegisterSeal} disabled={sealing}>
                {sealing ? '正在登记…' : '登记封条编号'}
                {!sealing && <ArrowRight size={16} />}
              </button>
            </div>
          ) : (
            <>
              <div className="seal-registered">
                <div>
                  <span>封条编号</span>
                  <strong>{sealId}</strong>
                </div>
                <div>
                  <span>登记时间</span>
                  <strong>{formatShortDate(detail.seal.sealedAt)}</strong>
                </div>
              </div>
              {!detail.seal.videoPath && !unboxing && (
                <div className="seal-video-record">
                  <div className="unbox-subhead">
                    <span className="eyebrow">PACKING FOOTAGE</span>
                    <h3>录制发货前封样视频</h3>
                  </div>
                  <CameraRecorder
                    durationSec={90} manualStop
                    nonce={sealId}
                    title="发货前封样"
                    onRecorded={handleSealVideo}
                    hint="视频会记录封条、包装和封条编号。"
                  />
                </div>
              )}
              {detail.seal.videoPath && (
                <div className="seal-video-preview">
                  <div className="unbox-subhead">
                    <span className="eyebrow">PACKING FOOTAGE</span>
                    <h3>发货前封样视频</h3>
                  </div>
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    poster={detail.seal.posterPath ?? undefined}
                    src={detail.seal.videoPath}
                  />
                  <p>
                    <ShieldCheck size={14} />
                    封条编号 {sealId}
                    {detail.seal.videoHash ? ` · SHA ${detail.seal.videoHash.slice(0, 10)}…` : ''}
                  </p>
                </div>
              )}
              {unboxing && (
                <div className="seal-locked-note">
                  <CheckCircle2 size={16} />
                  开箱核验已提交，封条与封样记录不能再修改。
                </div>
              )}
            </>
          )}
        </section>

        <section className="unbox-panel unbox-buyer-panel">
          <div className="unbox-panel-head">
            <div className="unbox-panel-title">
              <span className="unbox-step-number">02</span>
              <div>
                <p className="eyebrow">BUYER SIDE</p>
                <h2>收货开箱核对</h2>
              </div>
            </div>
            <span className="mini-pill">
              {unboxing ? '已核对' : sealId ? '等待买家' : '等待封条'}
            </span>
          </div>
          <p className="unbox-panel-lede">
            收到包裹后，先不要拆。从封条完整入镜开始连续录制，拆开后核对序列号、
            外观和配件。发现差异时，不要删除这一段视频。
          </p>

          {!sealId ? (
            <div className="unbox-disabled">
              <Lock size={22} />
              <strong>等待卖家登记封条</strong>
              <p>卖家完成封样后，刷新这一页，就可以开始录制开箱。</p>
            </div>
          ) : !detail.seal.videoPath && !unboxing ? (
            <div className="unbox-disabled">
              <Video size={22} />
              <strong>等待卖家完成发货前封样视频</strong>
              <p>封条编号已经登记。卖家录完封样视频后，买家就可以开始连续开箱。</p>
            </div>
          ) : unboxing ? (
            <div className="unbox-result">
              <div className="unbox-result-head">
                <CheckCircle2 size={22} />
                <div>
                  <strong>开箱核验已提交</strong>
                  <p>{formatShortDate(unboxing.submittedAt)} · 封条 {unboxing.sealId}</p>
                </div>
              </div>
              <div className="unbox-result-grid">
                <div className={cn('unbox-result-item', `match-${unboxing.serialMatch}`)}>
                  <span>序列号</span>
                  <strong>{matchLabel(unboxing.serialMatch)}</strong>
                </div>
                <div className={cn('unbox-result-item', `match-${unboxing.appearanceMatch}`)}>
                  <span>外观</span>
                  <strong>{matchLabel(unboxing.appearanceMatch)}</strong>
                </div>
              </div>
              {unboxing.note && <p className="unbox-result-note">{unboxing.note}</p>}
              {unboxing.videoPath && (
                <video
                  className="unbox-result-video"
                  controls
                  playsInline
                  preload="metadata"
                  poster={unboxing.posterPath ?? undefined}
                  src={unboxing.videoPath}
                />
              )}
              <div className="unbox-result-actions">
                <Link to={`/evidence/${detail.slug}`} className="btn btn-primary btn-block">
                  <FileText size={17} />
                  打开证据包
                </Link>
                {unboxing.serialMatch === 'mismatch' || unboxing.appearanceMatch === 'mismatch' ? (
                  <p className="unbox-mismatch-note">
                    <TriangleAlert size={15} />
                    发现不一致：保留快递面单、封条与开箱视频，证据包已准备好用于沟通或申诉。
                  </p>
                ) : (
                  <p className="unbox-ok-note">
                    <CheckCircle2 size={15} />
                    这次交接已接上。证据包里会保留原始护照、挑战记录与开箱结果。
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="unbox-seal-chip">
                <ShieldCheck size={16} />
                先对一下封条编号：<strong>{sealId}</strong>
              </div>
              {!unboxClip ? (
                <CameraRecorder
                  durationSec={120} manualStop
                  nonce={sealId}
                  title="收货开箱核对"
                  onRecorded={(payload) => {
                    setUnboxClip({
                      blob: payload.clip,
                      poster: payload.poster,
                      durationMs: payload.durationMs,
                    });
                  }}
                  hint="从封条完整入镜开始，连续录制拆封过程。"
                />
              ) : (
                <div className="unbox-recorded">
                  <div className="unbox-recorded-head">
                    <span>
                      <Video size={16} />
                      开箱视频已录制
                    </span>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setUnboxClip(null)}
                    >
                      <RefreshCw size={14} />
                      重新录制
                    </button>
                  </div>
                  {unboxPreview && (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={unboxPosterPreview || undefined}
                      src={unboxPreview}
                    />
                  )}
                  <MatchSelector label="序列号是否一致" value={serialMatch} onChange={setSerialMatch} />
                  <MatchSelector label="外观是否与护照相符" value={appearanceMatch} onChange={setAppearanceMatch} />
                  <label className="text-field">
                    <span>补充说明（可选）</span>
                    <textarea
                      rows={3}
                      value={unboxNote}
                      onChange={(event) => setUnboxNote(event.target.value)}
                      placeholder="例如：封条完整，序列号一致，但边框多了一道新磕碰。"
                      maxLength={600}
                    />
                  </label>
                  {unboxError && <p className="form-error">{unboxError}</p>}
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={handleUnboxSubmit}
                    disabled={submitting}
                  >
                    {submitting ? '正在提交…' : '提交开箱核验'}
                    {!submitting && <ArrowRight size={16} />}
                  </button>
                  <p className="challenge-review-note">
                    提交后会生成可打印的证据包。请保留原始开箱视频，不要在提交后删除。
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <div className="unbox-bottom">
        <Link to={`/evidence/${detail.slug}`} className="text-link">
          <FileText size={15} />
          查看完整证据包
        </Link>
        <span>
          <Truck size={15} />
          物流与交易仍在原平台完成。
        </span>
        <span>
          <Info size={15} />
          封条和开箱记录只用于证据留存，不替代平台仲裁。
        </span>
      </div>
    </div>
  );
}
