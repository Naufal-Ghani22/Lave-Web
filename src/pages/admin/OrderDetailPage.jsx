import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin, MessageCircle, Pencil, ExternalLink } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { PageLoader, ErrorBox } from '../../components/common/Controls';
import {
  StatusBadge, SlotPickerModal, CancelModal, useOrderActions, pesanWaPelanggan, linkCek
} from '../../components/admin/OrderBits';
import { FotoPesanan } from '../../components/admin/FotoPesanan';
import { useToast } from '../../context/ToastContext';
import { getOrderById, setOrderSiap, setOrderSlot, setOrderStatus } from '../../lib/api';
import {
  fromDatetimeLocalWIB, mapsLink, nomorTampil, rentangJam, rupiah, tanggalJamLengkap, tanggalPendek,
  toDatetimeLocalWIB, waLink, waktuSiap
} from '../../lib/format';

export function OrderDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [state, setState] = useState({ loading: true, error: null, o: null });
  const [editSiap, setEditSiap] = useState(null);
  const [pilihJemput, setPilihJemput] = useState(false);
  const [batal, setBatal] = useState(false);

  const muat = useCallback(async () => {
    try {
      const o = await getOrderById(id);
      setState({ loading: false, error: null, o });
    } catch (e) {
      setState({ loading: false, error: e.message, o: null });
    }
  }, [id]);

  useEffect(() => {
    muat();
  }, [muat]);

  const { tombolMaju, modalAntar, bukaPilihAntar } = useOrderActions(muat);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={muat} />;
  const o = state.o;
  const w = waktuSiap(o.siap_pada);
  const final = ['selesai', 'dibatalkan'].includes(o.status);
  const bisaUbahSiap = ['dijadwalkan', 'dikerjakan'].includes(o.status);

  async function simpanSiap() {
    try {
      await setOrderSiap(o.id, fromDatetimeLocalWIB(editSiap));
      showToast('Perkiraan siap diperbarui');
      setEditSiap(null);
      muat();
    } catch (e) {
      showToast(e.message, 'danger');
    }
  }

  return (
    <div className="max-w-2xl">
      <Link to="/admin/pesanan" className="text-sm text-slate-wet inline-flex items-center gap-1 hover:text-brand-900">
        <ChevronLeft className="w-4 h-4" /> Pesanan
      </Link>

      <div className="mt-2 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-brand-900">{o.nama}</h1>
          <p className="text-sm text-slate-wet">
            <span className="font-mono">{o.kode}</span> · dibuat {tanggalJamLengkap(o.created_at)}
          </p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {!final && (
        <div className="mt-4 flex flex-wrap gap-2">
          {tombolMaju(o)}
          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setBatal(true)}>
            Batalkan
          </Button>
        </div>
      )}

      {/* Waktu siap */}
      <Kartu judul={o.status === 'siap' || o.status === 'selesai' ? 'Siap sejak' : 'Perkiraan siap'}>
        {editSiap == null ? (
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold text-brand-900 text-lg">
              {w.tanggal}, {w.jam}
              {o.siap_diubah && <span className="ml-2 text-xs font-medium text-slate-wet">(diubah manual)</span>}
            </p>
            {bisaUbahSiap && (
              <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => setEditSiap(toDatetimeLocalWIB(o.siap_pada))}>
                <Pencil className="w-3.5 h-3.5" /> Ubah
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="siap" className="sr-only">Tanggal dan jam siap</label>
            <input
              id="siap"
              type="datetime-local"
              value={editSiap}
              onChange={(e) => setEditSiap(e.target.value)}
              className="h-10 rounded-lg border border-brand-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <Button size="sm" onClick={simpanSiap} disabled={!editSiap}>
              Simpan
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditSiap(null)}>
              Batal
            </Button>
            <p className="w-full text-xs text-slate-wet">Pelanggan akan melihat label “Waktu siap diperbarui”.</p>
          </div>
        )}
      </Kartu>

      {/* Pelanggan */}
      <Kartu judul="Pelanggan">
        <p className="text-brand-900">
          {o.nama} · <span className="tabular-nums">{nomorTampil(o.whatsapp)}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={waLink(o.whatsapp, pesanWaPelanggan(o))}
            target="_blank"
            rel="noreferrer"
            className="h-9 px-4 rounded-md bg-success text-white text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <MessageCircle className="w-4 h-4" /> Kirim link cek via WA
          </a>
          <a
            href={linkCek(o.kode)}
            target="_blank"
            rel="noreferrer"
            className="h-9 px-4 rounded-md border border-brand-200 text-sm font-medium text-brand-900 inline-flex items-center gap-1.5 hover:bg-brand-100"
          >
            <ExternalLink className="w-4 h-4" /> Lihat halaman pelanggan
          </a>
        </div>
      </Kartu>

      {/* Jadwal */}
      <Kartu judul={o.metode === 'jemput_antar' ? 'Antar-jemput' : 'Antar sendiri ke outlet'}>
        {o.metode === 'jemput_antar' ? (
          <div className="grid gap-3 text-sm">
            <BarisJadwal
              label="Jemput"
              slot={o.slot_jemput}
              aksi={o.status === 'dijadwalkan' ? () => setPilihJemput(true) : null}
              aksiLabel="Pindah"
            />
            <BarisJadwal
              label="Antar"
              slot={o.slot_antar}
              kosong="Belum diatur"
              aksi={['dikerjakan', 'siap'].includes(o.status) ? () => bukaPilihAntar(o) : null}
              aksiLabel={o.slot_antar ? 'Ubah' : 'Atur'}
            />
            <div>
              <p className="text-slate-wet">Alamat{o.area_nama ? ` (${o.area_nama})` : ''}</p>
              <p className="text-brand-900">{o.alamat}</p>
              <a
                href={mapsLink(o)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-brand-600 font-medium hover:underline"
              >
                <MapPin className="w-4 h-4" /> Buka di Google Maps{o.lat != null ? ' (titik lokasi)' : ''}
              </a>
            </div>
          </div>
        ) : (
          <p className="text-sm text-brand-900">Datang {o.tanggal_datang ? tanggalPendek(o.tanggal_datang) : '–'}</p>
        )}
      </Kartu>

      <FotoPesanan order={o} onChanged={muat} />

      {/* Rincian */}
      <Kartu judul="Rincian">
        <table className="w-full text-sm">
          <tbody>
            {o.items.map((i) => (
              <tr key={i.service_id}>
                <td className="py-1 text-brand-900">
                  {i.qty}× {i.nama}
                </td>
                <td className="py-1 text-right tabular-nums text-brand-900">{rupiah(i.harga * i.qty)}</td>
              </tr>
            ))}
            {o.ongkir > 0 && (
              <tr>
                <td className="py-1 text-slate-wet">Ongkir {o.area_nama}</td>
                <td className="py-1 text-right tabular-nums">{rupiah(o.ongkir)}</td>
              </tr>
            )}
            <tr className="border-t border-brand-200">
              <td className="pt-2 font-bold text-brand-900">Total</td>
              <td className="pt-2 text-right font-bold tabular-nums text-brand-900">{rupiah(o.total)}</td>
            </tr>
          </tbody>
        </table>
        {o.catatan && (
          <p className="mt-3 text-sm rounded-lg bg-sand-100 p-3 text-brand-900">
            <span className="font-semibold">Catatan:</span> {o.catatan}
          </p>
        )}
      </Kartu>

      {/* Riwayat */}
      <Kartu judul="Riwayat">
        <ol className="text-sm grid gap-2">
          {[...o.riwayat].reverse().map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="text-slate-wet shrink-0 w-32 tabular-nums">{tanggalJamLengkap(r.at)}</span>
              <span className="text-brand-900">{r.teks}</span>
            </li>
          ))}
        </ol>
      </Kartu>

      <SlotPickerModal
        isOpen={pilihJemput}
        onClose={() => setPilihJemput(false)}
        judul="Pindah jadwal jemput"
        currentId={o.slot_jemput_id}
        onPick={async (slotId) => {
          try {
            await setOrderSlot(o.id, 'jemput', slotId);
            showToast('Jadwal jemput dipindah');
            muat();
          } catch (e) {
            showToast(e.message, 'danger');
            throw e;
          }
        }}
      />
      <CancelModal
        isOpen={batal}
        onClose={() => setBatal(false)}
        onConfirm={async (alasan) => {
          try {
            await setOrderStatus(o.id, 'dibatalkan', alasan);
            showToast('Pesanan dibatalkan');
            muat();
          } catch (e) {
            showToast(e.message, 'danger');
            throw e;
          }
        }}
      />
      {modalAntar}
    </div>
  );
}

function Kartu({ judul, children }) {
  return (
    <section className="mt-4 rounded-card bg-white border border-brand-200 p-4 sm:p-5">
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-wet mb-2">{judul}</h2>
      {children}
    </section>
  );
}

function BarisJadwal({ label, slot, kosong = '–', aksi, aksiLabel }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-slate-wet">{label}</p>
        <p className="text-brand-900 font-medium">
          {slot ? `${tanggalPendek(slot.tanggal)} · ${rentangJam(slot.jam_mulai, slot.jam_selesai)}` : kosong}
        </p>
      </div>
      {aksi && (
        <Button size="sm" variant="secondary" onClick={aksi}>
          {aksiLabel}
        </Button>
      )}
    </div>
  );
}
