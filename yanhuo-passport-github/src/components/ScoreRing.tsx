import type { CSSProperties } from 'react';
import type { ConditionGrade } from '../../shared/types';
import { cn, gradeClass } from '../lib';

export function ScoreRing({
  grade,
  score,
  label,
  size = 'lg',
}: {
  grade: ConditionGrade | null;
  score: number | null;
  label: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const style = { '--score': `${Math.max(0, Math.min(100, score ?? 0)) * 3.6}deg` } as CSSProperties;
  return (
    <div className={cn('score-ring', `score-ring-${size}`, gradeClass(grade))} style={style}>
      <div className="score-ring-inner">
        <span className="score-ring-grade">{grade ?? '—'}</span>
        <span className="score-ring-label">{label}</span>
        {score !== null && <span className="score-ring-number">{score} 分</span>}
      </div>
    </div>
  );
}
