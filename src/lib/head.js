import { useEffect } from 'react';

export const JUDUL_SITUS = 'Lave Streat · Cuci Sepatu Sidoarjo Surabaya';

// Judul tab per halaman. noindex dipakai untuk halaman pribadi (cek pesanan, admin).
export function useJudul(judul, { noindex = false } = {}) {
  useEffect(() => {
    document.title = judul ? `${judul} · Lave Streat` : JUDUL_SITUS;
  }, [judul]);

  useEffect(() => {
    if (!noindex) return undefined;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [noindex]);
}
