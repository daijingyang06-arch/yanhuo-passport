import { RecordSummary } from '../components/HardwareLab';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  LoaderCircle,
  Lock,
  RefreshCw,
  Send,
  ShieldCheck,
  TriangleAlert,
  Video,
} from 'lucide-react';
import type { CaptureStepKey, Finding, NewFindingInput, PassportDetail, Severity } from '../../shared/types';
import { useCatalog } from '../CatalogContext';
import {
  request,
  addSellerFinding,
  analyzePassport,
  deleteSellerFinding,
  getPassport,
  publishPassport,
} from '../api';
import { CaptureMedia } from '../components/FindingCard';
import { FindingCard } from '../components/FindingCard';
import { InspectionProgress } from '../components/InspectionProgress';
import { MobileActionBar } from '../components/MobileActionBar';
import { Modal } from '../components/Modal';
import { Review } from '../components/InspectionAssist';
import { PriceBand } from '../components/PriceBand';
import { ScoreRing } from '../components/ScoreRing';
import { ErrorState, LoadingState } from '../components/States';
import {
  analysisModeLabel,
  cn,
  displayGradeLabel,
  copyText,
  formatDate,
  formatShortDate,
  publicUrl,
  qualityWarnings,
  severityLabel,
  sourceLabel,
  testResultLabel,
} from '../lib';

const FINDING_STEPS: Array<{ key: CaptureStepKey; label: string }> = [
  { key: 'front', label: '正面屏幕' },
  { key: 'back', label: '背面与镜头' },
  { key: 'left', label: '左侧边框' },
  { key: 'right', label: '右侧边框' },
  { key: 'bottom', label: '底部接口' },
  { key: 'serial', label: '序列号 / IMEI' },
  { key: 'accessories', label: '配件全家福' },
];

function modeTone(mode: string): string {
  if (mode === 'vision' || mode === 'demo') return 'tone-green';
  if (mode === 'basic') return 'tone-amber';
  return 'tone-muted';
}

export function ReportPage() {
  const catalog = useCatalog();
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<PassportDetail | null>(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [deep,setDeep]=useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [findingOpen, setFindingOpen] = useState(false);
  const [findingError, setFindingError] = useState('');
  const [savingFinding, setSavingFinding] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [newFinding, setNewFinding] = useState<{
    stepKey: CaptureStepKey;
    severity: Severity;
    location: string;
    description: string;
  }>({
    stepKey: 'front',
    severity: 'minor',
    location: '',
    description: '',
  });
  const autoAnalyzedRef = useRef(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    autoAnalyzedRef.current = false;
    setLoadError('');
    getPassport(id)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((caught) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : '护照加载失败');
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!detail || detail.status !== 'draft') return;
    const needsAnalysis =
      detail.analysisMode === 'pending';
    if (!needsAnalysis || detail.captures.length === 0) return;
    if (autoAnalyzedRef.current) return;
    autoAnalyzedRef.current = true;
    setAnalyzing(true);
    setError('');
    analyzePassport(detail.id)
      .then((updated) => setDetail(updated))
      .catch((caught) => setError(caught instanceof Error ? caught.message : '生成报告失败'))
      .finally(() => setAnalyzing(false));
  }, [detail]);

  const capturedKeys = useMemo(
    () => new Set(detail?.captures.map((capture) => capture.stepKey) ?? []),
    [detail],
  );

  const findingsByStep = useMemo(() => {
    const map = new Map<string, Finding[]>();
    for (const finding of detail?.findings ?? []) {
      if (!finding.stepKey) continue;
      const existing = map.get(finding.stepKey) ?? [];
      existing.push(finding);
      map.set(finding.stepKey, existing);
    }
    return map;
  }, [detail]);

  const draft = detail?.status === 'draft';
  const allCaptured = Boolean(detail && detail.captures.length >= catalog.captureSteps.length);
  const canPublish = Boolean(draft && allCaptured && detail?.analysisMode !== 'pending' && !analyzing);
  const publicLink = detail?.slug ? publicUrl(`/p/${detail.slug}`) : '';

  if (!id) return null;
  if (loadError && !detail) {
    return (
      <div className="flow-page">
        <ErrorState message={loadError} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="flow-page">
        <div className="flow-topline">
          <Link to="/" className="back-link">
            <ArrowLeft size={16} />
            返回首页
          </Link>
        </div>
        <LoadingState label="正在整理报告…" />
      </div>
    );
  }

  const handleDeep = async () => {
    if (!window.confirm((catalog.videoProvider==='通义千问'?'将五段外观录像在本机每秒抽取 4 帧，仅发送图片至通义千问':'将五段外观原视频发送至 OpenAI')+'，可能产生 API 费用。请确认画面不含私人信息。成功后将替换 AI 观察和已有复核。继续吗？')) return;
    setDeep(true);
    setAnalyzing(true);
    setError('');
    try {
      setDetail(await request<PassportDetail>('/api/passports/'+detail.id+'/video-analysis',{
        method:'POST',body:JSON.stringify({confirmUpload:true})
      }));
    } catch(e) { setError(e instanceof Error ? e.message : '深度验机失败'); }
    finally { setDeep(false); setAnalyzing(false); }
  };

  const handleReanalyze = async () => {
    if (detail?.findings.some(f=>f.source==='human') && !window.confirm('重新分析会替换已有复核，继续吗？')) return;
    setAnalyzing(true);
    setError('');
    try {
      const updated = await analyzePassport(detail.id);
      setDetail(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '重新分析失败');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    setError('');
    try {
      const updated = await publishPassport(detail.id);
      setPublishOpen(false);
      navigate(`/p/${updated.slug}?published=1`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '发布失败，请重试');
      setPublishOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleAddFinding = async (event: FormEvent) => {
    event.preventDefault();
    if (!newFinding.description.trim()) {
      setFindingError('请描述你看到的瑕疵。');
      return;
    }
    setFindingError('');
    setSavingFinding(true);
    try {
      const input: NewFindingInput = {
        stepKey: newFinding.stepKey,
        severity: newFinding.severity,
        location: newFinding.location.trim(),
        description: newFinding.description.trim(),
      };
      const updated = await addSellerFinding(detail.id, input as Parameters<typeof addSellerFinding>[1]);
      setDetail(updated);
      setNewFinding({ stepKey: 'front', severity: 'minor', location: '', description: '' });
      setFindingOpen(false);
    } catch (caught) {
      setFindingError(caught instanceof Error ? caught.message : '保存失败');
    } finally {
      setSavingFinding(false);
    }
  };

  const handleDeleteFinding = async (finding: Finding) => {
    try {
      const updated = await deleteSellerFinding(detail.id, finding.id);
      setDetail(updated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '删除失败');
    }
  };

  const copyPublicLink = async () => {
    if (!publicLink) return;
    const ok = await copyText(publicLink);
    setLinkCopied(ok);
    window.setTimeout(() => setLinkCopied(false), 2200);
  };

  const untestedCount = catalog.functionTests.filter(
    (test) => detail.checks.tests[test.key] === 'untested',
  ).length;
  const majorCount = detail.findings.filter((finding) => finding.severity === 'major').length;
  const minorCount = detail.findings.filter((finding) => finding.severity === 'minor').length;

  return (
    <div className="flow-page report-page">
      <div className="flow-topline">
        <Link to={draft ? `/inspect/${detail.id}/checklist` : `/p/${detail.slug}`} className="back-link">
          <ArrowLeft size={16} />
          {draft ? '返回功能确认' : '查看公开护照'}
        </Link>
        <span className="flow-topline-note">
          {detail.isDemo ? '示例护照' : draft ? '草稿 · 尚未公开' : '已发布 · 只读'}
        </span>
      </div>

      <InspectionProgress active={3} />

      <div className="flow-heading report-heading">
        <div>
          <p className="eyebrow">STEP 04 / REVIEW</p>
          <h1>
            {detail.status === 'published' ? (
              <>
                这份护照，
                <br />
                已经发布。
              </>
            ) : (
              <>
                最后看一眼，
                <br />
                再发布。
              </>
            )}
          </h1>
        </div>
        <div className="report-heading-side">
          <p className="flow-heading-note">
            {detail.modelName} · {detail.storage} · {detail.color ?? '未选颜色'}
            <br />
            卖家 {detail.sellerName}
          </p>
          <span className={cn('mode-badge', modeTone(detail.analysisMode))}>
            <span className="mode-dot" />
            {analysisModeLabel(detail.analysisMode)}
          </span>
        </div>
      </div>

      {detail.isDemo && (
        <div className="notice notice-demo">
          <Info size={17} />
          这是一份示例护照：证据为演示画面，价格来自内置演示样本，不代表真实商品或真实行情。
        </div>
      )}

      {!allCaptured && draft && (
        <div className="notice notice-warn">
          <TriangleAlert size={17} />
          还有 {catalog.captureSteps.length - detail.captures.length} 个角度未拍摄。补齐后才能发布。
          <Link to={`/inspect/${detail.id}/capture`} className="text-link">
            去补拍 <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {draft && !detail.isDemo && <section className="form-section assist">
        <strong>{catalog.videoProvider==='通义千问'?'通义千问':'GPT-6.3'} · 视频深度验机</strong>
        <small>{catalog.videoProvider==='通义千问' && '本机每秒抽取 4 帧，只上传图片。'}分析正反面、左右边框和底部录像。结果带回看时间点。跳过序列号和配件，按服务商 API 用量计费。</small>
        <button type="button" className="btn btn-secondary" disabled={analyzing || !allCaptured} onClick={handleDeep}>
          {deep?'正在逐段分析，请保持页面打开…':allCaptured?'开始视频深度验机':'请先完成拍摄'}
        </button>
        {detail.analysisSummary?.includes('视频深度验机') && <span role="status">{detail.analysisSummary}</span>}
      </section>}

      {error && (
        <div className="notice notice-error">
          <TriangleAlert size={17} />
          {error}
        </div>
      )}

      {draft && detail.analysisMode === 'basic' && (
        <div className="notice notice-warn">
          <Info size={17} />
          当前为证据记录模式：综合等级和外观分按卖家自测生成，仅供参考，不是 AI 外观检测结论。你可以在下方补充卖家自述瑕疵，或配置视觉模型后重新生成。
        </div>
      )}

      <div className="report-layout">
        <div className="report-main">
          <section className="report-summary-card">
            <div className="report-summary-head">
              <div>
                <p className="eyebrow">CONDITION SUMMARY</p>
                <h2>品相摘要</h2>
                <p className="report-summary-sub">
                  只基于已覆盖的证据与卖家自测，不代表拆机检测或真伪鉴定。
                </p>
              </div>
              <ScoreRing
                size="lg"
                grade={detail.conditionGrade}
                score={detail.conditionScore}
                label={displayGradeLabel(detail.analysisMode, detail.overallGradeLabel)}
              />
            </div>
            <div className="score-strip">
              <div>
                <span>外观</span>
                <strong>{detail.scores?.appearance ?? '—'}</strong>
              </div>
              <div>
                <span>功能</span>
                <strong>{detail.scores?.function ?? '—'}</strong>
              </div>
              <div>
                <span>配件</span>
                <strong>{detail.scores?.accessories ?? '—'}</strong>
              </div>
              <div>
                <span>已拍摄</span>
                <strong>{detail.scores?.coverage ?? '—'}%</strong>
              </div>
            </div>
            <p className="battery-note">已自测 {7-untestedCount}/7 项 · AI 待复核 {detail.findings.filter(f=>f.source==='ai').length} 项。疑似问题不扣分，自测与外观复核完成后评级。序列号需人工核对。</p>
            <div className="report-summary-foot">
              <span>
                <CheckCircle2 size={15} />
                {detail.captures.length}/{catalog.captureSteps.length} 个角度
              </span>
              <span>
                <TriangleAlert size={15} />
                含疑似项 · 重点 {majorCount} · 轻微 {minorCount}
              </span>
              <span>
                <ShieldCheck size={15} />
                {detail.analysisMode === 'vision' || detail.analysisMode === 'demo'
                  ? '含 AI 外观观察'
                  : '未含 AI 外观观察'}
              </span>
            </div>
          </section>

          <PriceBand price={detail.price} />

          <section className="report-section">
            <div className="report-section-head">
              <div>
                <p className="eyebrow">FINDINGS</p>
                <h2>发现的瑕疵</h2>
              </div>
              <span className="report-section-count">
                {detail.findings.filter((finding) => finding.severity !== 'info').length} 处
              </span>
            </div>
            {detail.findings.length === 0 ? (
              <div className="empty-inline">
                <Info size={18} />
                <p>
                  {detail.analysisMode === 'vision' || detail.analysisMode === 'demo'
                    ? 'AI 未在已覆盖画面中发现明显外观异常。未覆盖与无法判断的部分见下方边界说明。'
                    : '当前没有外观观察结论。可以补充卖家自述瑕疵，或重新生成报告。'}
                </p>
              </div>
            ) : (
              <div className="finding-list">
                {detail.findings.map((finding) => (
                  <div key={finding.id}>
                  <FindingCard
                    finding={finding}
                    onDelete={draft ? handleDeleteFinding : undefined}
                  />
                  {draft && !analyzing && finding.source==='ai' && <Review finding={finding} id={detail.id} done={setDetail}/>}
                  </div>
                ))}
              </div>
            )}

            {draft && (
              <div className="seller-finding-entry">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setFindingOpen((value) => !value)}
                >
                  <FileText size={15} />
                  {findingOpen ? '收起卖家自述' : '补充卖家自述瑕疵'}
                </button>
                {findingOpen && (
                  <form className="finding-form" onSubmit={handleAddFinding}>
                    <p className="finding-form-note">
                      你补充的内容会以“卖家自述”标注，不会冒充 AI 观察，也不会删除 AI 已发现的结果。
                    </p>
                    <div className="finding-form-grid">
                      <label>
                        <span>所在位置</span>
                        <select
                          value={newFinding.stepKey}
                          onChange={(event) =>
                            setNewFinding((current) => ({
                              ...current,
                              stepKey: event.target.value as CaptureStepKey,
                            }))
                          }
                        >
                          {FINDING_STEPS.map((step) => (
                            <option key={step.key} value={step.key}>
                              {step.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span>程度</span>
                        <select
                          value={newFinding.severity}
                          onChange={(event) =>
                            setNewFinding((current) => ({
                              ...current,
                              severity: event.target.value as Severity,
                            }))
                          }
                        >
                          <option value="minor">轻微瑕疵</option>
                          <option value="major">需要重点确认</option>
                        </select>
                      </label>
                    </div>
                    <label>
                      <span>具体位置（可选）</span>
                      <input
                        type="text"
                        value={newFinding.location}
                        onChange={(event) =>
                          setNewFinding((current) => ({ ...current, location: event.target.value }))
                        }
                        placeholder="例如：屏幕右下角"
                        maxLength={80}
                      />
                    </label>
                    <label>
                      <span>描述</span>
                      <textarea
                        rows={3}
                        value={newFinding.description}
                        onChange={(event) =>
                          setNewFinding((current) => ({
                            ...current,
                            description: event.target.value,
                          }))
                        }
                        placeholder="描述你看到的划痕、磕碰或其他情况。"
                        maxLength={300}
                      />
                    </label>
                    {findingError && <p className="form-error">{findingError}</p>}
                    <div className="finding-form-actions">
                      <button type="submit" className="btn btn-primary btn-sm" disabled={savingFinding}>
                        <Send size={15} />
                        {savingFinding ? '正在保存…' : '加入报告'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>

          <section className="report-section">
            <div className="report-section-head">
              <div>
                <p className="eyebrow">EVIDENCE</p>
                <h2>证据明细</h2>
              </div>
              <span className="report-section-count">视频 / 证据帧</span>
            </div>
            <div className="evidence-grid">
              {catalog.captureSteps.map((step) => {
                const capture = detail.captures.find((item) => item.stepKey === step.key);
                const stepFindings = findingsByStep.get(step.key) ?? [];
                if (!capture) {
                  return (
                    <article className="evidence-card evidence-card-missing" key={step.key}>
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
                              {severityLabel(finding.severity)} · {finding.location || finding.description}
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

          <section className="report-section">
            <div className="report-section-head">
              <div>
                <p className="eyebrow">SELF CHECK</p>
                <h2>功能与配件</h2>
              </div>
              <span className="report-section-count">卖家自测</span>
            </div>
            <div className="report-tests">
              {catalog.functionTests.map((test) => {
                const result = detail.checks.tests[test.key];
                return (
                  <div className={cn('report-test-row', `report-test-${result}`)} key={test.key}>
                    <span>{test.label}</span>
                    <span className="report-test-result">
                      <span className={`test-dot test-dot-${result}`} />
                      {testResultLabel(result)}
                    </span>
                  </div>
                );
              })}
              <div className="report-test-row report-test-battery">
                <span>电池健康</span>
                <span className="report-test-result">
                  {detail.checks.batteryHealth === null
                    ? '未提供'
                    : `${detail.checks.batteryHealth}%`}
                </span>
              </div>
            </div>
            <div className="report-accessories">
              {catalog.accessories.map((accessory) => {
                const has = detail.checks.accessories[accessory.key];
                return (
                  <span className={cn('accessory-chip', has && 'is-present')} key={accessory.key}>
                    {has ? <Check size={14} /> : '—'} {accessory.label}
                  </span>
                );
              })}
            </div>
          </section>

          <section className="report-section">
            <div className="report-section-head">
              <div>
                <p className="eyebrow">BOUNDARIES</p>
                <h2>未覆盖与边界</h2>
              </div>
              <span className="report-section-count">必须让买家知道</span>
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

        <aside className="report-aside">
          <div className="publish-card">
            <div className="publish-card-head">
              <span className="summary-card-mark">
                <ShieldCheck size={19} />
              </span>
              <div>
                <span className="eyebrow">READY TO PUBLISH?</span>
                <h3>{detail.status === 'published' ? '这份护照已发布' : '发布前检查'}</h3>
              </div>
            </div>
            {detail.status === 'published' ? (
              <>
                <div className="published-link">
                  <label>公开链接</label>
                  <div>
                    <code>{publicLink}</code>
                    <button type="button" className="icon-btn" onClick={copyPublicLink} aria-label="复制公开链接">
                      {linkCopied ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </div>
                </div>
                <Link to={`/p/${detail.slug}`} className="btn btn-primary btn-block">
                  查看公开护照
                  <ArrowUpRight size={17} />
                </Link>
                <Link to={`/evidence/${detail.slug}`} className="btn btn-secondary btn-block">
                  打开完整证据包
                  <FileText size={16} />
                </Link>
              </>
            ) : (
              <>
                <ul className="publish-checklist">
                  <li className={cn(allCaptured && 'is-ok')}>
                    {allCaptured ? <CheckCircle2 size={16} /> : <span className="check-empty" />}
                    <span>{detail.captures.length}/{catalog.captureSteps.length} 个角度已覆盖</span>
                  </li>
                  <li className={cn(detail.analysisMode !== 'pending' && 'is-ok')}>
                    {detail.analysisMode !== 'pending' ? <CheckCircle2 size={16} /> : <span className="check-empty" />}
                    <span>{analysisModeLabel(detail.analysisMode)}</span>
                  </li>
                  <li className={cn(untestedCount === 0 && 'is-ok')}>
                    {untestedCount === 0 ? <CheckCircle2 size={16} /> : <Info size={16} />}
                    <span>{untestedCount === 0 ? '功能项全部已测' : `${untestedCount} 项功能未测（会披露）`}</span>
                  </li>
                  <li className={cn(detail.price && detail.price.sampleCount >= 20 && 'is-ok')}>
                    {detail.price && detail.price.sampleCount >= 20 ? <CheckCircle2 size={16} /> : <Info size={16} />}
                    <span>
                      {detail.price ? `${detail.price.sampleCount} 条价格样本` : '缺少价格样本'}
                    </span>
                  </li>
                </ul>
                <button
                  type="button"
                  className="btn btn-primary btn-block btn-lg"
                  disabled={!canPublish || publishing}
                  onClick={() => setPublishOpen(true)}
                >
                  {publishing ? '正在发布…' : '发布护照'}
                  {!publishing && <ArrowRight size={18} />}
                </button>
                <div className="publish-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleReanalyze}
                    disabled={analyzing || detail.captures.length === 0}
                  >
                    {analyzing ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />}
                    {analyzing ? '分析中…' : '重新生成报告'}
                  </button>
                  <Link to={`/inspect/${detail.id}/checklist`} className="btn btn-ghost btn-sm">
                    返回修改
                  </Link>
                </div>
                <p className="publish-fineprint">
                  <Lock size={13} />
                  发布后证据与结论不可修改；需要改动请重新生成一份。
                </p>
              </>
            )}
          </div>

          <div className="aside-tip aside-tip-warm">
            <Info size={17} />
            <p>
              买家最关心的不是“完美”，而是“哪些地方需要确认”。未测试、未拆机、未核验真伪，
              都不会被藏起来。
            </p>
          </div>
        </aside>
      </div>

      <MobileActionBar
        label={detail.status === 'published' ? '已发布 · 只读' : canPublish ? '可以发布' : '发布前需补齐'}
        value={
          detail.status === 'published'
            ? `${detail.conditionGrade ?? '未评级'} · ${detail.price ? '价格区间已生成' : '暂无价格'}`
            : canPublish
              ? `${detail.conditionGrade ?? '未评级'} · ${detail.price ? '价格区间已生成' : '暂无价格'}`
              : `${detail.captures.length}/${catalog.captureSteps.length} 个角度`
        }
      >
        {detail.status === 'published' ? (
          <Link to={`/p/${detail.slug}`} className="btn btn-primary btn-lg">
            查看公开护照
            <ArrowUpRight size={18} />
          </Link>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!canPublish || publishing}
            onClick={() => setPublishOpen(true)}
          >
            {publishing ? '正在发布…' : '发布护照'}
            {!publishing && <ArrowRight size={18} />}
          </button>
        )}
      </MobileActionBar>

      <Modal
        open={publishOpen}
        title="确认发布这份护照？"
        description="发布后，拍摄证据、功能自测、瑕疵结论与价格参考都会公开，且不可再修改。"
        onClose={() => !publishing && setPublishOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setPublishOpen(false)}
              disabled={publishing}
            >
              再检查一下
            </button>
            <button type="button" className="btn btn-primary" onClick={handlePublish} disabled={publishing}>
              {publishing ? '正在发布…' : '确认发布'}
              {!publishing && <ArrowUpRight size={17} />}
            </button>
          </>
        }
      >
        <div className="publish-modal-body">
          <div>
            <span>{detail.modelName}</span>
            <strong>{detail.storage} · {detail.color || '未选颜色'}</strong>
          </div>
          <div>
            <span>证据</span>
            <strong>{detail.captures.length}/{catalog.captureSteps.length} 个角度</strong>
          </div>
          <div>
            <span>品相</span>
            <strong>{detail.conditionGrade ?? '未评级'} · {detail.conditionScore ?? '—'} 分</strong>
          </div>
          <div>
            <span>主要瑕疵</span>
            <strong>{majorCount} 处重点 · {minorCount} 处轻微</strong>
          </div>
        </div>
      </Modal>
    </div>
  );
}
