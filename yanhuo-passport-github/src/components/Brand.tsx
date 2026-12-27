import { Link } from 'react-router-dom';
import { cn } from '../lib';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className={cn('brand', compact && 'brand-compact')} aria-label="验货护照首页">
      <span className="brand-mark" aria-hidden="true">
        <span>验</span>
      </span>
      <span className="brand-words">
        <strong>验货护照</strong>
        {!compact && <small>YANHUO PASSPORT</small>}
      </span>
    </Link>
  );
}
