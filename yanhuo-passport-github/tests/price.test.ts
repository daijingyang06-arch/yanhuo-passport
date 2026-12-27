import test from 'node:test';
import assert from 'node:assert/strict';
import type { Checks, Scores } from '../shared/types';
import { computePrice } from '../server/price';
import { defaultChecks } from '../server/scoring';

function checks(overrides: Partial<Checks> = {}): Checks {
  const value = defaultChecks();
  value.batteryHealth = 89;
  value.accessories = {
    box: true,
    cable: true,
    charger: true,
    pin: false,
    case: false,
    receipt: false,
  };
  return { ...value, ...overrides };
}

function scores(overall: number): Scores {
  return {
    overall,
    appearance: overall,
    function: 94,
    accessories: 70,
    coverage: 100,
    grade: overall >= 88 ? 'A' : 'B',
    gradeLabel: overall >= 88 ? '良好' : '一般',
    basis: 'seller',
  };
}

test('price engine returns a usable interval from enough samples', () => {
  const price = computePrice('iphone-13', '128GB', scores(90), checks());
  assert.ok(price);
  assert.ok(price.sampleCount >= 20);
  assert.ok(price.low <= price.mid);
  assert.ok(price.mid <= price.high);
  assert.ok(price.fast <= price.low);
  assert.ok(price.wait >= price.high);
  assert.equal(price.distribution.length, price.sampleCount);
  assert.match(price.source, /演示/);
  assert.ok(price.dateRange.from <= price.dateRange.to);
  assert.equal(price.assumedCondition, false);
});

test('a lower condition score produces a lower reference price', () => {
  const excellent = computePrice('iphone-14', '256GB', scores(94), checks());
  const worn = computePrice('iphone-14', '256GB', scores(78), checks());
  assert.ok(excellent && worn);
  assert.ok(worn.mid < excellent.mid);
});

test('battery health and accessories affect the reference price', () => {
  const strong = computePrice('iphone-13', '128GB', scores(90), checks({ batteryHealth: 96 }));
  const weak = computePrice(
    'iphone-13',
    '128GB',
    scores(90),
    checks({ batteryHealth: 79, accessories: defaultChecks().accessories }),
  );
  assert.ok(strong && weak);
  assert.ok(weak.mid < strong.mid);
});

test('missing condition grade falls back to an assumed condition and says so', () => {
  const price = computePrice('iphone-13', '128GB', null, checks());
  assert.ok(price);
  assert.equal(price.assumedCondition, true);
  assert.match(price.basis, /按平均成色估算/);
});

test('unknown models or storage sizes do not produce a price', () => {
  assert.equal(computePrice('unknown-model', '128GB', scores(90), checks()), null);
  assert.equal(computePrice('iphone-13', '999GB', scores(90), checks()), null);
});

test('same inputs are deterministic', () => {
  const first = computePrice('iphone-15-pro', '256GB', scores(88), checks());
  const second = computePrice('iphone-15-pro', '256GB', scores(88), checks());
  assert.deepEqual(first, second);
});

test('Redmi K70 and Xiaomi 14 have independent price references', () => {
  for (const [modelId, storage] of [
    ['redmi-k70', '12GB+256GB'],
    ['xiaomi-14', '8GB+256GB'],
  ] as const) {
    const price = computePrice(modelId, storage, scores(90), checks());
    assert.ok(price, `${modelId} should have a price`);
    assert.ok(price.sampleCount >= 20);
    assert.ok(price.low > 0);
    assert.ok(price.low <= price.high);
  }
});