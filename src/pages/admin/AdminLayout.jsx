import React from 'react';
import { Navigate, NavLink, Outlet } from 'react-router-dom';
import { CalendarClock, ClipboardList, House, Settings, Tag, LogOut } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { signOut } from '../../lib/api';
import { PageLoader } from '../../components/common/Controls';
import { cn } from '../../lib/utils';

const MENU = [
  { to: '/admin', label: 'Hari Ini', icon: House, end: true },
  { to: '/admin/pesanan', label: 'Pesanan', icon: ClipboardList },
  { to: '/admin/jadwal', label: 'Jadwal', icon: CalendarClock },
  { to: '/admin/layanan', label: 'Layanan', icon: Tag },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings }
];

export function AdminLayout() {
  const { loading, session, isAdmin } = useAdminAuth();
  if (loading) return <PageLoader />;
  if (!session || !isAdmin) return <Navigate to="/admin/masuk" replace />;

  return (
    <div className="min-h-dvh bg-brand-light">
      <header className="sticky top-0 z-30 bg-brand-900 text-white">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img src="/logo.png" alt="" className="h-8 w-auto invert" />
            <span className="font-bold text-sm">Admin</span>
          </div>
          <nav className="hidden md:flex items-center gap-1 text-sm">
            {MENU.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.end}
                className={({ isActive }) =>
                  cn('px-3 py-2 rounded-md inline-flex items-center gap-1.5', isActive ? 'bg-white/15 font-semibold' : 'text-white/75 hover:text-white')
                }
              >
                <m.icon className="w-4 h-4" /> {m.label}
              </NavLink>
            ))}
          </nav>
          <button type="button" onClick={signOut} className="text-white/75 hover:text-white text-sm inline-flex items-center gap-1.5">
            <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 pb-28 md:pb-10">
        <Outlet />
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-brand-200 grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {MENU.map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            end={m.end}
            className={({ isActive }) =>
              cn('flex flex-col items-center gap-0.5 py-2 text-[11px]', isActive ? 'text-brand-600 font-semibold' : 'text-slate-wet')
            }
          >
            <m.icon className="w-5 h-5" />
            {m.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function AdminTitle({ children, sub, aksi }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-brand-900">{children}</h1>
        {sub && <p className="text-sm text-slate-wet mt-0.5">{sub}</p>}
      </div>
      {aksi}
    </div>
  );
}
