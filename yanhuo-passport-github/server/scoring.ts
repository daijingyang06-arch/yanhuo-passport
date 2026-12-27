import type {
  AnalysisMode,
  Capture,
  CaptureStepKey,
  Checks,
  ConditionGrade,
  Finding,
  FunctionTestKey,
  QualityMetrics,
  Scores,
  Severity,
  TestResult,
} from '../shared/types';
import { ACCESSORIES, FUNCTION_TESTS } from './catalog';

export const TOTAL_CAPTURE_STEPS = 7;

export function defaultChecks(): Checks {
  return {
    batteryHealth: null,
    tests: Object.fromEntries(
      FUNCTION_TESTS.map((test) => [test.key, 'untested' as TestResult]),
    ) as Record<FunctionTestKey, TestResult>,
    accessories: Object.fromEntries(
      ACCESSORIES.map((accessory) => [accessory.key, false]),
    ) as Checks['accessories'],
  };
}

export function normalizeChecks(input: unknown): Checks {
  const base = defaultChecks();
  if (!input || typeof input !== 'object') return base;
  const raw = input as Record<string, unknown>;
  const rawTests = (raw.tests ?? {}) as Record<string, unknown>;
  const rawAccessories = (raw.accessories ?? {}) as Record<string, unknown>;

  for (const test of FUNCTION_TESTS) {
    const value = rawTests[test.key];
    if (value === 'pass' || value === 'fail' || value === 'untested') {
      base.tests[test.key] = value;
    }
  }
  for (const accessory of ACCESSORIES) {
    base.accessories[accessory.key] = Boolean(rawAccessories[accessory.key]);
  }

  if (typeof raw.cycles === 'number' && Number.isInteger(raw.cycles) && raw.cycles >= 0 && raw.cycles <= 20000) base.cycles = raw.cycles;
  if(base.cycles!=null && raw.cycleFromLog===true) base.cycleFromLog=true;
  if(typeof raw.repairSource==='string' && ['卖家自述','卖家核对售后工单','卖家核对维修凭证'].includes(raw.repairSource) && typeof raw.repairNote==='string' && raw.repairNote.trim()){
    base.repairSource=raw.repairSource;
    base.repairNote=raw.repairNote.trim().slice(0,160);
  }
  if (raw.batterySource === 'OCR' || raw.batterySource === 'USB' || raw.batterySource === 'USB 容量比估算') base.batterySource = raw.batterySource;
  const rawBattery = raw.batteryHealth;
  if (rawBattery !== null && rawBattery !== undefined && rawBattery !== '') {
    const battery = Number(rawBattery);
    if (Number.isFinite(battery)) {
      base.batteryHealth = Math.max(0, Math.min(100, Math.round(battery)));
    }
  }
  return base;
}

export function countAccessories(checks: Checks): number {
  return ACCESSORIES.filter((accessory) => checks.accessories[accessory.key]).length;
}

export function accessoryScore(checks: Checks): number {
  return ACCESSORIES.reduce(
    (sum, accessory) => sum + (checks.accessories[accessory.key] ? accessory.weight : 0),
    0,
  );
}

export function functionScore(checks: Checks): number | null {
  if (FUNCTION_TESTS.some(t=>checks.tests[t.key]==='untested')) return null;
  let score = 96;
  for (const test of FUNCTION_TESTS) {
    const result = checks.tests[test.key];
    if (result === 'fail') score -= 12;

  }
  if (checks.batteryHealth === null) return Math.max(35,score);
  if (checks.batteryHealth < 80) {
    score -= 10;
  } else if (checks.batteryHealth < 85) {
    score -= 5;
  } else if (checks.batteryHealth < 90) {
    score -= 2;
  }
  return Math.max(35, Math.min(99, Math.round(score)));
}

export function gradeFor(score: number): { grade: ConditionGrade; label: string } {
  if (score >= 95) return { grade: 'S', label: '准新' };
  if (score >= 88) return { grade: 'A', label: '良好' };
  if (score >= 80) return { grade: 'B', label: '一般' };
  if (score >= 70) return { grade: 'C', label: '需注意' };
  return { grade: 'D', label: '风险较高' };
}

interface ScoreInput {
  findings: Finding[];
  checks: Checks;
  capturedCount: number;
  totalSteps?: number;
  mode: AnalysisMode;
}

export function computeScores({
  findings,
  checks,
  capturedCount,
  totalSteps = TOTAL_CAPTURE_STEPS,
  mode,
}: ScoreInput): Scores {
  const coverage = Math.round((capturedCount / totalSteps) * 100);
  const accessories = accessoryScore(checks);
  const fn = functionScore(checks);
  const pending=mode==='vision' && findings.some(f=>f.source==='ai' && (f.severity!=='info'||f.kind==='unclear'||f.kind==='mismatch'));
  const visualFindings = findings.filter(f=>f.severity!=='info' && (mode==='demo'||f.source!=='ai'));
  const sellerBased = mode === 'basic';

  let appearance: number | null = null;
  if (mode === 'vision' || mode === 'demo') {
    appearance = 95;
    for (const finding of visualFindings) {
      appearance -= finding.severity === 'major' ? 9 : 3;
    }
    appearance = Math.max(55, Math.min(99, appearance));
  } else if (sellerBased) {
    appearance = 94;
    for (const finding of visualFindings) {
      appearance -= finding.severity === 'major' ? 10 : 4;
    }
    appearance = Math.max(45, Math.min(97, appearance));
  }

  if(pending || capturedCount<totalSteps) appearance=null;
  const overall =
    appearance === null || fn === null
      ? null
      : Math.round(
          mode==='demo'?appearance * 0.45 + fn * 0.35 + accessories * 0.1 + coverage * 0.1 : appearance * 0.6 + fn * 0.4,
        );

  const gradeInfo = overall === null ? null : gradeFor(overall);
  const basis: Scores['basis'] =
    mode === 'demo'
      ? 'demo'
      : mode === 'vision'
        ? 'vision'
        : sellerBased
          ? 'seller'
          : 'none';

  return {
    overall,
    appearance,
    function: fn,
    accessories,
    coverage,
    grade: gradeInfo?.grade ?? null,
    gradeLabel: gradeInfo?.label ?? (pending?'待复核':fn===null?'待自测':'未评级'),
    basis,
  };
}

export function qualityWarnings(quality: QualityMetrics | null | undefined): string[] {
  if (!quality) return [];
  const warnings: string[] = [];
  if (quality.overexposed > 0.32) warnings.push('画面存在明显过曝或反光');
  if (quality.brightness < 45) warnings.push('画面偏暗');
  if (quality.brightness > 222) warnings.push('画面偏亮');
  if (quality.sharpness < 4) warnings.push('清晰度偏低');
  return warnings;
}

interface LimitInput {
  mode: AnalysisMode;
  isDemo: boolean;
  findings: Finding[];
  checks: Checks;
  captures: Capture[];
  totalSteps?: number;
}

export function buildLimits({
  mode,
  isDemo,
  findings,
  checks,
  captures,
  totalSteps = TOTAL_CAPTURE_STEPS,
}: LimitInput): string[] {
  const limits: string[] = [];

  if (isDemo) {
    limits.push('本护照使用内置演示样本与示例证据，仅用于产品展示。');
  }
  if (mode === 'basic') {
    limits.push(
      'AI 视觉识别未启用，本报告不包含 AI 外观缺陷判断；综合等级与外观分由卖家自测生成，仅供参考。',
    );
  }
  if (mode === 'pending') {
    limits.push('尚未执行 AI 分析，当前报告仅包含拍摄证据与卖家自测结果。');
  }
  if (mode === 'vision' && !findings.some((finding) => finding.severity !== 'info')) {
    limits.push('AI 未在已覆盖画面中发现明显外观异常，该结论仅为观察结果，不等于保证无瑕疵。');
  }

  limits.push('未拆机检测，内部维修与进水历史无法从视频判断。');
  limits.push('真伪、网络锁与保修状态未核验。');

  if (checks.batteryHealth !== null) {
    limits.push('电池健康数值来自卖家提供的系统截图或自述。');
  } else {
    limits.push('未提供电池健康数值。');
  }

  const missing = Math.max(0, totalSteps - captures.length);
  if (missing > 0) {
    limits.push(`有 ${missing} 个检查步骤尚未覆盖。`);
  }

  const untested = FUNCTION_TESTS.filter((test) => checks.tests[test.key] === 'untested');
  if (untested.length > 0) {
    limits.push(`以下功能项尚未测试：${untested.map((test) => test.label).join('、')}。`);
  }

  const serialCapture = captures.find((capture) => capture.stepKey === 'serial');
  if (serialCapture && qualityWarnings(serialCapture.quality).length > 0) {
    limits.push('序列号画面存在画质提示，字符可读性建议在挑战环节复核。');
  }

  return Array.from(new Set(limits));
}

export function conditionScoreForPrice(scores: Scores | null): {
  score: number;
  assumed: boolean;
} {
  if (scores && scores.overall !== null) {
    return { score: scores.overall, assumed: false };
  }
  return { score: 90, assumed: true };
}

export function severityLabel(severity: Severity): string {
  if (severity === 'major') return '需要重点确认';
  if (severity === 'minor') return '轻微瑕疵';
  return '信息';
}

export function testResultLabel(result: TestResult): string {
  if (result === 'pass') return '正常';
  if (result === 'fail') return '异常';
  return '未测试';
}

export function captureStepLabel(key: CaptureStepKey): string {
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
