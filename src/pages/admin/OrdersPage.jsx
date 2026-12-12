import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageLoader, ErrorBox } from '../../components/common/Controls';
import { StatusBadge, infoJadwal } from '../../components/admin/OrderBits';
import { AdminTitle } from './AdminLayout';
import { listOrders } from '../../lib/api';
import { ringkasItem } from '../../lib/status';
import { rupiah, tanggalJamLengkap } from '../../lib/format';
import { cn } from '../../lib/utils';

const TAB = [
  { id: 'aktif', label: 'Aktif' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'dibatalkan', label: 'Dibatalkan' },
  { id: 'semua', label: 'Semua' }
];

export function OrdersPage() {
  const [tab, setTab] = useState('aktif');
  const [cari, setCari] = useState('');
  const [kueri, setKueri] = useState('');
  const [state, setState] = useState({ loading: true, error: null, list: [] });

  useEffect(() => {
    const t = setTimeout(() => setKueri(cari), 300);
    return () => clearTimeout(t);
  }, [cari]);

  useEffect(() => {
    let aktif = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    listOrders({ status: tab, cari: kueri })
      .then((list) => aktif && setState({ loading: false, error: null, list }))
      .catch((e) => aktif && setState({ loading: false, error: e.message, list: [] }));
    return () => {
      aktif = false;
    };
  }, [tab, kueri]);

  return (
    <div>
      <AdminTitle>Pesanan</AdminTitle>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-4">
        <div className="flex gap-1 rounded-full bg-white border border-brand-200 p-1 w-fit">
          {TAB.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'px-3.5 h-8 rounded-full text-sm font-medium transition',
                tab === t.id ? 'bg-brand-900 text-white' : 'text-slate-wet hover:text-brand-900'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="relative sm:w-72">
          <span className="sr-only">Cari pesanan</span>
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-wet" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari kode, nama, atau nomor WA"
            className="w-full h-10 rounded-full border border-brand-200 bg-white pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600"
          />
        </label>
      </div>

      {state.loading && <PageLoader />}
      {state.error && <ErrorBox message={state.error} />}
      {!state.loading && !state.error && state.list.length === 0 && (
        <p className="rounded-card bg-white border border-brand-200 p-8 text-center text-sm text-slate-wet">
          {kueri ? 'Tidak ada pesanan yang cocok.' : 'Belum ada pesanan di sini.'}
        </p>
      )}

      {!state.loading && state.list.length > 0 && (
        <ul className="rounded-card bg-white border border-brand-200 divide-y divide-brand-200/70 overflow-hidden">
          {state.list.map((o) => (
            <li key={o.id}>
              <Link to={`/admin/pesanan/${o.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-brand-light">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-brand-900 truncate">
                    {o.nama} <span className="font-mono text-xs text-slate-wet font-normal">{o.kode}</span>
                  </p>
                  <p className="text-xs text-slate-wet truncate">
                    {ringkasItem(o.items)} · {o.metode === 'jemput_antar' ? 'Antar-jemput' : 'Datang sendiri'}
                  </p>
                  <p className="text-xs text-brand-900 mt-0.5">{infoJadwal(o) || `Dibuat ${tanggalJamLengkap(o.created_at)}`}</p>
                </div>
                <div className="text-right shrink-0">
                  <StatusBadge status={o.status} />
                  <p className="text-sm font-semibold text-brand-900 mt-1 tabular-nums">{rupiah(o.total)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
