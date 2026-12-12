import React, { useRef, useState } from 'react';
import { Camera, RefreshCw, Trash2, Clock } from 'lucide-react';
import { Spinner } from '../common/Controls';
import { useToast } from '../../context/ToastContext';
import { fotoAktif, hapusFotoPesanan, unggahFotoPesanan, urlFoto } from '../../lib/api';
import { waktuSingkat } from '../../lib/format';

const SLOT = [
  { jenis: 'before', judul: 'Before', ajakan: 'Foto sebelum dicuci' },
  { jenis: 'after', judul: 'After', ajakan: 'Foto setelah selesai' }
];

// Kartu foto before/after di detail pesanan admin
export function FotoPesanan({ order, onChanged }) {
  const aktif = fotoAktif(order.foto || []);
  const hapusPada = [aktif.before, aktif.after].filter(Boolean).map((f) => f.hapus_pada).sort()[0];

  return (
    <section className="mt-4 rounded-card bg-white border border-brand-200 p-4 sm:p-5">
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-wet mb-3">Foto before & after</h2>
      <div className="grid grid-cols-2 gap-3">
        {SLOT.map((s) => (
          <SlotFoto key={s.jenis} slot={s} foto={aktif[s.jenis]} orderId={order.id} onChanged={onChanged} />
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-wet flex gap-1.5">
        <Clock className="w-3.5 h-3.5 shrink-0 mt-px" />
        <span>
          {aktif.after
            ? `Pelanggan bisa melihat foto ini sampai ${waktuSingkat(hapusPada)}. Setelah itu dihapus otomatis.`
            : 'Tampil di halaman cek pesanan pelanggan. Dihapus otomatis 3 hari setelah foto after diunggah.'}
        </span>
      </p>
    </section>
  );
}

function SlotFoto({ slot, foto, orderId, onChanged }) {
  const input = useRef(null);
  const { showToast } = useToast();
  const [proses, setProses] = useState(false);

  async function pilih(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProses(true);
    try {
      await unggahFotoPesanan(orderId, slot.jenis, file);
      showToast(`Foto ${slot.judul.toLowerCase()} tersimpan`);
      await onChanged();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setProses(false);
    }
  }

  async function hapus() {
    setProses(true);
    try {
      await hapusFotoPesanan(foto.id);
      showToast(`Foto ${slot.judul.toLowerCase()} dihapus`);
      await onChanged();
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setProses(false);
    }
  }

  return (
    <div>
      <p className="text-sm font-semibold text-brand-900 mb-1.5">{slot.judul}</p>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={pilih} aria-label={`Unggah ${slot.ajakan.toLowerCase()}`} />
      {foto ? (
        <>
          <a href={urlFoto(foto.path)} target="_blank" rel="noreferrer" className="relative block aspect-square overflow-hidden rounded-lg bg-brand-100">
            <img src={urlFoto(foto.path)} alt={slot.ajakan} className="h-full w-full object-cover" loading="lazy" />
            {proses && (
              <span className="absolute inset-0 bg-white/70 flex items-center justify-center">
                <Spinner />
              </span>
            )}
          </a>
          <div className="mt-1.5 flex gap-1">
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={proses}
              className="flex-1 h-9 rounded-full border border-brand-200 text-xs font-semibold text-brand-900 inline-flex items-center justify-center gap-1 hover:bg-brand-100 disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Ganti
            </button>
            <button
              type="button"
              onClick={hapus}
              disabled={proses}
              className="w-9 h-9 rounded-full border border-brand-200 text-danger inline-flex items-center justify-center hover:bg-danger/10 disabled:opacity-50"
              aria-label={`Hapus foto ${slot.judul.toLowerCase()}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={proses}
          className="w-full aspect-square rounded-lg border-2 border-dashed border-brand-200 bg-brand-light text-brand-600 flex flex-col items-center justify-center gap-1.5 px-2 text-center hover:border-brand-600 disabled:opacity-60"
        >
          {proses ? <Spinner /> : <Camera className="w-7 h-7" />}
          <span className="text-xs font-semibold leading-tight">{proses ? 'Mengunggah…' : slot.ajakan}</span>
        </button>
      )}
    </div>
  );
}
