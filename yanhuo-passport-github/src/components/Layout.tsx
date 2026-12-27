import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Brand } from './Brand';
import { MobileTabBar } from './MobileTabBar';
import { cn } from '../lib';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand />
        <nav className="site-nav" aria-label="主导航">
          <a href="/#why">为什么</a>
          <a href="/#how">怎么验</a>
          <Link to="/p/demo-iphone13">示例护照</Link>
          <Link to="/passports">我的护照</Link>
        </nav>
        <div className="site-header-actions">
          <Link to="/new" className="btn btn-primary btn-sm">
            开始验货
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand">
          <Brand />
          <p>
            把二手交易里的“我说你信”，变成一份可以检查、可以挑战、可以带走的证据。
          </p>
        </div>
        <div className="footer-links">
          <a href="/#why">为什么做</a>
          <a href="/#how">怎么工作</a>
          <Link to="/p/demo-iphone13">示例护照</Link>
          <Link to="/passports">我的护照</Link>
          <Link to="/new">开始验货</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 验货护照 · 为二手手机交易准备的可验证凭证</span>
        <span>检验描述基于可见证据，不构成权威鉴定或保真承诺。</span>
      </div>
    </footer>
  );
}

export function PageShell({
  children,
  className,
  footer = true,
}: {
  children: ReactNode;
  className?: string;
  footer?: boolean;
}) {
  const { pathname } = useLocation();
  const focused =
    pathname === '/new' ||
    pathname.startsWith('/inspect/') ||
    pathname.startsWith('/p/') ||
    pathname.startsWith('/challenge/') ||
    pathname.startsWith('/unbox/') ||
    pathname.startsWith('/evidence/');
  const showTabs = pathname === '/' || pathname.startsWith('/passports');

  return (
    <div className={cn('site', focused && 'site--focused')}>
      <SiteHeader />
      <main className={cn('page-main', className)}>{children}</main>
      {showTabs && <MobileTabBar />}
      {footer && <SiteFooter />}
    </div>
  );
}
