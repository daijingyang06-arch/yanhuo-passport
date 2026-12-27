import type { ReactNode } from 'react';
import { AlertTriangle, LoaderCircle, RefreshCw } from 'lucide-react';

export function LoadingState({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className="state-block" role="status">
      <LoaderCircle className="spin" size={26} />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({
  title = '出了点问题',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="state-block state-error" role="alert">
      <AlertTriangle size={26} />
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={15} />
          再试一次
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="state-block state-empty">
      <div className="empty-mark">∅</div>
      <h3>{title}</h3>
      <p>{message}</p>
      {children}
    </div>
  );
}
