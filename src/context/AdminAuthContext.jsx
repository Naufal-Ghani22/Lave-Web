import React, { createContext, useContext, useEffect, useState } from 'react';
import { checkIsAdmin, getSession, onAuthChange } from '../lib/api';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, session: null, isAdmin: false });

  useEffect(() => {
    let aktif = true;
    async function periksa(session) {
      if (!session) {
        if (aktif) setState({ loading: false, session: null, isAdmin: false });
        return;
      }
      try {
        const isAdmin = await checkIsAdmin();
        if (aktif) setState({ loading: false, session, isAdmin: Boolean(isAdmin) });
      } catch {
        if (aktif) setState({ loading: false, session, isAdmin: false });
      }
    }
    getSession().then(periksa);
    const off = onAuthChange((session) => {
      // Hindari memanggil Supabase di dalam callback auth secara sinkron
      setTimeout(() => periksa(session), 0);
    });
    return () => {
      aktif = false;
      off();
    };
  }, []);

  return <AdminAuthContext.Provider value={state}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
