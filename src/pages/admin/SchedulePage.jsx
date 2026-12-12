import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ChevronDown } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { PageLoader, ErrorBox, Toggle, Spinner } from '../../components/common/Controls';
import { AdminTitle } from './AdminLayout';
import { useToast } from '../../context/ToastContext';
import {
  addSlot, applyTemplates, deleteTemplate, getSettings, listOrdersInSlots, listSlots, listTemplates, saveTemplate, updateSlot
} from '../../lib/api';
import { isHariBuka } from '../../lib/estimate';
import { hariRelatif, NAMA_HARI, nowWIBMinutes, rentangJam, tanggalPendek, timeToMinutes, todayWIB } from '../../lib/format';
import { cn } from '../../lib/utils';

export function SchedulePage() {
  const { showToast } = useToast();
  const [state, setState] = useState({ loading: true, error: null, slots: [], orders: [], settings: null });

  const muat = useCallback(async (diam = false) => {
    if (!diam) setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [slots, settings] = await Promise.all([listSlots(todayWIB(), todayWIB(13)), getSettings()]);
      const orders = await listOrdersInSlots(slots.map((s) => s.id));
      setState({ loading: false, error: null, slots, orders, settings });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  async function ubah(slot, patch) {
    try {
      await updateSlot(slot.id, patch);
      setState((s) => ({ ...s, slots: s.slots.map((x) => (x.id === slot.id ? { ...x, ...patch } : x)) }));
    } catch (e) {
      showToast(e.message, 'danger');
    }
  }

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={() => muat()} />;

  const hari = Array.from({ length: 14 }, (_, i) => todayWIB(i));

  return (
    <div className="max-w-3xl">
      <AdminTitle sub="Slot kurir dipakai untuk jemput (dipilih pelanggan) dan antar balik (kamu yang atur).">
        Jadwal kurir
      </AdminTitle>

      <div className="grid gap-3">
        {hari.map((d) => {
          const buka = isHariBuka(d, state.settings);
          const list = state.slots.filter((s) => s.tanggal === d);
          return (
            <HariKartu
              key={d}
              tanggal={d}
              buka={buka}
              slots={list}
              orders={state.orders}
              onUbah={ubah}
              onTambah={async (row) => {
                try {
                  await addSlot({ ...row, tanggal: d });
                  showToast('Slot ditambahkan');
                  muat(true);
                } catch (e) {
                  showToast(e.message.includes('duplicate') ? 'Sudah ada slot di jam mulai itu.' : e.message, 'danger');
                }
              }}
            />
          );
        })}
      </div>

      <PolaMingguan onTerapkan={() => muat(true)} />
    </div>
  );
}

function sudahLewat(s) {
  return s.tanggal === todayWIB() && timeToMinutes(s.jam_selesai) <= nowWIBMinutes();
}

function HariKartu({ tanggal, buka, slots, orders, onUbah, onTambah }) {
  const [form, setForm] = useState(null);
  const [lihat, setLihat] = useState(null);

  return (
    <section className={cn('rounded-card border bg-white p-4', buka ? 'border-brand-200' : 'border-brand-200/50 opacity-70')}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-brand-900">
          {hariRelatif(tanggal)}
          {['Hari ini', 'Besok', 'Lusa'].includes(hariRelatif(tanggal)) && (
            <span className="font-normal text-slate-wet text-sm"> · {tanggalPendek(tanggal)}</span>
          )}
        </h2>
        {!buka ? (
          <span className="text-xs text-slate-wet">
            Outlet libur · <Link to="/admin/pengaturan" className="underline">ubah</Link>
          </span>
        ) : (
          !form && (
            <button type="button" onClick={() => setForm({ jam_mulai: '13:00', jam_selesai: '15:00', kuota: 3 })} className="text-sm font-semibold text-brand-600 hover:underline">
              + Slot
            </button>
          )
        )}
      </div>

      {buka && slots.length === 0 && !form && <p className="text-sm text-slate-wet mt-2">Belum ada slot. Pelanggan tidak bisa pilih jemput di hari ini.</p>}

      <ul className="mt-2 divide-y divide-brand-200/60">
        {slots.map((s) => {
          const isi = orders.filter((o) => o.slot_jemput_id === s.id || o.slot_antar_id === s.id);
          return (
            <li key={s.id} className="py-2.5">
              <div className="flex items-center gap-3">
                {/* HP: "terisi" turun ke bawah jam supaya baris tidak melebar */}
                <div className="min-w-0 flex flex-col items-start sm:flex-row sm:items-center sm:gap-3">
                <span
                  className={cn(
                    'font-semibold tabular-nums whitespace-nowrap',
                    s.aktif ? 'text-brand-900' : 'text-slate-wet line-through',
                    sudahLewat(s) && 'opacity-50'
                  )}
                >
                  {rentangJam(s.jam_mulai, s.jam_selesai)}
                </span>
                <button
                  type="button"
                  onClick={() => setLihat(lihat === s.id ? null : s.id)}
                  className="text-xs sm:text-sm text-slate-wet hover:text-brand-900 inline-flex items-center gap-0.5 whitespace-nowrap disabled:pointer-events-none"
                  disabled={!isi.length}
                >
                  {s.terisi}/{s.kuota} terisi
                  {isi.length > 0 && <ChevronDown className={cn('w-3.5 h-3.5 transition', lihat === s.id && 'rotate-180')} />}
                </button>
                </div>
                <div className="ml-auto flex items-center gap-3">
                  <div className="inline-flex items-center rounded-full border border-brand-200">
                    <button
                      type="button"
                      aria-label="Kurangi kuota"
                      disabled={s.kuota <= Math.max(s.terisi, 0)}
                      onClick={() => onUbah(s, { kuota: s.kuota - 1 })}
                      className="w-8 h-8 inline-flex items-center justify-center disabled:opacity-30"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-sm w-5 text-center tabular-nums">{s.kuota}</span>
                    <button
                      type="button"
                      aria-label="Tambah kuota"
                      onClick={() => onUbah(s, { kuota: s.kuota + 1 })}
                      disabled={s.kuota >= 100}
                      className="w-8 h-8 inline-flex items-center justify-center disabled:opacity-30"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Toggle checked={s.aktif} onChange={(v) => onUbah(s, { aktif: v })} label={`Buka slot ${rentangJam(s.jam_mulai, s.jam_selesai)}`} />
                </div>
              </div>
              {lihat === s.id && isi.length > 0 && (
                <ul className="mt-2 text-sm grid gap-1 pl-1">
                  {isi.map((o) => (
                    <li key={o.id}>
                      <Link to={`/admin/pesanan/${o.id}`} className="text-brand-600 hover:underline">
                        {o.slot_jemput_id === s.id ? 'Jemput' : 'Antar'} · {o.nama}
                      </Link>
                      <span className="text-slate-wet"> · {o.area_nama}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!s.aktif && s.terisi > 0 && (
                <p className="text-xs text-danger mt-1">Slot ditutup tapi masih berisi {s.terisi} pesanan. Pindahkan pesanannya lewat halaman detail.</p>
              )}
            </li>
          );
        })}
      </ul>

      {form && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-lg bg-brand-light p-3">
          <JamInput label="Mulai" value={form.jam_mulai} onChange={(v) => setForm({ ...form, jam_mulai: v })} />
          <JamInput label="Selesai" value={form.jam_selesai} onChange={(v) => setForm({ ...form, jam_selesai: v })} />
          <label className="text-xs text-slate-wet flex flex-col gap-1">
            Kuota
            <input
              type="number"
              min={1}
              max={100}
              value={form.kuota}
              onChange={(e) => setForm({ ...form, kuota: Number(e.target.value) })}
              className="h-9 w-16 rounded-md border border-brand-200 px-2 text-sm text-ink-deep"
            />
          </label>
          <Button
            size="sm"
            disabled={!form.jam_mulai || !form.jam_selesai || form.jam_selesai <= form.jam_mulai || !(form.kuota >= 1)}
            onClick={async () => {
              await onTambah(form);
              setForm(null);
            }}
          >
            Simpan
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setForm(null)}>
            Batal
          </Button>
        </div>
      )}
    </section>
  );
}

function JamInput({ label, value, onChange }) {
  return (
    <label className="text-xs text-slate-wet flex flex-col gap-1">
      {label}
      <input
        type="time"
        step={1800}
        value={value?.slice(0, 5) || ''}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-brand-200 px-2 text-sm text-ink-deep"
      />
    </label>
  );
}

function PolaMingguan({ onTerapkan }) {
  const { showToast } = useToast();
  const [buka, setBuka] = useState(false);
  const [rows, setRows] = useState(null);
  const [hapus, setHapus] = useState([]);
  const [proses, setProses] = useState(false);

  useEffect(() => {
    if (buka && rows == null) {
      listTemplates()
        .then((r) => setRows(r.map((x) => ({ ...x, jam_mulai: x.jam_mulai.slice(0, 5), jam_selesai: x.jam_selesai.slice(0, 5) }))))
        .catch((e) => showToast(e.message, 'danger'));
    }
  }, [buka, rows, showToast]);

  function ubah(i, patch) {
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch, _ubah: true } : x)));
  }

  async function simpan() {
    for (const r of rows) {
      if (!r.jam_mulai || !r.jam_selesai || r.jam_selesai <= r.jam_mulai || !(r.kuota >= 1)) {
        showToast(`Cek pola hari ${NAMA_HARI[r.hari]}: jam selesai harus setelah jam mulai, kuota minimal 1.`, 'danger');
        return;
      }
    }
    setProses(true);
    try {
      for (const id of hapus) await deleteTemplate(id);
      for (const r of rows.filter((x) => x._ubah)) {
        const { _ubah, ...row } = r;
        await saveTemplate(row);
      }
      await applyTemplates();
      showToast('Pola disimpan dan diterapkan ke 14 hari ke depan');
      setRows(null);
      setHapus([]);
      onTerapkan();
    } catch (e) {
      showToast(e.message, 'danger');
    } finally {
      setProses(false);
    }
  }

  return (
    <section className="mt-8 rounded-card border border-brand-200 bg-white">
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        className="w-full flex items-center justify-between p-4 text-left"
        aria-expanded={buka}
      >
        <span>
          <span className="font-bold text-brand-900 block">Pola mingguan</span>
          <span className="text-sm text-slate-wet">Slot otomatis dibuat dari pola ini untuk 14 hari ke depan.</span>
        </span>
        <ChevronDown className={cn('w-5 h-5 text-slate-wet transition', buka && 'rotate-180')} />
      </button>
      {buka && (
        <div className="px-4 pb-4">
          {rows == null ? (
            <Spinner />
          ) : (
            <>
              {[1, 2, 3, 4, 5, 6, 0].map((h) => {
                const list = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.hari === h);
                return (
                  <div key={h} className="py-3 border-t border-brand-200/60">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-brand-900 text-sm">{NAMA_HARI[h]}</p>
                      <button
                        type="button"
                        className="text-xs font-semibold text-brand-600 hover:underline"
                        onClick={() => setRows((r) => [...r, { hari: h, jam_mulai: '10:00', jam_selesai: '12:00', kuota: 4, aktif: true, _ubah: true }])}
                      >
                        + Slot
                      </button>
                    </div>
                    {list.length === 0 && <p className="text-xs text-slate-wet mt-1">Tidak ada slot</p>}
                    {list.map(({ r, i }) => (
                      <div key={r.id || `baru-${i}`} className="mt-2 flex flex-wrap items-end gap-2">
                        <JamInput label="Mulai" value={r.jam_mulai} onChange={(v) => ubah(i, { jam_mulai: v })} />
                        <JamInput label="Selesai" value={r.jam_selesai} onChange={(v) => ubah(i, { jam_selesai: v })} />
                        <label className="text-xs text-slate-wet flex flex-col gap-1">
                          Kuota
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={r.kuota}
                            onChange={(e) => ubah(i, { kuota: Number(e.target.value) })}
                            className="h-9 w-16 rounded-md border border-brand-200 px-2 text-sm text-ink-deep"
                          />
                        </label>
                        <button
                          type="button"
                          aria-label="Hapus slot pola"
                          onClick={() => {
                            if (r.id) setHapus((x) => [...x, r.id]);
                            setRows((rr) => rr.filter((_, j) => j !== i));
                          }}
                          className="h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-wet hover:text-danger hover:bg-danger/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
              <div className="pt-3 border-t border-brand-200/60 flex items-center gap-3">
                <Button onClick={simpan} disabled={proses} className="gap-1.5">
                  {proses && <Spinner className="w-4 h-4 text-white" />} Simpan & terapkan
                </Button>
                <p className="text-xs text-slate-wet">Slot yang sudah berisi pesanan atau sudah kamu ubah tidak tersentuh.</p>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
