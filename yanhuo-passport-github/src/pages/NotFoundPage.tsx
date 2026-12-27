import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <div className="not-found-mark">404</div>
      <p className="eyebrow">PASSPORT NOT FOUND</p>
      <h1>这一页，还没有被拍下来。</h1>
      <p>链接可能已经失效，或者你打开的是一份尚未发布的护照。</p>
      <div className="not-found-actions">
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={16} />
          回到首页
        </Link>
        <Link to="/new" className="btn btn-secondary">
          开始验货
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
