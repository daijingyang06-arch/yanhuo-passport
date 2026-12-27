import type {
  AnalysisMode,
  CaptureStepKey,
  ConditionGrade,
  Finding,
  MatchResult,
  QualityMetrics,
} from '../shared/types';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function formatCNY(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(date);
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function shortHash(hash: string | null | undefined): string {
  if (!hash) return '示例证据 · 无哈希';
  return `${hash.slice(0, 10)}…`;
}

export function sourceLabel(source: Finding['source']): string {
  if (source === 'ai') return 'AI 疑似 · 待复核';
  if (source === 'seller') return '卖家自述';
  return '卖家已复核';
}

export function analysisModeLabel(mode: AnalysisMode): string {
  if (mode === 'demo') return '示例分析';
  if (mode === 'vision') return 'AI 视觉分析';
  if (mode === 'basic') return '证据记录模式';
  return '待分析';
}

export function displayGradeLabel(mode: AnalysisMode, label: string | null | undefined): string {
  if (mode === 'basic' && label) return `自评·${label}`;
  return label ?? '未评级';
}

export function gradeClass(grade: ConditionGrade | null): string {
  if (!grade) return 'grade-none';
  return `grade-${grade.toLowerCase()}`;
}

export function severityLabel(severity: string): string {
  if (severity === 'major') return '需要重点确认';
  if (severity === 'minor') return '轻微瑕疵';
  return '信息';
}

export function severityShortLabel(severity: string): string {
  if (severity === 'major') return '重点';
  if (severity === 'minor') return '轻微';
  return '信息';
}

export function testResultLabel(result: string): string {
  if (result === 'pass') return '正常';
  if (result === 'fail') return '异常';
  return '未测试';
}

export function qualityWarnings(quality: QualityMetrics | null | undefined): string[] {
  if (!quality) return [];
  const warnings: string[] = [];
  if (quality.overexposed > 0.32) warnings.push('过曝或反光');
  if (quality.brightness < 45) warnings.push('画面偏暗');
  if (quality.brightness > 222) warnings.push('画面偏亮');
  if (quality.sharpness < 4) warnings.push('清晰度偏低');
  return warnings;
}

export function qualitySummary(quality: QualityMetrics | null | undefined): string {
  const warnings = qualityWarnings(quality);
  if (!quality) return '未采集画质';
  if (warnings.length === 0) return '画质正常';
  return `画质提示：${warnings.join('、')}`;
}

export function matchLabel(result: MatchResult | null | undefined): string {
  if (result === 'match') return '一致';
  if (result === 'mismatch') return '发现不一致';
  if (result === 'unclear') return '无法判断';
  return '待核验';
}

export function matchClass(result: MatchResult | null | undefined): string {
  if (result === 'match') return 'match-match';
  if (result === 'mismatch') return 'match-mismatch';
  if (result === 'unclear') return 'match-unclear';
  return 'match-pending';
}

export function captureLabel(key: CaptureStepKey | null | undefined): string {
  if (!key) return '整体';
  const labels: Record<CaptureStepKey, string> = {
    front: '正面屏幕',
    back: '背面与镜头',
    left: '左侧边框',
    right: '右侧边框',
    bottom: '底部接口',
    serial: '序列号 / IMEI',
    accessories: '配件全家福',
  };
  return labels[key] ?? key;
}

export function countLabel(count: number, unit = '处'): string {
  return count > 0 ? `${count} ${unit}` : '无';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function publicUrl(path: string): string {
  return `${window.location.origin}${path}`;
}

export function blobToPoster(blob: Blob): string {
  return URL.createObjectURL(blob);
}

export function makeSealCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const values = new Uint8Array(6);
  crypto.getRandomValues(values);
  let code = '';
  for (const value of values) code += alphabet[value % alphabet.length];
  return `YH-${code.slice(0, 3)}-${code.slice(3)}`;
}

export function pct(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `${Math.round(value * 100)}%`;
}
