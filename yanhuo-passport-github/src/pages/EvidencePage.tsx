import { RecordSummary } from '../components/HardwareLab';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Lock,
  PackageCheck,
  Printer,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import type { ChallengeDetail, PassportDetail } from '../../shared/types';
import { getChallenge, getPublicPassport } from '../api';
import { ScoreRing } from '../components/ScoreRing';
import { ErrorState, LoadingState } from '../components/States';
import {
  analysisModeLabel,
  captureLabel,
  displayGradeLabel,
  formatCNY,
  formatDate,
  formatShortDate,
  matchClass,
  matchLabel,
  shortHash,
  sourceLabel,
} from '../lib';

export function EvidencePage() {
  const { slug } = useParams();
  const [detail, setDetail] = useState<PassportDetail | null>(null);
  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    getPublicPassport(slug)
      .then(async (data) => {
        if (!active) return;
        setDetail(data);
        if (data.latestChallenge?.id) {
          try {
            const challengeData = await getChallenge(data.latestChallenge.id);
            if (active) setChallenge(challengeData);
          } catch {
            // The evidence pack can still render without the challenge detail.
          }
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : '证据包加载失败');
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (!slug) return null;
  if (error && !detail) {
    return (
      <div className="evidence-page">
        <ErrorState message={error} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="evidence-page">
        <LoadingState label="正在整理证据包…" />
      </div>
    );
  }

  const majorCount = detail.findings.filter((finding) => finding.severity === 'major').length;
  const minorCount = detail.findings.filter((finding) => finding.severity === 'minor').length;
  const order = detail.captures;
  const timeline = detail.audit;
  const unboxAnalysis = timeline.findLast(event => event.type === 'unbox_ai_analysis'
    && !!detail.unboxing?.videoPath && event.detail?.unboxPath === detail.unboxing.videoPath
    && event.detail?.sealPath === detail.seal.videoPath);
  const unboxSummary = typeof unboxAnalysis?.detail?.summary === 'string' ? unboxAnalysis.detail.summary : null;
  const unboxReferences = Array.isArray(unboxAnalysis?.detail?.evidence)
    ? unboxAnalysis.detail.evidence.filter((item): item is string => typeof item === 'string')
    : [];

  return (
    <div className="evidence-page">
      <div className="evidence-topbar">
        <Link to={`/p/${detail.slug}`} className="back-link">
          <ArrowLeft size={16} />
          返回商品护照
        </Link>
        <div className="evidence-topbar-actions">
          <Link to={`/unbox/${detail.slug}`} className="btn btn-ghost btn-sm">
            <PackageCheck size={15} />
            封条与开箱
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
            <Printer size={15} />
            打印 / 保存 PDF
          </button>
        </div>
      </div>

      <article className="evidence-sheet">
        <header className="evidence-sheet-head">
          <div>
            <div className="evidence-brand-line">
              <span className="brand-mark brand-mark-small">验</span>
              <span>验货护照 · EVIDENCE PACK</span>
              {detail.isDemo && <span className="mini-pill">示例</span>}
            </div>
            <h1>{detail.modelName} 证据包</h1><RecordSummary checks={detail.checks}/>
            <p>
              {detail.storage} · {detail.color ?? '未选颜色'} · 卖家 {detail.sellerName}
            </p>
            <p className="evidence-sheet-sub">
              护照编号 {detail.id} · 发布 {formatDate(detail.publishedAt ?? detail.createdAt, true)} ·
              {' '}
              {analysisModeLabel(detail.analysisMode)}
            </p>
          </div>
          <div className="evidence-sheet-score">
            <ScoreRing
              size="md"
              grade={detail.conditionGrade}
              score={detail.conditionScore}
              label={displayGradeLabel(detail.analysisMode, detail.overallGradeLabel)}
            />
          </div>
        </header>

        {detail.isDemo && (
          <div className="evidence-demo-note">
            <Sparkles size={16} />
            示例证据包：证据画面与价格样本均为演示数据。
          </div>
        )}

        <section className="evidence-sheet-grid">
          <div>
            <span>覆盖角度</span>
            <strong>
              {detail.captures.length}/{catalogSteps(detail)}
            </strong>
          </div>
          <div>
            <span>重点瑕疵</span>
            <strong>{majorCount} 处</strong>
          </div>
          <div>
            <span>轻微瑕疵</span>
            <strong>{minorCount} 处</strong>
          </div>
          <div>
            <span>价格参考</span>
            <strong>
              {detail.price
                ? `${formatCNY(detail.price.low)} – ${formatCNY(detail.price.high)}`
                : '—'}
            </strong>
          </div>
        </section>

        <section className="evidence-sheet-section">
          <div className="evidence-sheet-section-head">
            <h2>01 / 时间线</h2>
            <span>所有记录按发生顺序排列</span>
          </div>
          {unboxSummary && <aside className="seller-note">
            <strong>千问开箱对照</strong>
            <p>{unboxSummary}</p>
            {unboxReferences.length > 0 && <p>{unboxReferences.join(' · ')}</p>}
          </aside>}
          <ol className="evidence-timeline">
            {timeline.map((event) => (
              <li key={event.id}>
                <span className="evidence-timeline-dot" />
                <div>
                  <strong>{event.label}</strong>
                  <span>{formatShortDate(event.createdAt)}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="evidence-sheet-section">
          <div className="evidence-sheet-section-head">
            <h2>02 / 原始拍摄证据</h2>
            <span>每段证据都有独立记录；视频与证据帧均可回溯</span>
          </div>
          <div className="evidence-sheet-captures">
            {order.map((capture) => (
              <div className="evidence-sheet-capture" key={capture.stepKey}>
                <div className="evidence-sheet-media">
                  {capture.evidenceKind === 'video' && capture.clipPath ? (
                    <video controls playsInline preload="metadata" poster={capture.posterPath ?? undefined} src={capture.clipPath} />
                  ) : capture.posterPath ? (
                    <img src={capture.posterPath} alt={`${capture.stepKey} 证据`} />
                  ) : (
                    <div className="evidence-media-missing">未覆盖</div>
                  )}
                </div>
                <div className="evidence-sheet-capture-meta">
                  <strong>{captureLabel(capture.stepKey)}</strong>
                  <span>{formatShortDate(capture.createdAt)}</span>
                  <span title={capture.hash ?? undefined}>{shortHash(capture.hash)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="evidence-sheet-section">
          <div className="evidence-sheet-section-head">
            <h2>03 / 品相结论</h2>
            <span>只基于已覆盖证据与来源标注</span>
          </div>
          {detail.findings.length === 0 ? (
            <p className="evidence-empty-copy">
              {detail.analysisMode === 'vision' || detail.analysisMode === 'demo'
                ? '未在已覆盖画面中发现明显外观异常。'
                : '当前为证据记录模式，综合等级为卖家自评参考，不包含 AI 外观结论。'}
            </p>
          ) : (
            <div className="evidence-sheet-findings">
              {detail.findings.map((finding) => (
                <div key={finding.id} className={`evidence-sheet-finding finding-${finding.severity}`}>
                  <span className="finding-severity">{finding.severity === 'major' ? '重点' : finding.severity === 'minor' ? '轻微' : '说明'}</span>
                  <span className="evidence-sheet-finding-source">{sourceLabel(finding.source)}</span>
                  <p>
                    {finding.location ? `${finding.location}：` : ''}
                    {finding.description}
                  </p>
                </div>
              ))}
            </div>
          )}
          <ul className="limit-list">
            {detail.limits.map((limit) => (
              <li key={limit}>
                <TriangleAlert size={14} />
                <span>{limit}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="evidence-sheet-section">
          <div className="evidence-sheet-section-head">
            <h2>04 / 实时挑战</h2>
            <span>买家付款前要求卖家补拍</span>
          </div>
          {challenge ? (
            <div className="evidence-challenge-block">
              <div className="evidence-challenge-head">
                <div>
                  <strong>{challenge.items.map((item) => item.label).join(' / ')}</strong>
                  <span>挑战编号 {challenge.id}</span>
                </div>
                <span className={`match-pill ${challenge.result ? matchClass(challenge.result.result) : ''}`}>
                  {challenge.result ? matchLabel(challenge.result.result) : '待买家核验'}
                </span>
              </div>
              <div className="evidence-challenge-body">
                {challenge.clipPath && (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    poster={challenge.posterPath ?? undefined}
                    src={challenge.clipPath}
                  />
                )}
                <div className="evidence-challenge-summary">
                  <span className="eyebrow">RESULT</span>
                  <strong>
                    {challenge.result ? matchLabel(challenge.result.result) : '待买家核验'}
                  </strong>
                  {challenge.result?.note ? (
                    <p>{challenge.result.note}</p>
                  ) : (
                    <p>买家还没有提交核验结果。</p>
                  )}
                  <Link to={`/challenge/${challenge.id}`} className="text-link">
                    打开挑战记录 <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <p className="evidence-empty-copy">还没有发起实时挑战。</p>
          )}
        </section>

        <section className="evidence-sheet-section">
          <div className="evidence-sheet-section-head">
            <h2>05 / 封条与开箱</h2>
            <span>把同一件商品接到收货那一刻</span>
          </div>
          <div className="evidence-delivery-grid">
            <div>
              <span className="eyebrow">SEAL</span>
              <strong>{detail.seal.sealId ?? '尚未登记'}</strong>
              <p>{detail.seal.sealedAt ? `登记于 ${formatShortDate(detail.seal.sealedAt)}` : '等待卖家封样'}</p>
              {detail.seal.videoPath && (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={detail.seal.posterPath ?? undefined}
                  src={detail.seal.videoPath}
                />
              )}
            </div>
            <div>
              <span className="eyebrow">UNBOXING</span>
              {detail.unboxing ? (
                <>
                  <strong>
                    {matchLabel(detail.unboxing.serialMatch)} · 序列号
                  </strong>
                  <p>
                    {matchLabel(detail.unboxing.appearanceMatch)} · 外观 ·{' '}
                    {formatShortDate(detail.unboxing.submittedAt)}
                  </p>
                  {detail.unboxing.note && <p>{detail.unboxing.note}</p>}
                  {detail.unboxing.videoPath && (
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={detail.unboxing.posterPath ?? undefined}
                      src={detail.unboxing.videoPath}
                    />
                  )}
                </>
              ) : (
                <p>尚未提交开箱核对。</p>
              )}
            </div>
          </div>
        </section>

        <footer className="evidence-sheet-foot">
          <div>
            <Lock size={14} />
            本证据包由验货护照生成。视频和证据帧可以通过记录中的哈希前缀回溯。
          </div>
          <div>
            {detail.slug} · {formatDate(new Date().toISOString(), true)}
          </div>
        </footer>
      </article>

      <div className="evidence-bottom-actions">
        <Link to={`/p/${detail.slug}`} className="btn btn-secondary">
          <ArrowLeft size={16} />
          查看商品护照
        </Link>
        <Link to={`/unbox/${detail.slug}`} className="btn btn-ghost">
          <PackageCheck size={16} />
          封条与开箱
        </Link>
      </div>
    </div>
  );
}

function catalogSteps(detail: PassportDetail): number {
  return detail.totalSteps || 7;
}
