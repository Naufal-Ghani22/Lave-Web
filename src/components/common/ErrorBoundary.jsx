import React from 'react';

const KUNCI_MUAT_ULANG = 'lave_muat_ulang';

// File JS lama hilang setelah versi baru dirilis (pengunjung masih memegang halaman lama)
export function errorUnduhKode(error) {
  const m = String(error?.message || error || '');
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Unable to preload|ChunkLoadError/i.test(m);
}

// Muat ulang sekali saja dalam 15 detik, supaya tidak berputar terus kalau memang offline
export function muatUlangSekali() {
  try {
    const terakhir = Number(sessionStorage.getItem(KUNCI_MUAT_ULANG) || 0);
    if (Date.now() - terakhir < 15000) return false;
    sessionStorage.setItem(KUNCI_MUAT_ULANG, String(Date.now()));
  } catch {
    /* sessionStorage tidak tersedia: tetap coba sekali */
  }
  window.location.reload();
  return true;
}

// Kalau ada error saat menampilkan halaman, tampilkan pesan + tombol muat ulang, bukan layar putih.
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (errorUnduhKode(error) && muatUlangSekali()) return;
    console.error(error);
  }

  componentDidUpdate(prev) {
    // Pindah halaman: coba tampilkan lagi
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const koneksi = errorUnduhKode(this.state.error);
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-sm text-center">
          <h1 className="font-display font-extrabold text-xl text-brand-900">
            {koneksi ? 'Halaman gagal dimuat' : 'Ada yang tidak beres'}
          </h1>
          <p className="mt-2 text-sm text-slate-wet">
            {koneksi
              ? 'Periksa koneksi internet, lalu muat ulang halaman.'
              : 'Maaf, halaman ini error. Coba muat ulang. Kalau masih error, chat kami di WhatsApp.'}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 rounded-full bg-brand-600 text-white font-semibold hover:bg-brand-900"
            >
              Muat ulang
            </button>
            <a href="/" className="h-11 inline-flex items-center justify-center text-sm font-semibold text-brand-600 hover:underline">
              Ke beranda
            </a>
          </div>
        </div>
      </div>
    );
  }
}
