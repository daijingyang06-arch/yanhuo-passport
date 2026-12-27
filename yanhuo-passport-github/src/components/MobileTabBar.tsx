import { Link, useLocation } from 'react-router-dom';
import { Camera, FileText, FolderOpen, Home } from 'lucide-react';
import { cn } from '../lib';

const TABS = [
  { key: 'home', to: '/', label: '首页', icon: Home },
  { key: 'new', to: '/new', label: '验货', icon: Camera, primary: true },
  { key: 'demo', to: '/p/demo-iphone13', label: '示例', icon: FileText },
  { key: 'passports', to: '/passports', label: '护照', icon: FolderOpen },
];

export function MobileTabBar() {
  const { pathname } = useLocation();
  return (
    <nav className="mobile-tabbar" aria-label="底部导航">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active =
          tab.key === 'home'
            ? pathname === '/'
            : tab.key === 'passports'
              ? pathname.startsWith('/passports')
              : tab.key === 'demo'
                ? pathname.startsWith('/p/')
                : pathname.startsWith('/new');
        return (
          <Link
            key={tab.key}
            to={tab.to}
            className={cn(
              'mobile-tabbar-item',
              active && 'is-active',
              tab.primary && 'is-primary',
            )}
            aria-current={active ? 'page' : undefined}
          >
            <span className="mobile-tabbar-icon">
              <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
            </span>
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
