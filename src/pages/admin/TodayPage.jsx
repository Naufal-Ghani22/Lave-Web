import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { PageLoader, ErrorBox } from '../../components/common/Controls';
import { OrderCard, infoJadwal, useOrderActions } from '../../components/admin/OrderBits';
import { AdminTitle } from './AdminLayout';
import { listActiveOrders } from '../../lib/api';
import { rentangJam, tanggalPanjang, todayWIB, waktuSiap, waktuSingkat } from '../../lib/format';
import { cn } from '../../lib/utils';

function kelompokkan(orders) {
  const hariIni = todayWIB();
  const besok = todayWIB(1);
  const sekarang = Date.now();
  const g = {
    jemput: [], datang: [], tertunda: [], harusSiap: [], terlambat: [],
    antar: [], perluAntar: [], diambil: [], besokJemput: 0, besokDatang: 0
  };
  for (const o of orders) {
    const jemput = o.metode === 'jemput_antar';
    if (o.status === 'dijadwalkan') {
      const tgl = jemput ? o.slot_jemput?.tanggal : o.tanggal_datang;
      if (tgl === hariIni) (jemput ? g.jemput : g.datang).push(o);
      else if (tgl && tgl < hariIni) g.tertunda.push(o);
      else if (tgl === besok) jemput ? g.besokJemput++ : g.besokDatang++;
    } else if (o.status === 'dikerjakan') {
      const t = new Date(o.siap_pada).getTime();
      if (t < sekarang) g.terlambat.push(o);
      else if (waktuSiap(o.siap_pada).dateStr === hariIni) g.harusSiap.push(o);
    } else if (o.status === 'siap') {
      if (!jemput) g.diambil.push(o);
      else if (!o.slot_antar) g.perluAntar.push(o);
      else if (o.slot_antar.tanggal <= hariIni) g.antar.push(o);
    }
  }
  const byJemput = (a, b) => (a.slot_jemput?.jam_mulai || '').localeCompare(b.slot_jemput?.jam_mulai || '');
  const byAntar = (a, b) => (a.slot_antar?.jam_mulai || '').localeCompare(b.slot_antar?.jam_mulai || '');
  g.jemput.sort(byJemput);
  g.antar.sort(byAntar);
  return g;
}

export function TodayPage() {
  const [state, setState] = useState({ loading: true, error: null, orders: [] });

  const muat = useCallback(async (diam = false) => {
    if (!diam) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const orders = await listActiveOrders();
      setState({ loading: false, error: null, orders });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: diam ? s.error : e.message }));
    }
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(() => muat(true), 60000);
    return () => clearInterval(t);
  }, [muat]);

  const { tombolMaju, modalAntar, bukaPilihAntar } = useOrderActions(() => muat(true));

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={() => muat()} />;

  const g = kelompokkan(state.orders);
  const kosong =
    !g.jemput.length && !g.datang.length && !g.tertunda.length && !g.harusSiap.length &&
    !g.terlambat.length && !g.antar.length && !g.perluAntar.length && !g.diambil.length;

  return (
    <div>
      <AdminTitle sub={tanggalPanjang(todayWIB())}>Hari Ini</AdminTitle>

      <div className="grid grid-cols-3 gap-2 mb-6">
        <Angka label="Jemput / datang" nilai={g.jemput.length + g.datang.length} />
        <Angka label="Harus siap" nilai={g.harusSiap.length + g.terlambat.length} warn={g.terlambat.length > 0} />
        <Angka label="Antar / diambil" nilai={g.antar.length + g.diambil.length + g.perluAntar.length} />
      </div>

      {kosong && (
        <div className="rounded-card bg-white border border-brand-200 p-8 text-center">
          <p className="font-bold text-brand-900">Tidak ada tugas hari ini.</p>
          <p className="text-sm text-slate-wet mt-1">
            Besok: {g.besokJemput} jemput, {g.besokDatang} datang ke outlet.
          </p>
        </div>
      )}

      <Kelompok judul="Terlambat siap" warna="danger" list={g.terlambat}
        info={(o) => `Target ${waktuSingkat(o.siap_pada).toLowerCase()}`} aksi={(o) => tombolMaju(o)} />
      <Kelompok judul="Belum dijemput / belum datang" warna="danger" list={g.tertunda}
        info={infoJadwal} aksi={(o) => tombolMaju(o, 'secondary')} />
      <Kelompok judul="Jemput hari ini" list={g.jemput}
        info={(o) => `Jemput ${rentangJam(o.slot_jemput.jam_mulai, o.slot_jemput.jam_selesai)}`} aksi={(o) => tombolMaju(o)} />
      <Kelompok judul="Datang ke outlet hari ini" list={g.datang} info={() => 'Antar sendiri ke outlet'} aksi={(o) => tombolMaju(o)} />
      <Kelompok judul="Harus siap hari ini" list={g.harusSiap}
        info={(o) => `Target ${waktuSiap(o.siap_pada).jam}`} aksi={(o) => tombolMaju(o)} />
      <Kelompok judul="Siap, belum ada jadwal antar" warna="warn" list={g.perluAntar} info={() => null}
        aksi={(o) => (
          <Button size="sm" onClick={() => bukaPilihAntar(o)}>
            Atur jadwal antar
          </Button>
        )} />
      <Kelompok judul="Antar hari ini" list={g.antar}
        info={(o) => `Antar ${rentangJam(o.slot_antar.jam_mulai, o.slot_antar.jam_selesai)}`} aksi={(o) => tombolMaju(o)} />
      <Kelompok judul="Siap diambil di outlet" list={g.diambil} info={() => null} aksi={(o) => tombolMaju(o, 'secondary')} />

      {!kosong && (g.besokJemput > 0 || g.besokDatang > 0) && (
        <p className="text-sm text-slate-wet mt-6">
          Besok: {g.besokJemput} jemput, {g.besokDatang} datang ke outlet.
        </p>
      )}

      {modalAntar}
    </div>
  );
}

function Angka({ label, nilai, warn }) {
  return (
    <div className={cn('rounded-card border bg-white px-3 py-3', warn ? 'border-danger/40' : 'border-brand-200')}>
      <p className={cn('font-display font-extrabold text-2xl tabular-nums', warn ? 'text-danger' : 'text-brand-900')}>{nilai}</p>
      <p className="text-xs text-slate-wet leading-tight">{label}</p>
    </div>
  );
}

function Kelompok({ judul, list, info, aksi, warna }) {
  if (!list.length) return null;
  return (
    <section className="mb-6">
      <h2
        className={cn(
          'text-sm font-bold mb-2 flex items-center gap-2',
          warna === 'danger' ? 'text-danger' : warna === 'warn' ? 'text-[#9a6a00]' : 'text-brand-900'
        )}
      >
        {judul}
        <span className="text-xs font-semibold rounded-full bg-white border border-brand-200 px-2 py-0.5 text-slate-wet">{list.length}</span>
      </h2>
      <div className="grid gap-2 md:grid-cols-2">
        {list.map((o) => (
          <OrderCard key={o.id} o={o} info={info(o)} aksi={aksi(o)} />
        ))}
      </div>
    </section>
  );
}
