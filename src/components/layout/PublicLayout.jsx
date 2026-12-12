import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { waLink, nomorTampil } from '../../lib/format';
import { cn } from '../../lib/utils';

export function Logo({ className = 'h-9' }) {
  return <img src="/logo.png" alt="Lave Streat" className={`${className} w-auto`} width="36" height="36" />;
}

export function PublicLayout() {
  const { pathname } = useLocation();
  const { data } = usePublicData() || {};
  const s = data?.settings;
  const diFormPesan = pathname.startsWith('/pesan');
  const diBeranda = pathname === '/';
  // Di beranda, header transparan di atas hero gelap dan baru jadi putih setelah digulir
  const [digulir, setDigulir] = useState(false);
  useEffect(() => {
    if (!diBeranda) return undefined;
    const cek = () => setDigulir(window.scrollY > 40);
    cek();
    window.addEventListener('scroll', cek, { passive: true });
    return () => window.removeEventListener('scroll', cek);
  }, [diBeranda]);
  const gelap = diBeranda && !digulir;

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Di form pesan, yang menempel di atas adalah progress bar, bukan header */}
      <header
        className={cn(
          'z-40 border-b transition-colors duration-300',
          diFormPesan ? 'relative' : diBeranda ? 'fixed inset-x-0 top-0' : 'sticky top-0',
          gelap ? 'border-transparent bg-transparent' : 'border-brand-200/60 bg-white/90 backdrop-blur'
        )}
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/" className="flex min-h-10 min-w-10 items-center gap-2 shrink-0" aria-label="Beranda Lave Streat">
            <Logo className={cn('h-9 transition', gelap && 'invert')} />
            <span className={cn('font-display font-extrabold tracking-tight hidden sm:inline', gelap ? 'text-white' : 'text-brand-900')}>
              Lave Streat
            </span>
          </Link>
          {!diFormPesan && (
            <nav className="flex items-center gap-1 sm:gap-2 text-sm">
              <a href="/#harga" className={cn('hidden sm:inline px-3 py-2 rounded-md transition-colors', gelap ? 'text-white/85 hover:bg-white/10' : 'text-brand-900 hover:bg-brand-100')}>Harga</a>
              <a href="/#hasil" className={cn('hidden sm:inline px-3 py-2 rounded-md transition-colors', gelap ? 'text-white/85 hover:bg-white/10' : 'text-brand-900 hover:bg-brand-100')}>Hasil</a>
              <a href="/#lokasi" className={cn('hidden sm:inline px-3 py-2 rounded-md transition-colors', gelap ? 'text-white/85 hover:bg-white/10' : 'text-brand-900 hover:bg-brand-100')}>Lokasi</a>
              <Link to="/cek" className={cn('inline-flex h-10 items-center px-3 rounded-md font-medium transition-colors', gelap ? 'text-white hover:bg-white/10' : 'text-brand-900 hover:bg-brand-100')}>
                Cek pesanan
              </Link>
              <Link
                to="/pesan"
                className={cn(
                  'h-10 px-4 rounded-full font-semibold inline-flex items-center transition-colors',
                  gelap ? 'bg-white text-brand-900 hover:bg-brand-100' : 'bg-brand-600 text-white hover:bg-brand-900'
                )}
              >
                Pesan
              </Link>
            </nav>
          )}
          {diFormPesan && s?.whatsapp && (
            <a
              href={waLink(s.whatsapp, 'Halo Lave Streat, saya mau tanya soal cuci sepatu.')}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-brand-600 inline-flex items-center gap-1.5 hover:underline"
            >
              <MessageCircle className="w-4 h-4" /> Tanya dulu
            </a>
          )}
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {!diFormPesan && (
        <footer className="bg-brand-900 text-snow-foam/80 text-sm">
          <div className="max-w-5xl mx-auto px-4 py-8 flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="" className="h-9 w-auto invert" />
              <div>
                <p className="font-semibold text-white">Lave Streat · Shoe Treatment</p>
                <p className="text-xs">Sidoarjo – Surabaya dan sekitarnya</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5">
              {s?.whatsapp && (
                <a href={waLink(s.whatsapp)} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center hover:text-white">
                  WA {nomorTampil(s.whatsapp)}
                </a>
              )}
              {s?.instagram && (
                <a href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center hover:text-white">
                  @{s.instagram}
                </a>
              )}
              <Link to="/admin" className="inline-flex min-h-10 items-center hover:text-white">Admin</Link>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
