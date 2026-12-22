import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useSearchParams,
} from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AuthModal } from './components/auth/AuthModal';
import { FloatingDock } from './components/layout/FloatingDock';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CollectionDetailPage } from './pages/CollectionDetailPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { LandingPage } from './pages/LandingPage';
import { LiveBorrowedPage } from './pages/LiveBorrowedPage';

function HomeRoute() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const previewLanding = params.get('preview') === 'landing';

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] text-sm text-[#595852]">
        Memuat PustakaShelf...
      </div>
    );
  }

  if (user && !previewLanding) {
    return <Navigate to="/koleksi" replace />;
  }

  return <LandingPage />;
}

function AppShell() {
  return (
    <>
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/koleksi" element={<CollectionsPage />} />
        <Route path="/koleksi/:slug" element={<CollectionDetailPage />} />
        <Route path="/dipinjam" element={<LiveBorrowedPage />} />
        <Route path="/akun" element={<AccountPage />} />
        <Route path="/pinjaman-saya" element={<Navigate to="/akun" replace />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <FloatingDock />
      <AuthModal />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AppShell />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
export default App;
