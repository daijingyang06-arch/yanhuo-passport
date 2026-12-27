import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera } from 'lucide-react';
import type { PassportSummary } from '../../shared/types';
import { listPassports } from '../api';
import { PassportCard } from '../components/PassportCard';
import { EmptyState, ErrorState, LoadingState } from '../components/States';

export function PassportsPage() {
  const [items, setItems] = useState<PassportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listPassports()
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setLoading(false);
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : '护照加载失败');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="passports-page">
      <div className="passports-heading">
        <div>
          <p className="eyebrow">MY PASSPORTS</p>
          <h1>我的护照</h1>
          <p>草稿、已发布和示例护照都在这里。继续一段没拍完的验货，或回看已经生成的证据。</p>
        </div>
        <Link to="/new" className="btn btn-primary">
          <Camera size={17} />
          开始一次验货
          <ArrowRight size={16} />
        </Link>
      </div>

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <LoadingState label="正在整理护照…" />
      ) : items.length === 0 ? (
        <EmptyState title="还没有护照" message="从一台手机开始，生成第一份可验证的验货记录。">
          <Link to="/new" className="btn btn-primary btn-sm">
            开始验货
          </Link>
        </EmptyState>
      ) : (
        <div className="passport-grid passports-grid">
          {items.map((passport) => (
            <PassportCard key={passport.id} passport={passport} />
          ))}
        </div>
      )}
    </div>
  );
}
