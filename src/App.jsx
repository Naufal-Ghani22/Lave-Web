import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Link, useLocation } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { PublicDataProvider } from './context/PublicDataContext';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { PageLoader } from './components/common/Controls';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { HomePage } from './pages/public/HomePage';
import { isConfigured } from './lib/supabase';
import { useJudul } from './lib/head';

const OrderPage = lazy(() => import('./pages/public/OrderPage').then((m) => ({ default: m.OrderPage })));
const TrackPage = lazy(() => import('./pages/public/TrackPage').then((m) => ({ default: m.TrackPage })));
const LoginPage = lazy(() => import('./pages/admin/LoginPage').then((m) => ({ default: m.LoginPage })));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const TodayPage = lazy(() => import('./pages/admin/TodayPage').then((m) => ({ default: m.TodayPage })));
const OrdersPage = lazy(() => import('./pages/admin/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const OrderDetailPage = lazy(() => import('./pages/admin/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })));
const SchedulePage = lazy(() => import('./pages/admin/SchedulePage').then((m) => ({ default: m.SchedulePage })));
const ServicesPage = lazy(() => import('./pages/admin/ServicesPage').then((m) => ({ default: m.ServicesPage })));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Error di satu halaman tidak membuat seluruh situs putih; pindah halaman = coba lagi
function PenangkapError({ children }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

function PublicShell() {
  return (
    <PublicDataProvider>
      <PublicLayout />
    </PublicDataProvider>
  );
}

function AdminShell() {
  useJudul('Admin', { noindex: true });
  return (
    <AdminAuthProvider>
      <Outlet />
    </AdminAuthProvider>
  );
}

function NotFound() {
  useJudul('Halaman tidak ditemukan', { noindex: true });
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      <h1 className="font-display font-extrabold text-2xl text-brand-900">Halaman tidak ditemukan</h1>
      <Link to="/" className="mt-4 inline-block text-brand-600 font-semibold hover:underline">
        Kembali ke beranda
      </Link>
    </div>
  );
}

function BelumTerhubung() {
  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      <h1 className="font-display font-extrabold text-xl text-brand-900">Database belum terhubung</h1>
      <p className="mt-2 text-sm text-slate-wet">
        Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> di file <code>.env</code>, lalu jalankan ulang.
      </p>
    </div>
  );
}

export default function App() {
  if (!isConfigured) return <BelumTerhubung />;
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <ScrollToTop />
        <PenangkapError>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route element={<PublicShell />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/pesan" element={<OrderPage />} />
                <Route path="/cek" element={<TrackPage />} />
                <Route path="/cek/:kode" element={<TrackPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
              <Route path="/admin" element={<AdminShell />}>
                <Route path="masuk" element={<LoginPage />} />
                <Route element={<AdminLayout />}>
                  <Route index element={<TodayPage />} />
                  <Route path="pesanan" element={<OrdersPage />} />
                  <Route path="pesanan/:id" element={<OrderDetailPage />} />
                  <Route path="jadwal" element={<SchedulePage />} />
                  <Route path="layanan" element={<ServicesPage />} />
                  <Route path="pengaturan" element={<SettingsPage />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </PenangkapError>
      </ToastProvider>
    </BrowserRouter>
  );
}
