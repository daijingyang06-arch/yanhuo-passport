import type { ReactNode } from 'react';

export function MobileActionBar({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mobile-action-bar" role="region" aria-label="快捷操作">
      <div className="mobile-action-bar-info">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="mobile-action-bar-action">{children}</div>
    </div>
  );
}
