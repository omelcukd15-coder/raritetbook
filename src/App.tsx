import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { UserSession } from './types/library';
import { getCurrentUser, pullCloudProgress } from './services/storageAndSync';
import { Header } from './components/Header/Header';
import { Footer } from './components/Footer/Footer';
import { AuthModal } from './components/AuthModal/AuthModal';
import { HomePage } from './pages/Home/HomePage';
import { CatalogPage } from './pages/Catalog/CatalogPage';
import { BookPage } from './pages/Book/BookPage';
import { ReaderPage } from './pages/Reader/ReaderPage';
import { SchoolPage } from './pages/School/SchoolPage';
import { AuthorPage } from './pages/Author/AuthorPage';
import { AboutPage } from './pages/About/AboutPage';

// В основной бандл включены все читательские экраны (+12 КБ gzip), чтобы в авиарежиме переходы Назад/Каталог/Читалка никогда не падали с ChunkLoadError!
const AdminImportPage = lazy(() =>
  import('./pages/Admin/AdminImportPage').then((m) => ({ default: m.AdminImportPage }))
);

const AppLayout: React.FC<{
  user: UserSession | null;
  onOpenAuth: () => void;
}> = ({ user, onOpenAuth }) => {
  const location = useLocation();
  const isReaderRoute = location.pathname.startsWith('/read/');

  return (
    <>
      {!isReaderRoute && <Header user={user} onOpenAuth={onOpenAuth} />}
      <Suspense
        fallback={
          <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Загрузка раздела библиотеки…
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<HomePage user={user} />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/school" element={<SchoolPage />} />
          <Route path="/book/:slug" element={<BookPage />} />
          <Route path="/read/:slug" element={<ReaderPage />} />
          <Route path="/author" element={<AuthorPage />} />
          <Route path="/about" element={<AboutPage section="about" />} />
          <Route path="/privacy" element={<AboutPage section="privacy" />} />
          <Route path="/terms" element={<AboutPage section="terms" />} />
          <Route path="/admin" element={<AdminImportPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!isReaderRoute && <Footer />}
    </>
  );
};

export const App: React.FC = () => {
  const [user, setUser] = useState<UserSession | null>(getCurrentUser);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => setUser(getCurrentUser());
    window.addEventListener('raritetbook:auth-changed', syncAuth);
    void pullCloudProgress(true);
    return () => window.removeEventListener('raritetbook:auth-changed', syncAuth);
  }, []);

  return (
    <BrowserRouter>
      <AppLayout user={user} onOpenAuth={() => setAuthOpen(true)} />
      <AuthModal open={authOpen} user={user} onClose={() => setAuthOpen(false)} />
    </BrowserRouter>
  );
};
