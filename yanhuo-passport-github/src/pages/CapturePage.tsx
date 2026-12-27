import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Hash,
  Lock,
  PackageCheck,
  PlugZap,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Video,
  X,
} from 'lucide-react';
import type { Capture, CaptureStepKey } from '../../shared/types';
import { useCatalog } from '../CatalogContext';
import { getPassport, uploadCapture } from '../api';
import { CameraRecorder } from '../components/CameraRecorder';
import { InspectionProgress } from '../components/InspectionProgress';
import { ErrorState, LoadingState } from '../components/States';
import type { PassportDetail } from '../../shared/types';
import { cn, qualitySummary } from '../lib';

const STEP_ICONS: Record<CaptureStepKey, ComponentType<{ size?: number }>> = {
  front: Smartphone,
  back: Camera,
  left: ScanLine,
  right: ScanLine,
  bottom: PlugZap,
  serial: Hash,
  accessories: PackageCheck,
};

function CapturedPreview({
  capture,
  label,
}: {
  capture: Capture;
  label: string;
}) {
  return (
    <div className="capture-preview">
      <div className="capture-preview-frame">
        {capture.evidenceKind === 'video' && capture.clipPath ? (
          <video
            controls
            playsInline
            preload="metadata"
            poster={capture.posterPath ?? undefined}
            src={capture.clipPath}
          />
        ) : capture.posterPath ? (
          <img src={capture.posterPath} alt={`${label} 证据`} />
        ) : (
          <div className="evidence-empty">证据帧为空</div>
        )}
      </div>
      <div className="capture-preview-meta">
        <div>
          <span className="capture-preview-ok">
            <CheckCircle2 size={15} />
            已保存 · {label}
          </span>
          <span className="capture-preview-quality">{qualitySummary(capture.quality)}</span>
        </div>
        <span className="capture-preview-hash">
          {capture.hash ? `SHA ${capture.hash.slice(0, 12)}…` : '示例证据'}
        </span>
      </div>
    </div>
  );
}

export function CapturePage() {
  const catalog = useCatalog();
  const { id } = useParams();
  const [detail, setDetail] = useState<PassportDetail | null>(null);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState<CaptureStepKey>('front');
  const [retaking, setRetaking] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setError('');
    getPassport(id)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        const next = catalog.captureSteps.find(
          (step) => !data.captures.some((capture) => capture.stepKey === step.key),
        );
        setSelectedKey(next?.key ?? data.captures[0]?.stepKey ?? 'front');
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : '护照加载失败');
      });
    return () => {
      active = false;
    };
  }, [id, catalog.captureSteps, loadAttempt]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setRetaking(false);
  }, [selectedKey]);

  const selectedStep = catalog.captureSteps.find((step) => step.key === selectedKey) ?? catalog.captureSteps[0];
  const selectedCapture = detail?.captures.find((capture) => capture.stepKey === selectedStep?.key);
  const capturedCount = detail?.captures.length ?? 0;
  const allDone = Boolean(detail && capturedCount >= catalog.captureSteps.length);

  const capturedKeys = useMemo(
    () => new Set(detail?.captures.map((capture) => capture.stepKey) ?? []),
    [detail],
  );

  if (!id) return null;
  if (error && !detail) {
    return (
      <div className="flow-page">
        <ErrorState message={error} onRetry={() => setLoadAttempt((value) => value + 1)} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="flow-page">
        <LoadingState label="正在打开你的验货档案…" />
      </div>
    );
  }
  if (detail.status === 'published') {
    return <Navigate to={`/inspect/${detail.id}/report`} replace />;
  }

  const handleRecorded = async (payload: {
    clip: Blob;
    poster: Blob;
    contactSheet: Blob;
    durationMs: number;
    quality: unknown;
  }) => {
    if (!selectedStep) return;
    const updated = await uploadCapture(detail.id, {
      stepKey: selectedStep.key,
      nonce: detail.captureNonce ?? '',
      clip: payload.clip,
      poster: payload.poster,
      contactSheet: payload.contactSheet,
      durationMs: payload.durationMs,
      quality: payload.quality,
    });
    setDetail(updated);
    setRetaking(false);
    setNotice(`已保存「${selectedStep.label}」`);
    const next = catalog.captureSteps.find(
      (step) => !updated.captures.some((capture) => capture.stepKey === step.key),
    );
    if (next) setSelectedKey(next.key);
  };

  const Icon = selectedStep ? STEP_ICONS[selectedStep.key] : Smartphone;
  const stepIndex = selectedStep ? catalog.captureSteps.findIndex((step) => step.key === selectedStep.key) + 1 : 1;

  return (
    <div className="flow-page capture-page">
      <div className="flow-topline">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          退出并保留草稿
        </Link>
        <span className="flow-topline-note">
          <Lock size={14} />
          证据会话 · 口令 {detail.captureNonce}
        </span>
      </div>

      <InspectionProgress active={1} />

      <div className="flow-heading capture-heading">
        <div>
          <p className="eyebrow">STEP 02 / CAPTURE</p>
          <h1>
            按顺序拍，
            <br />
            让证据自己说话。
          </h1>
        </div>
        <div className="capture-heading-side">
          <p className="flow-heading-note">
            {detail.modelName} · {detail.storage} · {detail.color ?? '未选颜色'}
          </p>
          <div className="capture-count">
            <strong>{capturedCount}</strong>
            <span>/ {catalog.captureSteps.length} 段已保存</span>
          </div>
        </div>
      </div>

      <Link className="btn btn-secondary btn-sm" style={{margin:'8px 0'}} to={'/inspect/'+detail.id+'/handoff'+(allDone?'#tests':'')}>{allDone?'换回待验手机自测':'换设备拍摄 · 显示二维码'}</Link>
      {notice && (
        <div className="notice notice-success" role="status">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}

      {allDone && (
        <div className="capture-complete-banner">
          <div>
            <span className="capture-complete-icon">
              <CheckCircle2 size={22} />
            </span>
            <div>
              <strong>7 个角度的证据已经收齐。</strong>
              <p>请回到待验手机完成自测，或扫码切换设备。</p>
            </div>
          </div>
          <Link to={`/inspect/${detail.id}/checklist`} className="btn btn-primary">
            下一步：功能与配件
            <ArrowRight size={17} />
          </Link>
        </div>
      )}

      <div className="capture-layout">
        <aside className="step-rail" aria-label="拍摄步骤">
          <div className="step-rail-head">
            <span className="eyebrow">CAPTURE LIST</span>
            <span>{capturedCount}/{catalog.captureSteps.length}</span>
          </div>
          <ol>
            {catalog.captureSteps.map((step) => {
              const StepIcon = STEP_ICONS[step.key];
              const captured = capturedKeys.has(step.key);
              const active = step.key === selectedStep?.key;
              return (
                <li key={step.key}>
                  <button
                    type="button"
                    className={cn('step-rail-item', active && 'is-active', captured && 'is-done')}
                    onClick={() => setSelectedKey(step.key)}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span className="step-rail-number">{captured ? <Check size={13} strokeWidth={3} /> : step.order}</span>
                    <span className="step-rail-icon">
                      <StepIcon size={17} />
                    </span>
                    <span className="step-rail-copy">
                      <strong>{step.label}</strong>
                      <small>{captured ? '已保存' : '待拍摄'}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>

        <section className="capture-stage">
          <div className="capture-stage-head">
            <div className="capture-stage-title">
              <span className="icon-tile">
                <Icon size={20} />
              </span>
              <div>
                <span className="eyebrow">STEP {String(stepIndex).padStart(2, '0')} / 07</span>
                <h2>{selectedStep?.label}</h2>
              </div>
            </div>
            <span className="mini-pill">{selectedStep?.durationSec ?? 5} 秒</span>
          </div>

          <div className="mobile-guide-card">
            <p>{selectedStep?.instruction}</p>
            <div className="guide-tip">
              <ShieldCheck size={15} />
              <span>{selectedStep?.tip}</span>
            </div>
          </div>

          {selectedCapture && !retaking ? (
            <>
              <CapturedPreview capture={selectedCapture} label={selectedStep?.label ?? ''} />
              <div className="capture-stage-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRetaking(true)}
                >
                  <RefreshCw size={16} />
                  重拍这一段
                </button>
                {!allDone && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      const next = catalog.captureSteps.find((step) => !capturedKeys.has(step.key));
                      if (next) setSelectedKey(next.key);
                    }}
                  >
                    下一段待拍摄
                    <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {selectedCapture && retaking && (
                <div className="capture-retake-note">
                  <AlertTriangle size={15} />
                  重拍会覆盖这一段旧证据。
                  <button type="button" className="text-link" onClick={() => setRetaking(false)}>
                    <X size={14} />
                    取消重拍
                  </button>
                </div>
              )}
              <CameraRecorder
                key={`${selectedStep?.key}-${retaking ? 'retake' : 'new'}`}
                durationSec={selectedStep?.durationSec ?? 5}
                nonce={detail.captureNonce ?? ''}
                title={selectedStep?.label ?? '验货拍摄'}
                onRecorded={handleRecorded}
                hint="每段 5 秒，口令与时间会写入画面。"
              />
            </>
          )}
        </section>

        <aside className="capture-guide">
          <div className="guide-card">
            <span className="eyebrow">HOW TO SHOOT</span>
            <h3>{selectedStep?.label}</h3>
            <p>{selectedStep?.instruction}</p>
            <div className="guide-tip">
              <ShieldCheck size={16} />
              <span>{selectedStep?.tip}</span>
            </div>
          </div>

          <div className="guide-card guide-card-nonce">
            <div className="guide-nonce-head">
              <span className="eyebrow">SESSION CODE</span>
              <Lock size={14} />
            </div>
            <strong>{detail.captureNonce}</strong>
            <p>口令会写进每一段视频。它只用于绑定本次证据会话，不代表身份认证。</p>
          </div>

          <div className="guide-card guide-card-rules">
            <h3>拍摄规则</h3>
            <ul>
              <li>
                <Video size={15} />
                只能在页面内录制，不能从相册导入
              </li>
              <li>
                <Clock3 size={15} />
                每段至少 3 秒，录满自动停止
              </li>
              <li>
                <Lock size={14} />
                请避开人脸、住址、证件和快递单
              </li>
            </ul>
          </div>

          <div className="guide-card guide-card-muted">
            <p>画面偏暗、反光或失焦时，系统会给出画质提示，你可以直接重拍。</p>
          </div>
        </aside>
      </div>

      <div className="capture-bottom-bar">
        <Link to="/" className="btn btn-ghost btn-sm">
          <ChevronLeft size={16} />
          稍后继续
        </Link>
        <span>已保存的证据会保留在草稿里。</span>
        {!allDone ? (
          <span className="capture-bottom-hint">
            <span className="rec-dot" />
            还差 {catalog.captureSteps.length - capturedCount} 段
          </span>
        ) : (
          <Link to={`/inspect/${detail.id}/checklist`} className="btn btn-primary btn-sm">
            本机自测
            <ArrowRight size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}
