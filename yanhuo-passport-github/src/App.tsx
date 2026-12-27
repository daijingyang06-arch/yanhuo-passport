import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { PageShell } from './components/Layout';
import { HandoffPage } from './pages/HandoffPage';
import { CapturePage } from './pages/CapturePage';
import { ChallengePage } from './pages/ChallengePage';
import { ChecklistPage } from './pages/ChecklistPage';
import { EvidencePage } from './pages/EvidencePage';
import { HomePage } from './pages/HomePage';
import { NewInspectionPage } from './pages/NewInspectionPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PassportPage } from './pages/PassportPage';
import { PassportsPage } from './pages/PassportsPage';
import { ReportPage } from './pages/ReportPage';
import { UnboxPage } from './pages/UnboxPage';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const timer = window.setTimeout(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  return null;
}

function AppLayout() {
  return (
    <PageShell>
      <Outlet />
    </PageShell>
  );
}

function InspectRedirect() {
  const { id } = useParams();
  return <Navigate to={`/inspect/${id}/capture`} replace />;
}

export function App() {
  return (
    <>
      <ScrollManager />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/new" element={<NewInspectionPage />} />
          <Route path="/passports" element={<PassportsPage />} />
          <Route path="/inspect/:id" element={<InspectRedirect />} />
          <Route path="/inspect/:id/handoff" element={<HandoffPage />} />
          <Route path="/inspect/:id/capture" element={<CapturePage />} />
          <Route path="/inspect/:id/checklist" element={<ChecklistPage />} />
          <Route path="/inspect/:id/report" element={<ReportPage />} />
          <Route path="/p/:slug" element={<PassportPage />} />
          <Route path="/challenge/:id" element={<ChallengePage />} />
          <Route path="/unbox/:slug" element={<UnboxPage />} />
          <Route path="/evidence/:slug" element={<EvidencePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
