import type { ReactNode } from 'react';
import { AlertTriangle, BadgeCheck, CircleDot, Info, Sparkles, Trash2, UserRound } from 'lucide-react';
import type { Capture, Finding } from '../../shared/types';
import { captureLabel, cn, pct, qualitySummary, sourceLabel } from '../lib';

export function FindingCard({
  finding,
  showStep = true,
  onDelete,
}: {
  finding: Finding;
  showStep?: boolean;
  onDelete?: (finding: Finding) => void;
}) {
  const Icon =
    finding.severity === 'major' ? AlertTriangle : finding.severity === 'minor' ? CircleDot : Info;
  const SourceIcon =
    finding.source === 'ai' ? Sparkles : finding.source === 'seller' ? UserRound : BadgeCheck;

  return (
    <article className={cn('finding-card', `finding-${finding.severity}`)}>
      <span className="finding-icon">
        <Icon size={18} />
      </span>
      <div className="finding-main">
        <div className="finding-meta">
          <span className={`finding-severity finding-severity-${finding.severity}`}>
            {finding.severity === 'major'
              ? '需要重点确认'
              : finding.severity === 'minor'
                ? '轻微瑕疵'
                : '说明'}
          </span>
          {showStep && finding.stepKey && (
            <span className="finding-step">{captureLabel(finding.stepKey)}</span>
          )}
          <span className="finding-source">
            <SourceIcon size={12} />
            {sourceLabel(finding.source)}
          </span>
          {finding.confidence !== null && (
            <span className="finding-confidence">置信度 {pct(finding.confidence)}</span>
          )}
        </div>
        {finding.location && <p className="finding-location">{finding.location}</p>}
        <p className="finding-description">{finding.description}</p>
        {finding.evidenceKind==='video' && finding.evidencePath && finding.evidenceTimeMs!=null &&
          <Replay url={finding.evidencePath} ms={finding.evidenceTimeMs}/>}
      </div>
      {onDelete && finding.source === 'seller' && (
        <button
          type="button"
          className="icon-btn finding-delete"
          aria-label="删除卖家自述"
          onClick={() => onDelete(finding)}
        >
          <Trash2 size={15} />
        </button>
      )}
    </article>
  );
}

function Replay({url,ms}:{url:string;ms:number}) {
  const seconds=ms/1000;
  const label=String(Math.floor(seconds/60)).padStart(2,'0')+':'+(seconds%60).toFixed(2).padStart(5,'0');
  return <details onToggle={e=>{
    const player=e.currentTarget.querySelector('video');
    if(!player) return;
    if(!e.currentTarget.open) player.pause();
    else if(player.readyState) player.currentTime=seconds;
    else player.load();
  }}>
    <summary className="text-link" style={{cursor:'pointer'}}>回看视频 · {label}</summary>
    <video controls playsInline preload="none" src={url+'#t='+seconds}
      style={{width:'100%',maxHeight:'45vh',background:'#111'}}
      onLoadedMetadata={e=>{e.currentTarget.currentTime=seconds;}}/>
  </details>;
}

export function CaptureMedia({
  capture,
  label,
  story,
  compact = false,
}: {
  capture: Capture;
  label: string;
  story?: ReactNode;
  compact?: boolean;
}) {
  const isVideo = capture.evidenceKind === 'video' && capture.clipPath;
  const src = isVideo ? capture.clipPath : capture.posterPath;
  return (
    <article className={cn('evidence-card', compact && 'evidence-card-compact')}>
      <div className="evidence-media">
        {isVideo ? (
          <video
            controls
            playsInline
            preload="metadata"
            poster={capture.posterPath ?? undefined}
            src={capture.clipPath ?? undefined}
          />
        ) : src ? (
          <img src={src} alt={`${label} 的证据帧`} />
        ) : (
          <div className="evidence-empty">未覆盖</div>
        )}
        <span className="evidence-kind">{isVideo ? '视频证据' : capture.source === 'demo' ? '示例证据帧' : '证据帧'}</span>
        {capture.quality && (
          <span className="evidence-quality">{qualitySummary(capture.quality)}</span>
        )}
      </div>
      <div className="evidence-copy">
        <div className="evidence-title">
          <h4>{label}</h4>
          <span className="evidence-hash">{capture.source === 'demo' ? '示例' : capture.hash ? `SHA ${capture.hash.slice(0, 8)}` : '已记录'}</span>
        </div>
        {story && <div className="evidence-story">{story}</div>}
      </div>
    </article>
  );
}
