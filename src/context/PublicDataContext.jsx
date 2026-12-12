import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getPublicData } from '../lib/api';

const PublicDataContext = createContext(null);

// Salinan terakhir disimpan di browser supaya kunjungan berikutnya langsung tampil
// (data segar tetap diambil di belakang). Harga final selalu dihitung ulang server.
const KUNCI_CACHE = 'lave_publik_v1';

function bacaCache() {
  try {
    const c = JSON.parse(localStorage.getItem(KUNCI_CACHE));
    return c?.data?.settings && Array.isArray(c.data.services) ? c.data : null;
  } catch {
    return null;
  }
}

function simpanCache(data) {
  try {
    localStorage.setItem(KUNCI_CACHE, JSON.stringify({ t: Date.now(), data }));
  } catch {
    /* mode privat / penyimpanan penuh: abaikan */
  }
}

// Pengaturan, layanan, dan ongkir dimuat sekali untuk semua halaman publik
export function PublicDataProvider({ children }) {
  const [state, setState] = useState(() => {
    const data = bacaCache();
    return { loading: !data, error: null, data };
  });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: !s.data, error: null }));
    try {
      const data = await getPublicData();
      setState({ loading: false, error: null, data });
      simpanCache(data);
    } catch (e) {
      // Masih ada salinan lama: tetap tampilkan, jangan ganti dengan pesan error
      setState((s) => (s.data ? { ...s, loading: false } : { loading: false, error: e.message, data: null }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return <PublicDataContext.Provider value={{ ...state, reload: load }}>{children}</PublicDataContext.Provider>;
}

export function usePublicData() {
  return useContext(PublicDataContext);
}
