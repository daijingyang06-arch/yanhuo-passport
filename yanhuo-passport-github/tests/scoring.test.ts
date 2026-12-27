import test from 'node:test';
import assert from 'node:assert/strict';
import type { Checks, Finding, Scores } from '../shared/types';
import {
  accessoryScore,
  buildLimits,
  computeScores,
  defaultChecks,
  functionScore,
  gradeFor,
  normalizeChecks,
} from '../server/scoring';

function finding(overrides: Partial<Finding>): Finding {
  return {
    id: 1,
    stepKey: 'front',
    kind: 'scratch',
    severity: 'minor',
    location: '屏幕',
    description: '可见划痕',
    confidence: 0.8,
    source: 'seller',
    evidencePath: null,
    evidenceKind: null,
    evidenceTimeMs: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function allPassChecks(batteryHealth: number | null = 89): Checks {
  const checks = defaultChecks();
  checks.batteryHealth = batteryHealth;
  for (const key of Object.keys(checks.tests) as Array<keyof Checks['tests']>) {
    checks.tests[key] = 'pass';
  }
  for (const key of ['box', 'cable', 'charger', 'pin', 'case'] as const) {
    checks.accessories[key] = true;
  }
  return checks;
}

test('未自测不生成综合评级', () => {
  const scores = computeScores({
    findings: [],
    checks: defaultChecks(),
    capturedCount: 7,
    mode: 'basic',
  });
  assert.equal(scores.appearance, 94);
  assert.equal(scores.overall, null);
  assert.equal(scores.grade, null);
  assert.equal(scores.basis, 'seller');
  assert.equal(scores.coverage, 100);
  assert.equal(scores.function, null);
});

test('seller findings can form a grade but remain labelled as seller-sourced', () => {
  const scores = computeScores({
    findings: [finding({})],
    checks: allPassChecks(88),
    capturedCount: 7,
    mode: 'basic',
  });
  assert.equal(scores.appearance, 90);
  assert.equal(scores.overall, 92);
  assert.equal(scores.grade, 'A');
  assert.equal(scores.basis, 'seller');
  assert.equal(scores.accessories, 80);
});

test('demo findings produce the seeded A grade for the iPhone 13 example', () => {
  const findings = [
    finding({ severity: 'minor', source: 'ai' }),
    finding({ id: 2, severity: 'minor', source: 'ai' }),
    finding({ id: 3, severity: 'minor', source: 'ai' }),
  ];
  const scores = computeScores({
    findings,
    checks: allPassChecks(89),
    capturedCount: 7,
    mode: 'demo',
  });
  assert.equal(scores.appearance, 86);
  assert.equal(scores.overall, 90);
  assert.equal(scores.grade, 'A');
  assert.equal(scores.gradeLabel, '良好');
  assert.equal(scores.basis, 'demo');
});

test('major findings have a larger penalty than minor findings', () => {
  const minor = computeScores({
    findings: [finding({ severity: 'minor' })],
    checks: allPassChecks(89),
    capturedCount: 7,
    mode: 'basic',
  });
  const major = computeScores({
    findings: [finding({ severity: 'major' })],
    checks: allPassChecks(89),
    capturedCount: 7,
    mode: 'basic',
  });
  assert.ok(minor.overall !== null && major.overall !== null);
  assert.ok(major.overall < minor.overall);
});

test('疑似不扣分，待核实不评级，确认后才计入，配件不影响品相',()=>{
  const checks=allPassChecks(95);
  const score=(source:Finding['source'])=>computeScores({mode:'vision',checks,capturedCount:7,findings:[finding({source})]});
  assert.equal(score('ai').overall,null);
  assert.equal(score('human').appearance,92);
  const before=score('human').overall;
  checks.accessories.box=false;
  assert.equal(score('human').overall,before);
});

test('grades follow the documented thresholds', () => {
  assert.deepEqual(gradeFor(95), { grade: 'S', label: '准新' });
  assert.deepEqual(gradeFor(88), { grade: 'A', label: '良好' });
  assert.deepEqual(gradeFor(80), { grade: 'B', label: '一般' });
  assert.deepEqual(gradeFor(70), { grade: 'C', label: '需注意' });
  assert.deepEqual(gradeFor(69), { grade: 'D', label: '风险较高' });
});

test('function score penalises failures, untested items and low battery health', () => {
  const clean = allPassChecks(95);
  assert.equal(functionScore(clean), 96);
  clean.tests.cameras = 'fail';
  clean.batteryHealth = 79;
  assert.equal(functionScore(clean), 74);
  clean.tests.mic = 'untested';
  assert.equal(functionScore(clean), null);
  assert.equal(accessoryScore(clean), 80);
});

test('checks normalisation clamps battery health and preserves known values', () => {
  const normalised = normalizeChecks({
    batteryHealth: 143,
    tests: { cameras: 'fail', screen: 'nonsense' },
    accessories: { box: true },
  });
  assert.equal(normalised.batteryHealth, 100);
  assert.equal(normalised.tests.cameras, 'fail');
  assert.equal(normalised.tests.screen, 'untested');
  assert.equal(normalised.accessories.box, true);
  assert.equal(normalised.accessories.cable, false);
});

test('missing battery health stays missing rather than becoming zero', () => {
  const normalised = normalizeChecks({ batteryHealth: null });
  assert.equal(normalised.batteryHealth, null);
});

test('limits disclose missing coverage, untested items and AI boundaries', () => {
  const checks = defaultChecks();
  checks.tests.cameras = 'pass';
  const limits = buildLimits({
    mode: 'basic',
    isDemo: true,
    findings: [],
    checks,
    captures: [],
  });
  assert.ok(limits.some((limit) => limit.includes('演示')));
  assert.ok(limits.some((limit) => limit.includes('AI 视觉识别未启用')));
  assert.ok(limits.some((limit) => limit.includes('7 个检查步骤尚未覆盖')));
  assert.ok(limits.some((limit) => limit.includes('扬声器与听筒')));
  assert.ok(limits.some((limit) => limit.includes('摄像头') === false));
  assert.ok(limits.some((limit) => limit.includes('未拆机检测')));
});

test('quality warnings are attached to limits when serial capture is poor', () => {
  const checks = allPassChecks();
  const limits = buildLimits({
    mode: 'vision',
    isDemo: false,
    findings: [],
    checks,
    captures: [
      {
        id: 1,
        stepKey: 'serial',
        clipPath: '/uploads/a.webm',
        posterPath: '/uploads/a.jpg',
        contactSheetPath: null,
        evidenceKind: 'video',
        durationMs: 4000,
        quality: { brightness: 160, overexposed: 0.4, dark: 0, sharpness: 2 },
        hash: null,
        source: 'camera',
        nonce: null,
        createdAt: new Date().toISOString(),
      },
    ],
  });
  assert.ok(limits.some((limit) => limit.includes('序列号画面存在画质提示')));
});