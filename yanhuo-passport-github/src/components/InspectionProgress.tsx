import { Check } from 'lucide-react';
import { cn } from '../lib';

const STEPS = ['选机型', '引导拍摄', '功能确认', '发布护照'];

export function InspectionProgress({ active }: { active: number }) {
  return (
    <ol className="inspect-progress" aria-label="验货流程">
      {STEPS.map((step, index) => (
        <li
          key={step}
          className={cn(
            'inspect-progress-item',
            index < active && 'is-done',
            index === active && 'is-active',
          )}
          aria-current={index === active ? 'step' : undefined}
        >
          <span className="inspect-progress-index">
            {index < active ? <Check size={13} strokeWidth={3} /> : index + 1}
          </span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}
