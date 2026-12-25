import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ConfigProvider } from './context/ConfigContext';
import { Sidebar } from './components/layout/Sidebar';
import { HealthAlertBanner } from './components/layout/HealthAlertBanner';
import { ConnectionModal } from './components/layout/ConnectionModal';
import { Footer } from './components/layout/Footer';
import { ToastContainer } from './components/ui/Toast';
import { MaintenancePage } from './components/layout/MaintenancePage';
import { IS_SITE_HIDDEN } from './config/siteConfig';
import { Loader2 } from 'lucide-react';

const DetectPage = lazy(() => import('./pages/DetectPage').then((m) => ({ default: m.DetectPage })));
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const PestsPage = lazy(() => import('./pages/PestsPage').then((m) => ({ default: m.PestsPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

function PageLoader() {
  return (
    <div className="py-24 flex flex-col items-center justify-center text-slate-500">
      <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mb-2" />
      <p className="text-sm font-medium">Đang tải trang...</p>
    </div>
  );
}

function AppContent() {
  const location = useLocation();

  // Track visited routes to lazy-mount and preserve state without clearing when switching tabs
  const [visited, setVisited] = useState<Set<string>>(() => new Set([location.pathname]));

  useEffect(() => {
    setVisited((prev) => new Set([...prev, location.pathname]));
  }, [location.pathname]);

  const isDetect = location.pathname === '/';
  const isPests = location.pathname === '/pests';
  const isHistory = location.pathname === '/history';
  const isStats = location.pathname === '/stats';
  const isKnownRoute = isDetect || isPests || isHistory || isStats;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      {/* Vertical Navigation Sidebar on the Left */}
      <Sidebar />

      {/* Main Content Workspace on the Right */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <HealthAlertBanner />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {/* Keep-Alive Route Panels: Preserves uploaded files, detections, canvas, and searches */}
          {visited.has('/') && (
            <div className={isDetect ? 'block' : 'hidden'}>
              <Suspense fallback={<PageLoader />}>
                <DetectPage />
              </Suspense>
            </div>
          )}

          {visited.has('/pests') && (
            <div className={isPests ? 'block' : 'hidden'}>
              <Suspense fallback={<PageLoader />}>
                <PestsPage />
              </Suspense>
            </div>
          )}

          {visited.has('/history') && (
            <div className={isHistory ? 'block' : 'hidden'}>
              <Suspense fallback={<PageLoader />}>
                <HistoryPage />
              </Suspense>
            </div>
          )}

          {visited.has('/stats') && (
            <div className={isStats ? 'block' : 'hidden'}>
              <Suspense fallback={<PageLoader />}>
                <StatsPage />
              </Suspense>
            </div>
          )}

          {!isKnownRoute && (
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          )}
        </main>

        <Footer />
      </div>

      {/* Persistent Dialogs and Alerts */}
      <ConnectionModal />
      <ToastContainer />
    </div>
  );
}

export function App() {
  if (IS_SITE_HIDDEN) {
    return <MaintenancePage />;
  }

  return (
    <ConfigProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
