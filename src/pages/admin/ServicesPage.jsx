import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { PageLoader, ErrorBox, Toggle } from '../../components/common/Controls';
import { AdminTitle } from './AdminLayout';
import { useToast } from '../../context/ToastContext';
import { listAllAreas, listAllServices, saveArea, saveService } from '../../lib/api';
import { cn } from '../../lib/utils';

// Input harga dengan pemisah ribuan; nilai yang disimpan tetap integer
function HargaInput({ value, onChange, bolehMinus, label }) {
  const tampil = value === '' || value == null ? '' : `${value < 0 ? '-' : ''}${Math.abs(value).toLocaleString('id-ID')}`;
  return (
    <label className="text-xs text-slate-wet flex flex-col gap-1">
      {label}
      <div className="flex items-center h-9 rounded-md border border-brand-200 bg-white px-2 focus-within:ring-2 focus-within:ring-brand-600/20">
        <span className="text-sm text-slate-wet mr-1">Rp</span>
        <input
          inputMode="numeric"
          value={tampil}
          onChange={(e) => {
            const minus = bolehMinus && e.target.value.trim().startsWith('-');
            const digits = e.target.value.replace(/\D/g, '');
            onChange(digits === '' ? (minus ? '-' : '') : (minus ? -1 : 1) * Number(digits));
          }}
          className="w-24 text-sm text-ink-deep outline-none tabular-nums"
        />
      </div>
    </label>
  );
}

export function ServicesPage() {
  const { showToast } = useToast();
  const [state, setState] = useState({ loading: true, error: null, services: [], areas: [] });

  const muat = useCallback(async () => {
    try {
      const [services, areas] = await Promise.all([listAllServices(), listAllAreas()]);
      setState({ loading: false, error: null, services, areas });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={muat} />;

  async function simpanLayanan(row) {
    if (!row.nama || row.nama.trim().length < 2) throw new Error('Nama minimal 2 huruf.');
    if (typeof row.harga !== 'number') throw new Error('Isi harga.');
    if (row.jenis === 'utama' && row.harga < 0) throw new Error('Harga treatment utama tidak boleh minus.');
    await saveService({ ...row, nama: row.nama.trim(), deskripsi: (row.deskripsi || '').trim(), durasi_hari: Number(row.durasi_hari) || 0 });
    showToast(`${row.nama} disimpan`);
    await muat();
  }

  async function simpanArea(row) {
    if (!row.nama || row.nama.trim().length < 2) throw new Error('Nama area minimal 2 huruf.');
    if (typeof row.ongkir !== 'number' || row.ongkir < 0) throw new Error('Isi ongkir.');
    await saveArea({ ...row, nama: row.nama.trim() });
    showToast(`Ongkir ${row.nama} disimpan`);
    await muat();
  }

  const utama = state.services.filter((s) => s.jenis === 'utama');
  const addon = state.services.filter((s) => s.jenis === 'addon');

  return (
    <div className="max-w-3xl">
      <AdminTitle sub="Layanan yang dimatikan hilang dari form, tapi pesanan lama tetap aman.">Layanan & harga</AdminTitle>

      <Grup judul="Treatment utama" catatan="Durasi menentukan perkiraan siap.">
        {utama.map((s) => (
          <BarisLayanan key={s.id} awal={s} onSimpan={simpanLayanan} />
        ))}
        <BarisBaru label="+ Tambah treatment" buat={() => ({ nama: '', deskripsi: '', jenis: 'utama', harga: '', durasi_hari: 2, aktif: true, urutan: utama.length + 1 })} onSimpan={simpanLayanan} />
      </Grup>

      <Grup judul="Add-on" catatan="Harga per pasang. Pakai minus untuk potongan (misal sepatu anak). Durasi ditambahkan ke treatment utama.">
        {addon.map((s) => (
          <BarisLayanan key={s.id} awal={s} onSimpan={simpanLayanan} />
        ))}
        <BarisBaru label="+ Tambah add-on" buat={() => ({ nama: '', deskripsi: '', jenis: 'addon', harga: '', durasi_hari: 0, aktif: true, urutan: 10 + addon.length })} onSimpan={simpanLayanan} />
      </Grup>

      <Grup judul="Ongkir antar-jemput" catatan="Sekali bayar untuk jemput dan antar balik.">
        {state.areas.map((a) => (
          <BarisArea key={a.id} awal={a} onSimpan={simpanArea} />
        ))}
        <BarisBaruArea onSimpan={simpanArea} urutan={state.areas.length + 1} />
      </Grup>
    </div>
  );
}

function Grup({ judul, catatan, children }) {
  return (
    <section className="mb-8">
      <h2 className="font-bold text-brand-900">{judul}</h2>
      {catatan && <p className="text-xs text-slate-wet mb-2">{catatan}</p>}
      <div className="grid gap-2">{children}</div>
    </section>
  );
}

function useBaris(awal, onSimpan) {
  const { showToast } = useToast();
  const [row, setRow] = useState(awal);
  const [proses, setProses] = useState(false);
  useEffect(() => {
    setRow(awal);
  }, [awal]);
  const berubah = JSON.stringify(row) !== JSON.stringify(awal);
  async function simpan() {
    setProses(true);
    try {
      await onSimpan(row);
      return true;
    } catch (e) {
      showToast(e.message, 'danger');
      return false;
    } finally {
      setProses(false);
    }
  }
  return { row, setRow, berubah, proses, simpan };
}

function BarisLayanan({ awal, onSimpan, onBatal }) {
  const { row, setRow, berubah, proses, simpan } = useBaris(awal, onSimpan);
  return (
    <div className={cn('rounded-card border bg-white p-3 flex flex-wrap items-end gap-2', row.aktif ? 'border-brand-200' : 'border-brand-200/50 bg-white/60')}>
      <label className="text-xs text-slate-wet flex flex-col gap-1 flex-1 min-w-[9rem]">
        Nama
        <input
          value={row.nama}
          onChange={(e) => setRow({ ...row, nama: e.target.value })}
          maxLength={60}
          className="h-9 rounded-md border border-brand-200 px-2 text-sm text-ink-deep font-semibold"
        />
      </label>
      <label className="text-xs text-slate-wet flex flex-col gap-1 flex-[2] min-w-[12rem]">
        Keterangan
        <input
          value={row.deskripsi || ''}
          onChange={(e) => setRow({ ...row, deskripsi: e.target.value })}
          maxLength={120}
          className="h-9 rounded-md border border-brand-200 px-2 text-sm text-ink-deep"
        />
      </label>
      <HargaInput label="Harga" value={row.harga} onChange={(v) => setRow({ ...row, harga: v })} bolehMinus={row.jenis === 'addon'} />
      <label className="text-xs text-slate-wet flex flex-col gap-1">
        Durasi (hari)
        <input
          type="number"
          min={0}
          max={30}
          value={row.durasi_hari}
          onChange={(e) => setRow({ ...row, durasi_hari: e.target.value === '' ? '' : Number(e.target.value) })}
          className="h-9 w-16 rounded-md border border-brand-200 px-2 text-sm text-ink-deep"
        />
      </label>
      <div className="flex items-center gap-2 h-9">
        <Toggle checked={row.aktif} onChange={(v) => setRow({ ...row, aktif: v })} label={`Tampilkan ${row.nama}`} />
        <span className="text-xs text-slate-wet w-10">{row.aktif ? 'Aktif' : 'Mati'}</span>
      </div>
      {(berubah || onBatal) && (
        <div className="flex gap-1">
          <Button size="sm" onClick={async () => (await simpan()) && onBatal?.()} disabled={proses}>
            Simpan
          </Button>
          <Button size="sm" variant="ghost" onClick={() => (onBatal ? onBatal() : setRow(awal))}>
            Batal
          </Button>
        </div>
      )}
    </div>
  );
}

function BarisBaru({ label, buat, onSimpan }) {
  const [baru, setBaru] = useState(null);
  if (!baru) {
    return (
      <button type="button" onClick={() => setBaru(buat())} className="text-sm font-semibold text-brand-600 hover:underline w-fit">
        {label}
      </button>
    );
  }
  return <BarisLayanan awal={baru} onSimpan={onSimpan} onBatal={() => setBaru(null)} />;
}

function BarisArea({ awal, onSimpan, onBatal }) {
  const { row, setRow, berubah, proses, simpan } = useBaris(awal, onSimpan);
  return (
    <div className="rounded-card border border-brand-200 bg-white p-3 flex flex-wrap items-end gap-2">
      <label className="text-xs text-slate-wet flex flex-col gap-1 flex-1 min-w-[9rem]">
        Area
        <input
          value={row.nama}
          onChange={(e) => setRow({ ...row, nama: e.target.value })}
          maxLength={40}
          className="h-9 rounded-md border border-brand-200 px-2 text-sm text-ink-deep font-semibold"
        />
      </label>
      <HargaInput label="Ongkir" value={row.ongkir} onChange={(v) => setRow({ ...row, ongkir: v })} />
      <div className="flex items-center gap-2 h-9">
        <Toggle checked={row.aktif} onChange={(v) => setRow({ ...row, aktif: v })} label={`Layani area ${row.nama}`} />
        <span className="text-xs text-slate-wet w-10">{row.aktif ? 'Aktif' : 'Mati'}</span>
      </div>
      {(berubah || onBatal) && (
        <div className="flex gap-1">
          <Button size="sm" onClick={async () => (await simpan()) && onBatal?.()} disabled={proses}>
            Simpan
          </Button>
          <Button size="sm" variant="ghost" onClick={() => (onBatal ? onBatal() : setRow(awal))}>
            Batal
          </Button>
        </div>
      )}
    </div>
  );
}

function BarisBaruArea({ onSimpan, urutan }) {
  const [baru, setBaru] = useState(null);
  if (!baru) {
    return (
      <button
        type="button"
        onClick={() => setBaru({ nama: '', ongkir: '', aktif: true, urutan })}
        className="text-sm font-semibold text-brand-600 hover:underline w-fit"
      >
        + Tambah area
      </button>
    );
  }
  return <BarisArea awal={baru} onSimpan={onSimpan} onBatal={() => setBaru(null)} />;
}
