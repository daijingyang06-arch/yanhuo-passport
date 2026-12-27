import { RecordSummary } from '../components/HardwareLab';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  Lock,
  MessageCircle,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import type { ChallengeSummary, Finding } from '../../shared/types';
import { useCatalog } from '../CatalogContext';
import { createChallenge, getPublicPassport } from '../api';
import { CaptureMedia, FindingCard } from '../components/FindingCard';
import { MobileActionBar } from '../components/MobileActionBar';
import { Modal } from '../components/Modal';
import { PriceBand } from '../components/PriceBand';
import { ScoreRing } from '../components/ScoreRing';
import { ErrorState, LoadingState } from '../components/States';
import {
  analysisModeLabel,
  cn,
  displayGradeLabel,
  copyText,
  formatCNY,
  formatDate,
  matchClass,
  matchLabel,
  publicUrl,
  sourceLabel,
  testResultLabel,
} from '../lib';

const CHALLENGE_RECORD_LABEL: Record<string, string> = {
  pending: '等待卖家录制',
  submitted: '视频已提交，等待买家核验',
  reviewed: '已完成核验',
};

function ChallengeStatusCard({
  challenge,
  slug,
}: {
  challenge: ChallengeSummary | null;
  slug: string;
}) {
  if (!challenge) return null;
  const result = challenge.result?.result;
  return (
    <div className={cn('challenge-status', result && matchClass(result))}>
      <div className="challenge-status-head">
        <MessageCircle size={16} />
        <span>{CHALLENGE_RECORD_LABEL[challenge.status] ?? '挑战进行中'}</span>
      </div>
      {result && (
        <strong>{matchLabel(result)}</strong>
      )}
      {challenge.result?.note && <p>{challenge.result.note}</p>}
      <Link to={`/challenge/${challenge.id}`} className="text-link">
        {challenge.status === 'reviewed' ? '查看挑战记录' : '打开挑战页面'}
        <ArrowRight size={15} />
      </Link>
    </div>
  );
}

export function PassportPage() {
  const catalog = useCatalog();
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getPublicPassport>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>(['serial', 'screen', 'lens']);
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const [challengeError, setChallengeError] = useState('');
  const [copied, setCopied] = useState<'link' | 'questions' | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    getPublicPassport(slug)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setLoading(false);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : '护照加载失败');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const availableChallengeItems = catalog.challengeItems;
  const findingsByStep = useMemo(() => {
    const map = new Map<string, Finding[]>();
    for (const finding of detail?.findings ?? []) {
      if (!finding.stepKey) continue;
      const list = map.get(finding.stepKey) ?? [];
      list.push(finding);
      map.set(finding.stepKey, list);
    }
    return map;
  }, [detail]);

  if (!slug) return null;
  if (loading) {
    return (
      <div className="passport-page">
        <LoadingState label="正在打开商品护照…" />
      </div>
    );
  }
  if (!detail || error) {
    return (
      <div className="passport-page">
        <ErrorState
          title="这份护照打不开"
          message={error || '链接可能已失效，或护照尚未发布。'}
        />
        <div className="center-actions">
          <Link to="/" className="btn btn-secondary btn-sm">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  const majorFindings = detail.findings.filter((finding) => finding.severity === 'major');
  const minorFindings = detail.findings.filter((finding) => finding.severity === 'minor');
  const visualFindings = detail.findings;
  const untestedCount = catalog.functionTests.filter(
    (test) => detail.checks.tests[test.key] === 'untested',
  ).length;
  const isPublishedBanner = searchParams.get('published') === '1';
  const publicLink = publicUrl(`/p/${detail.slug}`);

  const copy = async (kind: 'link' | 'questions') => {
    const text =
      kind === 'link'
        ? publicLink
        : detail.questions.map((question, index) => `${index + 1}. ${question}`).join('\n');
    const ok = await copyText(text);
    if (ok) {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2200);
    }
  };

  const toggleChallengeItem = (key: string) => {
    setSelectedItems((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  };

  const handleCreateChallenge = async () => {
    if (selectedItems.length === 0) {
      setChallengeError('至少选择一个挑战项目。');
      return;
    }
    setChallengeError('');
    setCreatingChallenge(true);
    try {
      const challenge = await createChallenge(detail.slug ?? slug, selectedItems);
      navigate(`/challenge/${challenge.id}`);
    } catch (caught) {
      setChallengeError(caught instanceof Error ? caught.message : '创建挑战失败');
    } finally {
      setCreatingChallenge(false);
    }
  };

  const openChallenge = () => {
    setChallengeError('');
    setChallengeOpen(true);
  };

  return (
    <div className="passport-page">
      <div className="passport-topline">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          验货护照
        </Link>
        <span className="passport-topline-note">
          <Lock size={14} />
          公开护照 · 无需登录
        </span>
      </div>

      {isPublishedBanner && (
        <div className="notice notice-success passport-published-banner">
          <CheckCircle2 size={18} />
          <div>
            <strong>护照已发布。</strong>
            <span>把链接发给买家；付款前，买家可以发起一次实时挑战。</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy('link')}>
            {copied === 'link' ? <Check size={15} /> : <Copy size={15} />}
            {copied === 'link' ? '已复制' : '复制链接'}
          </button>
        </div>
      )}

      {detail.isDemo && (
        <div className="demo-ribbon">
          <Sparkles size={16} />
          示例护照 · 证据与行情均为演示数据
        </div>
      )}

      <section className="passport-hero">
        <div className="passport-hero-copy">
          <div className="passport-badges">
            <span className="mini-pill mini-pill-dark">
              <BadgeCheck size={13} />
              已生成证据护照
            </span>
            <span className="mini-pill">{analysisModeLabel(detail.analysisMode)}</span>
            {detail.isDemo && <span className="mini-pill">示例</span>}
          </div>
          <h1>
            {detail.modelName}
            <span>{detail.storage}</span>
          </h1>
          <p className="passport-hero-meta">
            {detail.color ?? '未选颜色'} · 卖家 {detail.sellerName} · 发布于{' '}
            {formatDate(detail.publishedAt ?? detail.createdAt)}
          </p>
          <p className="passport-hero-lede">
            这不是一份“99 新”的口头承诺。下面有卖家拍下的证据、看得见的瑕疵、
            没覆盖到的边界，以及一个可以在付款前继续追问的挑战入口。
          </p>
          <div className="passport-hero-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={openChallenge}>
              <MessageCircle size={18} />
              发起付款前挑战
            </button>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => copy('questions')}>
              {copied === 'questions' ? <Check size={17} /> : <Copy size={17} />}
              {copied === 'questions' ? '已复制问题' : '复制给卖家的问题'}
            </button>
          </div>
        </div>
        <div className="passport-hero-score">
          <ScoreRing
            size="lg"
            grade={detail.conditionGrade}
            score={detail.conditionScore}
            label={displayGradeLabel(detail.analysisMode, detail.overallGradeLabel)}
          />
          <div className="hero-facts">
            <div>
              <span>覆盖</span>
              <strong>
                {detail.captures.length}/{catalog.captureSteps.length}
              </strong>
            </div>
            <div>
              <span>需确认</span>
              <strong>{majorFindings.length} 处</strong>
            </div>
            <div>
              <span>轻微</span>
              <strong>{minorFindings.length} 处</strong>
            </div>
          </div>
        </div>
      </section>

      {majorFindings.length > 0 ? (
        <div className="risk-banner risk-banner-major">
          <span className="risk-banner-icon">
            <ShieldAlert size={22} />
          </span>
          <div>
            <strong>付款前，请重点确认这处瑕疵</strong>
            <p>
              {majorFindings[0].location ? `${majorFindings[0].location}：` : ''}
              {majorFindings[0].description}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={openChallenge}>
            让卖家补拍
            <ArrowRight size={15} />
          </button>
        </div>
      ) : detail.analysisMode === 'basic' ? (
        <div className="risk-banner risk-banner-info">
          <span className="risk-banner-icon">
            <Info size={22} />
          </span>
          <div>
            <strong>这份护照没有 AI 外观结论</strong>
            <p>当前为证据记录模式。综合等级为卖家自评参考，请结合下方证据和卖家自测判断，必要时发起挑战。</p>
          </div>
        </div>
      ) : (
        <div className="risk-banner risk-banner-ok">
          <span className="risk-banner-icon">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <strong>{visualFindings.some(f=>f.source==='ai')?'存在待复核的 AI 观察':'当前没有重点异常记录'}</strong>
            <p>这不等于保证没有瑕疵；未覆盖、未测试和未拆机的边界仍然适用于这笔交易。</p>
          </div>
        </div>
      )}

      <div className="mobile-passport-quick">
        <Link to={`/unbox/${detail.slug}`} className="mobile-quick-item">
          <span className="icon-tile icon-tile-soft">
            <PackageCheck size={18} />
          </span>
          <strong>封条开箱</strong>
        </Link>
        <Link to={`/evidence/${detail.slug}`} className="mobile-quick-item">
          <span className="icon-tile icon-tile-soft">
            <FileText size={18} />
          </span>
          <strong>证据包</strong>
        </Link>
        <button type="button" className="mobile-quick-item" onClick={() => copy('link')}>
          <span className="icon-tile icon-tile-soft">
            {copied === 'link' ? <Check size={18} /> : <Copy size={18} />}
          </span>
          <strong>{copied === 'link' ? '已复制' : '复制链接'}</strong>
        </button>
      </div>

      {detail.latestChallenge && (
        <Link to={`/challenge/${detail.latestChallenge.id}`} className="mobile-challenge-status">
          <span className={`mobile-challenge-dot ${detail.latestChallenge.status}`} />
          <span>
            最近挑战：
            {detail.latestChallenge.status === 'reviewed'
              ? matchLabel(detail.latestChallenge.result?.result)
              : CHALLENGE_RECORD_LABEL[detail.latestChallenge.status] ?? '进行中'}
          </span>
          <ArrowRight size={15} />
        </Link>
      )}

      <div className="passport-layout">
        <div className="passport-main">
          <PriceBand price={detail.price} />

          <section className="passport-section">
            <div className="passport-section-head">
              <div>
                <p className="eyebrow">FINDINGS</p>
                <h2>需要留意的地方</h2>
              </div>
              <span className="report-section-count">
                {visualFindings.length} 条观察与复核记录
              </span>
            </div>
            {visualFindings.length === 0 ? (
              <div className="empty-inline">
                <Info size={18} />
                <p>没有发现需要特别说明的外观瑕疵。完整覆盖与边界请见下方。</p>
              </div>
            ) : (
              <div className="finding-list">
                {visualFindings.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} />
                ))}
              </div>
            )}
          </section>

          <section className="passport-section">
            <div className="passport-section-head">
              <div>
                <p className="eyebrow">EVIDENCE</p>
                <h2>把每个角度摊开看</h2>
              </div>
              <span className="report-section-count">视频优先 · 证据帧补充</span>
            </div>
            <div className="evidence-grid passport-evidence-grid">
              {catalog.captureSteps.map((step) => {
                const capture = detail.captures.find((item) => item.stepKey === step.key);
                if (!capture) {
                  return (
                    <article key={step.key} className="evidence-card evidence-card-missing">
                      <div className="evidence-media evidence-media-missing">
                        <TriangleAlert size={25} />
                        <span>未覆盖</span>
                      </div>
                      <div className="evidence-copy">
                        <div className="evidence-title">
                          <h4>{step.label}</h4>
                          <span className="evidence-hash">缺失</span>
                        </div>
                      </div>
                    </article>
                  );
                }
                const stepFindings = findingsByStep.get(step.key) ?? [];
                return (
                  <CaptureMedia
                    key={step.key}
                    capture={capture}
                    label={step.label}
                    compact
                    story={
                      stepFindings.length > 0 ? (
                        <div className="evidence-findings">
                          {stepFindings.map((finding) => (
                            <span
                              key={finding.id}
                              className={cn('finding-chip', `finding-chip-${finding.severity}`)}
                            >
                              {finding.severity === 'info'
                                ? '说明'
                                : finding.severity === 'major'
                                  ? '重点'
                                  : '轻微'}{' '}
                              · {finding.location || finding.description}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="evidence-no-finding">
                          {detail.analysisMode === 'vision' || detail.analysisMode === 'demo'
                            ? '未见明显异常'
                            : '已记录画面'}
                        </span>
                      )
                    }
                  />
                );
              })}
            </div>
          </section>

          <section className="passport-section">
            <div className="passport-section-head">
              <div>
                <p className="eyebrow">SELF CHECK</p>
                <h2>功能与配件</h2>
              </div>
              <span className="report-section-count">卖家自测 · 可挑战</span>
            </div>
            <div className="passport-test-grid">
              {catalog.functionTests.map((test) => {
                const result = detail.checks.tests[test.key];
                return (
                  <div className={cn('test-tile', `test-tile-${result}`)} key={test.key}>
                    <span className={`test-dot test-dot-${result}`} />
                    <span>{test.label}</span>
                    <strong>{testResultLabel(result)}</strong>
                  </div>
                );
              })}
              <div className="test-tile test-tile-battery">
                <span className="test-dot test-dot-info" />
                <span>电池健康{detail.checks.batterySource && " · 卖家录入 "+detail.checks.batterySource}{detail.checks.cycles!=null && " · 循环 "+detail.checks.cycles+" 次"}</span>
                <strong>
                  {detail.checks.batteryHealth === null
                    ? '未提供'
                    : `${detail.checks.batteryHealth}%`}
                </strong>
              </div>
            </div>
            <div className="accessory-list">
              {catalog.accessories.map((accessory) => {
                const present = detail.checks.accessories[accessory.key];
                return (
                  <span key={accessory.key} className={cn('accessory-chip', present && 'is-present')}>
                    {present ? <Check size={14} /> : '—'} {accessory.label}
                  </span>
                );
              })}
            </div>
            {untestedCount > 0 && (
              <p className="inline-warning">
                <TriangleAlert size={15} />
                有 {untestedCount} 项功能未测试。未测试不等于正常，建议在挑战中要求卖家演示。
              </p>
            )}
          </section>

          <section className="passport-section">
            <div className="passport-section-head">
              <div>
                <p className="eyebrow">BOUNDARIES</p>
                <h2>这份护照不保证什么</h2>
              </div>
              <span className="report-section-count">先看边界，再做决定</span>
            </div>
            <ul className="limit-list">
              {detail.limits.map((limit) => (
                <li key={limit}>
                  <Info size={15} />
                  <span>{limit}</span>
                </li>
              ))}
            </ul>
            <RecordSummary checks={detail.checks}/>
            {detail.sellerNote && (
              <div className="seller-note">
                <span className="eyebrow">SELLER NOTE</span>
                <p>{detail.sellerNote}</p>
              </div>
            )}
          </section>
        </div>

        <aside className="passport-aside">
          <div className="buyer-action-card">
            <span className="eyebrow">BEFORE YOU PAY</span>
            <h2>先问，再付款。</h2>
            <p>
              让卖家按随机口令和指定角度补拍。序列号、划痕、边框、配件，
              都可以在同一个链接里核对。
            </p>
            <button type="button" className="btn btn-primary btn-block" onClick={openChallenge}>
              <MessageCircle size={17} />
              发起实时挑战
            </button>
            <button type="button" className="btn btn-secondary btn-block" onClick={() => copy('questions')}>
              {copied === 'questions' ? <Check size={16} /> : <Copy size={16} />}
              {copied === 'questions' ? '问题已复制' : '复制给卖家的问题'}
            </button>
            <ChallengeStatusCard challenge={detail.latestChallenge} slug={detail.slug ?? slug} />
          </div>

          <div className="buyer-price-card">
            <div className="buyer-price-head">
              <span className="eyebrow">PRICE SNAPSHOT</span>
              <span className="mini-pill">演示行情</span>
            </div>
            {detail.price ? (
              <>
                <strong>{formatCNY(detail.price.mid)}</strong>
                <span>中位参考</span>
                <p>
                  合理区间 {formatCNY(detail.price.low)} – {formatCNY(detail.price.high)} ·{' '}
                  {detail.price.sampleCount} 条样本
                </p>
              </>
            ) : (
              <p>价格样本不足。</p>
            )}
          </div>

          <div className="buyer-links">
            <Link to={`/unbox/${detail.slug}`} className="buyer-link-card">
              <span className="icon-tile icon-tile-soft">
                <PackageCheck size={19} />
              </span>
              <span>
                <strong>封条与开箱</strong>
                <small>成交后，把同一件商品接上</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>
            <Link to={`/evidence/${detail.slug}`} className="buyer-link-card">
              <span className="icon-tile icon-tile-soft">
                <FileText size={19} />
              </span>
              <span>
                <strong>完整证据包</strong>
                <small>拍摄记录、报告、挑战与开箱</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="passport-source-card">
            <ShieldCheck size={18} />
            <div>
              <strong>谁在说话</strong>
              <p>
                AI 观察、卖家自测、卖家自述会分别标注。价格来自演示样本，
                不构成权威鉴定、保真承诺或交易担保。
              </p>
            </div>
          </div>
        </aside>
      </div>

      <div className="passport-bottom-note">
        <Lock size={14} />
        这是一份可携带的商品信任护照。交易仍在你选择的平台或线下完成。
      </div>

      <MobileActionBar
        label="合理成交区间"
        value={
          detail.price
            ? `${formatCNY(detail.price.low)} – ${formatCNY(detail.price.high)}`
            : '待生成'
        }
      >
        <button type="button" className="btn btn-primary btn-lg" onClick={openChallenge}>
          <MessageCircle size={18} />
          发起挑战
        </button>
      </MobileActionBar>

      <Modal
        open={challengeOpen}
        title="发起付款前挑战"
        description="选择想让卖家补拍的项目。创建后会生成一个本次核验专用链接，发给卖家录制即可。"
        onClose={() => !creatingChallenge && setChallengeOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setChallengeOpen(false)}
              disabled={creatingChallenge}
            >
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCreateChallenge}
              disabled={creatingChallenge}
            >
              {creatingChallenge ? '正在创建…' : '生成挑战链接'}
              {!creatingChallenge && <ArrowRight size={16} />}
            </button>
          </>
        }
      >
        <div className="challenge-select-grid">
          {availableChallengeItems.map((item) => {
            const selected = selectedItems.includes(item.key);
            return (
              <button
                type="button"
                key={item.key}
                className={cn('challenge-select-item', selected && 'is-selected')}
                aria-pressed={selected}
                onClick={() => toggleChallengeItem(item.key)}
              >
                <span className="challenge-check">
                  {selected ? <Check size={15} strokeWidth={3} /> : null}
                </span>
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.description}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="challenge-note">
          <Lock size={15} />
          卖家录制时，系统会生成一次性口令并写入视频。没有剪辑接口，也不能从相册上传。
        </div>
        {challengeError && <p className="form-error">{challengeError}</p>}
      </Modal>
    </div>
  );
}
