import type { Checks, PriceBreakdown, Scores } from '../shared/types';
import { ACCESSORIES, getModel, getStoragePrice, PRICE_DISCLAIMER } from './catalog';

interface Comparable {
  basePrice: number;
  conditionScore: number;
  batteryHealth: number;
  box: boolean;
  charger: boolean;
  cable: boolean;
  receipt: boolean;
  noise: number;
  daysAgo: number;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-9);
  const v = Math.max(random(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function conditionFactor(score: number): number {
  return 1 + (score - 90) * 0.0075;
}

function batteryFactor(health: number): number {
  return 1 + (health - 90) * 0.002;
}

function accessoryFactor(input: {
  box: boolean;
  charger: boolean;
  cable: boolean;
  receipt: boolean;
}): number {
  return (
    1 +
    (input.box ? 0.025 : 0) +
    (input.charger ? 0.015 : 0) +
    (input.cable ? 0.01 : 0) +
    (input.receipt ? 0.01 : 0)
  );
}

function buildComparables(modelId: string, storage: string, basePrice: number): Comparable[] {
  const random = mulberry32(hashString(`${modelId}:${storage}:v1`));
  const count = 42 + Math.floor(random() * 9);
  const comparables: Comparable[] = [];

  for (let index = 0; index < count; index += 1) {
    const conditionScore = Math.round(clamp(90 + gaussian(random) * 5.5, 72, 99));
    const batteryHealth = Math.round(clamp(90 + gaussian(random) * 5, 78, 100));
    const box = random() < 0.58;
    const charger = random() < 0.42;
    const cable = random() < 0.55;
    const receipt = random() < 0.25;
    const noise = 0.965 + random() * 0.07;
    const daysAgo = 1 + Math.floor(random() * 75);
    const price =
      basePrice *
      conditionFactor(conditionScore) *
      batteryFactor(batteryHealth) *
      accessoryFactor({ box, charger, cable, receipt }) *
      noise;

    comparables.push({
      basePrice: price,
      conditionScore,
      batteryHealth,
      box,
      charger,
      cable,
      receipt,
      noise,
      daysAgo,
    });
  }
  return comparables;
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

function roundToTen(value: number): number {
  return Math.round(value / 10) * 10;
}

function dateDaysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function computePrice(
  modelId: string,
  storage: string,
  scores: Scores | null,
  checks: Checks,
): PriceBreakdown | null {
  const model = getModel(modelId);
  if (!model) return null;
  const basePrice = getStoragePrice(model, storage);
  if (basePrice === null) return null;

  const comparables = buildComparables(modelId, storage, basePrice);
  const assumedCondition = !scores || scores.overall === null;
  const targetScore = scores?.overall ?? 90;
  const battery = checks.batteryHealth ?? 90;
  const targetAccessory = {
    box: checks.accessories.box,
    charger: checks.accessories.charger,
    cable: checks.accessories.cable,
    receipt: checks.accessories.receipt,
  };
  const targetFactors = {
    condition: conditionFactor(targetScore),
    battery: batteryFactor(battery),
    accessory: accessoryFactor(targetAccessory),
  };

  const adjusted = comparables
    .map((comparable) => {
      const compFactors = {
        condition: conditionFactor(comparable.conditionScore),
        battery: batteryFactor(comparable.batteryHealth),
        accessory: accessoryFactor({
          box: comparable.box,
          charger: comparable.charger,
          cable: comparable.cable,
          receipt: comparable.receipt,
        }),
      };
      return (
        comparable.basePrice *
        (targetFactors.condition / compFactors.condition) *
        (targetFactors.battery / compFactors.battery) *
        (targetFactors.accessory / compFactors.accessory)
      );
    })
    .sort((a, b) => a - b);

  const distribution = adjusted.map((price) => roundToTen(price));
  const low = roundToTen(quantile(adjusted, 0.25));
  const mid = roundToTen(quantile(adjusted, 0.5));
  const high = roundToTen(quantile(adjusted, 0.75));
  const fast = roundToTen(quantile(adjusted, 0.2));
  const wait = roundToTen(quantile(adjusted, 0.8));
  const minDays = Math.min(...comparables.map((item) => item.daysAgo));
  const maxDays = Math.max(...comparables.map((item) => item.daysAgo));
  const selectedAccessories = ACCESSORIES.filter(
    (accessory) => checks.accessories[accessory.key],
  ).length;

  const batteryBasis =
    checks.batteryHealth === null
      ? '电池健康未提供，按 90% 估算'
      : `电池健康 ${checks.batteryHealth}%`;

  return {
    low,
    mid,
    high,
    fast,
    wait,
    sampleCount: comparables.length,
    dateRange: { from: dateDaysAgo(maxDays), to: dateDaysAgo(minDays) },
    source: '内置演示成交样本',
    basis: `${assumedCondition ? '成色未判定，按平均成色估算' : `成色 ${targetScore} 分`}，${batteryBasis}，含 ${selectedAccessories} 项配件；共 ${comparables.length} 条样本。`,
    disclaimer: PRICE_DISCLAIMER,
    distribution,
    assumedCondition,
  };
}
