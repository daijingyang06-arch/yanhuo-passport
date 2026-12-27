import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CatalogResponse } from '../shared/types';
import { getCatalog } from './api';
import { ErrorState, LoadingState } from './components/States';

const CatalogContext = createContext<CatalogResponse | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError('');
    getCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : '品类数据加载失败');
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  if (error) {
    return (
      <div className="boot-state">
        <ErrorState
          title="无法连接到验货服务"
          message={error}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      </div>
    );
  }
  if (!catalog) {
    return (
      <div className="boot-state">
        <LoadingState label="正在准备验货清单…" />
      </div>
    );
  }
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogResponse {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error('useCatalog must be used inside CatalogProvider');
  return catalog;
}
