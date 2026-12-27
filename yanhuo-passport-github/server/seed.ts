import type { Checks, FunctionTestKey, QualityMetrics } from '../shared/types';
import { CAPTURE_STEPS, FUNCTION_TESTS } from './catalog';
import {
  applyAnalysis,
  countPassports,
  createPassport,
  publishPassport,
  saveCapture,
  updateChecks,
} from './store';
import { defaultChecks } from './scoring';

// Kept here to make the demo data easy to audit: all demo evidence is explicitly
// labelled and lives under /demo-assets instead of pretending to be real footage.
function demoQuality(): QualityMetrics {
  return { brightness: 132, overexposed: 0.06, dark: 0.04, sharpness: 16.8 };
}

function checks(overrides: {
  batteryHealth?: number | null;
  tests?: Partial<Record<FunctionTestKey, Checks['tests'][FunctionTestKey]>>;
  accessories?: Partial<Checks['accessories']>;
}): Checks {
  const base = defaultChecks();
  const tests = { ...base.tests, ...(overrides.tests ?? {}) };
  const accessories = { ...base.accessories, ...(overrides.accessories ?? {}) };
  return {
    batteryHealth: overrides.batteryHealth ?? base.batteryHealth,
    tests,
    accessories,
  };
}

function seedCaptures(passportId: string, nonce: string, serialQuality?: QualityMetrics): void {
  for (const step of CAPTURE_STEPS) {
    saveCapture(passportId, {
      stepKey: step.key,
      clipPath: null,
      posterPath: `/demo-assets/${step.key}.svg`,
      evidenceKind: 'image',
      durationMs: null,
      quality: step.key === 'serial' && serialQuality ? serialQuality : demoQuality(),
      hash: null,
      source: 'demo',
      nonce,
    });
  }
}

function seedDemoIphone14Pro(): void {
  const createdAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const passport = createPassport(
    {
      modelId: 'iphone-14-pro',
      storage: '256GB',
      color: '深空黑',
      sellerName: '阿泽',
      sellerNote:
        '自用机，屏幕左下角有一道划痕，边框有使用痕迹。没有包装盒，配件只有充电线和手机壳。功能里面容 ID 还没有测试，其他正常。',
    },
    { isDemo: true, id: 'p_demo14pro', slug: 'demo-14pro', createdAt },
  );

  updateChecks(passport.id, {
    checks: checks({
      batteryHealth: 84,
      tests: {
        screen: 'pass',
        cameras: 'pass',
        speakers: 'pass',
        mic: 'pass',
        charging: 'pass',
        wireless: 'pass',
        biometrics: 'untested',
      },
      accessories: { cable: true, case: true },
    }),
  });

  seedCaptures(passport.id, passport.captureNonce ?? '', {
    brightness: 154,
    overexposed: 0.38,
    dark: 0.02,
    sharpness: 2.1,
  });

  applyAnalysis(
    passport.id,
    'demo',
    '示例分析：屏幕左下角有一处需要重点确认的划痕；另有 2 处轻微外观瑕疵，序列号画面存在反光。',
    [
      {
        stepKey: 'front',
        kind: 'scratch',
        severity: 'major',
        location: '屏幕左下角',
        description: '屏幕左下角有一条约 1.5cm 的划痕，浅色背景下可见。',
        confidence: 0.91,
      },
      {
        stepKey: 'back',
        kind: 'dent',
        severity: 'minor',
        location: '后盖右下角',
        description: '后盖右下角有轻微磕碰，边缘有少量掉漆。',
        confidence: 0.78,
      },
      {
        stepKey: 'right',
        kind: 'wear',
        severity: 'minor',
        location: '右侧边框',
        description: '右侧边框有使用痕迹和轻微掉漆。',
        confidence: 0.75,
      },
      {
        stepKey: 'serial',
        kind: 'unclear',
        severity: 'info',
        location: '序列号画面',
        description: '序列号画面存在反光，字符难以完全确认。',
        confidence: 0.55,
      },
      {
        stepKey: 'left',
        kind: 'none',
        severity: 'info',
        location: '左侧边框',
        description: '左侧边框整体平直，未见明显变形。',
        confidence: 0.88,
      },
      {
        stepKey: 'bottom',
        kind: 'wear',
        severity: 'info',
        location: '底部接口',
        description: '充电口有正常使用痕迹，未见明显变形。',
        confidence: 0.86,
      },
    ],
  );

  publishPassport(passport.id);
}

function seedDemoIphone13(): void {
  const createdAt = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();
  const passport = createPassport(
    {
      modelId: 'iphone-13',
      storage: '128GB',
      color: '星光色',
      sellerName: '林小姐',
      sellerNote:
        '自用备用机，已贴膜。屏幕右下角有一道细划痕，后盖左下角有轻微磕碰，功能全部正常。包装盒、充电线、充电头、卡针和手机壳都在，无发票。',
    },
    { isDemo: true, id: 'p_demo13', slug: 'demo-iphone13', createdAt },
  );

  updateChecks(passport.id, {
    checks: checks({
      batteryHealth: 89,
      tests: Object.fromEntries(FUNCTION_TESTS.map((test) => [test.key, 'pass'])) as Checks['tests'],
      accessories: { box: true, cable: true, charger: true, pin: true, case: true },
    }),
  });

  seedCaptures(passport.id, passport.captureNonce ?? '');

  applyAnalysis(
    passport.id,
    'demo',
    '示例分析：7 个步骤均有覆盖，发现 3 处轻微外观瑕疵，未发现需要重点确认的异常。',
    [
      {
        stepKey: 'front',
        kind: 'scratch',
        severity: 'minor',
        location: '屏幕右下角',
        description: '屏幕右下角有一条约 3mm 的细划痕，侧光下更明显。',
        confidence: 0.88,
      },
      {
        stepKey: 'back',
        kind: 'dent',
        severity: 'minor',
        location: '后盖左下角',
        description: '后盖左下角有一处轻微磕碰，未伤及玻璃。',
        confidence: 0.82,
      },
      {
        stepKey: 'right',
        kind: 'wear',
        severity: 'minor',
        location: '右侧边框电源键附近',
        description: '电源键附近有轻微掉漆。',
        confidence: 0.79,
      },
      {
        stepKey: 'left',
        kind: 'none',
        severity: 'info',
        location: '左侧边框',
        description: '左侧边框整体平直，未见明显变形。',
        confidence: 0.9,
      },
      {
        stepKey: 'bottom',
        kind: 'wear',
        severity: 'info',
        location: '底部接口',
        description: '底部接口有正常使用痕迹，未见明显变形。',
        confidence: 0.86,
      },
      {
        stepKey: 'serial',
        kind: 'none',
        severity: 'info',
        location: '序列号',
        description: '序列号已入镜，字符清晰可读。',
        confidence: 0.93,
      },
      {
        stepKey: 'accessories',
        kind: 'none',
        severity: 'info',
        location: '配件',
        description: '包装盒、充电线、充电头、卡针和手机壳均已入镜。',
        confidence: 0.9,
      },
    ],
  );

  publishPassport(passport.id);
}

export function seedDemoPassportsIfEmpty(): void {
  if (countPassports() > 0) return;
  seedDemoIphone14Pro();
  seedDemoIphone13();
}
