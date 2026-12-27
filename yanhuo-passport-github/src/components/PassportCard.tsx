import { Link } from 'react-router-dom';
import { ArrowUpRight, Camera, Circle } from 'lucide-react';
import type { PassportSummary } from '../../shared/types';
import { formatCNY, formatDate, gradeClass, sourceLabel } from '../lib';
import { ScoreRing } from './ScoreRing';

function challengeLabel(status: string | null | undefined): string | null {
  if (status === 'pending') return '挑战进行中';
  if (status === 'submitted') return '挑战待核验';
  if (status === 'reviewed') return '已完成挑战';
  return null;
}

export function PassportCard({ passport }: { passport: PassportSummary }) {
  const isDraft = passport.status !== 'published';
  const selfAssessed = passport.analysisMode === 'basic' && Boolean(passport.conditionGrade);
  const draftReady = isDraft && passport.coverCount >= passport.totalSteps;
  const to = isDraft
    ? draftReady
      ? `/inspect/${passport.id}/report`
      : `/inspect/${passport.id}/capture`
    : `/p/${passport.slug ?? passport.id}`;
  const price = passport.price;
  const challenge = challengeLabel(passport.latestChallenge?.status);

  return (
    <Link to={to} className="passport-card">
      <div className="passport-card-cover">
        {passport.coverImage ? (
          <img src={passport.coverImage} alt={`${passport.modelName} 的证据画面`} />
        ) : (
          <div className="passport-card-cover-empty">
            <Camera size={28} />
            <span>等待拍摄</span>
          </div>
        )}
        <div className="passport-card-topline">
          <span className="mini-pill mini-pill-dark">{isDraft ? '草稿' : '已发布'}</span>
          {selfAssessed && <span className="mini-pill">自评</span>}
          {passport.isDemo && <span className="mini-pill">示例</span>}
        </div>
        {challenge && (
          <span className="passport-card-challenge">
            <Circle size={7} fill="currentColor" />
            {challenge}
          </span>
        )}
      </div>
      <div className="passport-card-body">
        <div className="passport-card-main">
          <div>
            <p className="eyebrow">
              {passport.color ?? '—'} · {passport.storage}
            </p>
            <h3>{passport.modelName}</h3>
            <p className="passport-card-by">卖家 {passport.sellerName}</p>
          </div>
          <ScoreRing
            size="sm"
            grade={passport.conditionGrade}
            score={passport.conditionScore}
            label={passport.conditionGrade ? passport.overallGradeLabel ?? '' : '未评级'}
          />
        </div>
        <div className="passport-card-stats">
          <span>
            覆盖 <b>{passport.coverCount}/{passport.totalSteps}</b>
          </span>
          <span>
            瑕疵 <b>{passport.majorFindings + passport.minorFindings}</b>
          </span>
          <span>
            {passport.publishedAt ? formatDate(passport.publishedAt) : formatDate(passport.createdAt)}
          </span>
        </div>
        <div className="passport-card-foot">
          {price ? (
            <span className="passport-card-price">
              <b>{formatCNY(price.low)}</b> – <b>{formatCNY(price.high)}</b>
            </span>
          ) : (
            <span className="passport-card-price muted">等待生成报告</span>
          )}
          <span className="passport-card-arrow">
            {isDraft ? (draftReady ? '查看报告' : '继续验货') : '查看护照'}
            <ArrowUpRight size={15} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function PassportHeroCard({
  passport,
  href,
  className = '',
}: {
  passport: PassportSummary;
  href: string;
  className?: string;
}) {
  const price = passport.price;
  return (
    <Link to={href} className={`hero-passport ${className}`} aria-label={`查看 ${passport.modelName} 示例护照`}>
      <div className="hero-passport-head">
        <span className="hero-passport-id">YH · {passport.slug?.toUpperCase() ?? 'PREVIEW'}</span>
        <span className="hero-passport-badge">{passport.isDemo ? '示例护照' : '已发布'}</span>
      </div>
      <div className="hero-passport-body">
        <div>
          <p className="eyebrow">{passport.color ?? '—'} · {passport.storage}</p>
          <h3>{passport.modelName}</h3>
          <p className="hero-passport-seller">卖家 {passport.sellerName}</p>
        </div>
        <ScoreRing
          size="md"
          grade={passport.conditionGrade}
          score={passport.conditionScore}
          label={passport.conditionGrade ? passport.overallGradeLabel ?? '' : '未评级'}
        />
      </div>
      <div className="hero-passport-rule" />
      <div className="hero-passport-price">
        <div>
          <span>合理成交区间</span>
          <strong>
            {price ? `${formatCNY(price.low)} – ${formatCNY(price.high)}` : '待生成'}
          </strong>
        </div>
        <span className="hero-passport-stamp">有证据</span>
      </div>
      <div className="hero-passport-foot">
        <span>覆盖 {passport.coverCount}/{passport.totalSteps} 个角度</span>
        <span>{passport.majorFindings + passport.minorFindings} 处瑕疵</span>
        <span>可挑战</span>
      </div>
    </Link>
  );
}
