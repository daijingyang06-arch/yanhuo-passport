import { CircleDollarSign, Info } from 'lucide-react';
import type { PriceBreakdown } from '../../shared/types';
import { formatCNY } from '../lib';

function histogram(price: PriceBreakdown, buckets = 18): number[] {
  const values = price.distribution.length > 0 ? price.distribution : [price.low, price.mid, price.high];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return Array.from({ length: buckets }, (_, index) => (index === buckets / 2 ? 1 : 0));
  const counts = Array.from({ length: buckets }, () => 0);
  for (const value of values) {
    const index = Math.min(buckets - 1, Math.floor(((value - min) / (max - min)) * buckets));
    counts[index] += 1;
  }
  const peak = Math.max(...counts, 1);
  return counts.map((count) => Math.round((count / peak) * 100));
}

export function PriceBand({
  price,
  compact = false,
  showDisclaimer = true,
}: {
  price: PriceBreakdown | null;
  compact?: boolean;
  showDisclaimer?: boolean;
}) {
  if (!price) return null;
  const isEnough = price.sampleCount >= 20;
  const bars = histogram(price);
  const isDemoSource = price.source.includes('演示');

  if (compact) {
    return (
      <div className="price-compact">
        <div className="price-compact-row">
          <span className="eyebrow">合理成交区间</span>
          <span className="mini-pill">{isDemoSource ? '演示行情' : '市场样本'}</span>
        </div>
        {isEnough ? (
          <div className="price-compact-range">
            <strong>{formatCNY(price.low)}</strong>
            <span>—</span>
            <strong>{formatCNY(price.high)}</strong>
          </div>
        ) : (
          <div className="price-compact-range price-insufficient">样本不足，暂不估价</div>
        )}
        <p className="price-compact-meta">
          {price.sampleCount} 条样本 · {price.dateRange.from} 至 {price.dateRange.to}
        </p>
      </div>
    );
  }

  return (
    <section className="price-panel" aria-label="价格参考">
      <div className="price-panel-head">
        <div className="price-panel-title">
          <span className="icon-tile icon-tile-soft">
            <CircleDollarSign size={19} />
          </span>
          <div>
            <span className="eyebrow">PRICE REFERENCE</span>
            <h3>价格参考</h3>
          </div>
        </div>
        <span className="mini-pill">{isDemoSource ? '演示行情' : '市场样本'}</span>
      </div>

      {!isEnough ? (
        <div className="price-insufficient-box">
          <Info size={18} />
          <div>
            <strong>样本不足，暂不输出价格区间</strong>
            <p>目前只有 {price.sampleCount} 条可比样本，至少需要 20 条才适合给出参考。</p>
          </div>
        </div>
      ) : (
        <>
          <div className="price-main">
            <div>
              <span className="price-label">合理成交区间</span>
              <div className="price-range">
                <strong>{formatCNY(price.low)}</strong>
                <span className="price-dash">—</span>
                <strong>{formatCNY(price.high)}</strong>
              </div>
            </div>
            <div className="price-mid">
              <span>中位参考</span>
              <strong>{formatCNY(price.mid)}</strong>
            </div>
          </div>

          <div className="price-histogram" aria-label="可比样本价格分布">
            {bars.map((height, index) => (
              <span
                key={index}
                className="price-histogram-bar"
                style={{ height: `${Math.max(6, height)}%` }}
              />
            ))}
          </div>

          <div className="price-quick">
            <div>
              <span>快速成交</span>
              <strong>{formatCNY(price.fast)}</strong>
            </div>
            <div>
              <span>可等待价</span>
              <strong>{formatCNY(price.wait)}</strong>
            </div>
            <div>
              <span>样本数量</span>
              <strong>{price.sampleCount} 条</strong>
            </div>
          </div>
        </>
      )}

      <div className="price-meta">
        <p>
          <span>依据</span>
          {price.basis}
        </p>
        <p>
          <span>来源</span>
          {price.source} · {price.dateRange.from} 至 {price.dateRange.to}
        </p>
        {price.assumedCondition && (
          <p className="price-assumption">
            <Info size={14} />
            尚未形成品相评级，区间按平均成色估算。
          </p>
        )}
      </div>
      {showDisclaimer && <p className="price-disclaimer">{price.disclaimer}</p>}
    </section>
  );
}
