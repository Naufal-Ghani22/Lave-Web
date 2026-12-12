import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, MessageCircle, ChevronRight } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Chip, Spinner, ErrorBox, Textarea } from '../common/Controls';
import { useToast } from '../../context/ToastContext';
import { listSlots, setOrderSlot, setOrderStatus } from '../../lib/api';
import { STATUS, aksiBerikut, ringkasItem } from '../../lib/status';
import {
  hariRelatif, mapsLink, rentangJam, todayWIB, waLink, waktuSingkat, waktuSiap, nomorTampil, nowWIBMinutes, timeToMinutes
} from '../../lib/format';

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, badge: 'default' };
  return (
    <Badge variant={s.badge} size="sm">
      {s.label}
    </Badge>
  );
}

export function linkCek(kode) {
  return `${window.location.origin}/cek/${kode}`;
}

export function pesanWaPelanggan(o) {
  const w = waktuSiap(o.siap_pada);
  const nama = o.nama.split(' ')[0];
  if (o.status === 'siap') {
    return `Halo ${nama}, sepatumu di Lave Streat sudah siap! Detail: ${linkCek(o.kode)}`;
  }
  return `Halo ${nama}, terima kasih sudah pesan di Lave Streat. Perkiraan sepatumu siap ${w.tanggal} jam ${w.jam}. Pantau pesananmu di sini: ${linkCek(o.kode)}`;
}

// Kartu ringkas untuk daftar pesanan
export function OrderCard({ o, info, aksi }) {
  return (
    <div className="rounded-card bg-white border border-brand-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/admin/pesanan/${o.id}`} className="min-w-0 group">
          <p className="font-bold text-brand-900 group-hover:text-brand-600 truncate">{o.nama}</p>
          <p className="text-xs text-slate-wet">
            <span className="font-mono">{o.kode}</span> · {ringkasItem(o.items)}
          </p>
        </Link>
        <StatusBadge status={o.status} />
      </div>
      {info && <div className="mt-2 text-sm text-brand-900">{info}</div>}
      {o.metode === 'jemput_antar' && o.alamat && ['dijadwalkan', 'siap'].includes(o.status) && (
        <a
          href={mapsLink(o)}
          target="_blank"
          rel="noreferrer"
          className="mt-1 text-xs text-slate-wet inline-flex items-start gap-1 hover:text-brand-600"
        >
          <MapPin className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span className="line-clamp-2">
            {o.area_nama ? `${o.area_nama} · ` : ''}
            {o.alamat}
          </span>
        </a>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {aksi}
        <a
          href={waLink(o.whatsapp)}
          target="_blank"
          rel="noreferrer"
          className="h-8 px-3 rounded-md border border-brand-200 text-xs font-medium text-brand-900 inline-flex items-center gap-1.5 hover:bg-brand-100"
          title={nomorTampil(o.whatsapp)}
        >
          <MessageCircle className="w-3.5 h-3.5" /> WA
        </a>
        <Link
          to={`/admin/pesanan/${o.id}`}
          className="h-8 px-2 text-xs font-medium text-slate-wet inline-flex items-center hover:text-brand-900 ml-auto"
        >
          Detail <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function infoJadwal(o) {
  if (o.status === 'dijadwalkan') {
    if (o.metode === 'jemput_antar' && o.slot_jemput) {
      return `Jemput ${hariRelatif(o.slot_jemput.tanggal).toLowerCase()} ${rentangJam(o.slot_jemput.jam_mulai, o.slot_jemput.jam_selesai)}`;
    }
    if (o.tanggal_datang) return `Datang ${hariRelatif(o.tanggal_datang).toLowerCase()}`;
  }
  if (o.status === 'siap') {
    if (o.metode === 'datang_sendiri') return 'Menunggu diambil di outlet';
    if (o.slot_antar) return `Antar ${hariRelatif(o.slot_antar.tanggal).toLowerCase()} ${rentangJam(o.slot_antar.jam_mulai, o.slot_antar.jam_selesai)}`;
    return 'Jadwal antar belum diatur';
  }
  if (o.status === 'dikerjakan') return `Target siap ${waktuSingkat(o.siap_pada).toLowerCase()}`;
  return null;
}

// Modal pilih slot kurir (untuk jemput atau antar)
export function SlotPickerModal({ isOpen, onClose, judul, currentId, onPick, bolehKosong }) {
  const [state, setState] = useState({ loading: true, error: null, list: [] });
  const [proses, setProses] = useState(false);

  const muat = useCallback(async () => {
    setState({ loading: true, error: null, list: [] });
    try {
      const list = await listSlots(todayWIB(), todayWIB(13));
      const hariIni = todayWIB();
      const menitKini = nowWIBMinutes();
      const masihBisa = (s) => s.tanggal > hariIni || timeToMinutes(s.jam_selesai) > menitKini;
      setState({ loading: false, error: null, list: list.filter((s) => s.aktif && masihBisa(s)) });
    } catch (e) {
      setState({ loading: false, error: e.message, list: [] });
    }
  }, []);

  useEffect(() => {
    if (isOpen) muat();
  }, [isOpen, muat]);

  async function pilih(id) {
    setProses(true);
    try {
      await onPick(id);
      onClose();
    } catch {
      // pesan error sudah ditampilkan oleh pemanggil
    } finally {
      setProses(false);
    }
  }

  const perHari = [];
  for (const s of state.list) {
    const last = perHari[perHari.length - 1];
    if (last && last.tanggal === s.tanggal) last.items.push(s);
    else perHari.push({ tanggal: s.tanggal, items: [s] });
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={judul}>
      {state.loading && <Spinner />}
      {state.error && <ErrorBox message={state.error} onRetry={muat} />}
      {!state.loading && !state.error && perHari.length === 0 && (
        <p className="text-sm text-slate-wet">Belum ada jadwal kurir yang dibuka. Buka di menu Jadwal.</p>
      )}
      <div className="grid gap-4">
        {perHari.map((g) => (
          <div key={g.tanggal}>
            <p className="text-xs font-semibold text-slate-wet mb-1.5">{hariRelatif(g.tanggal)}</p>
            <div className="flex flex-wrap gap-2">
              {g.items.map((s) => {
                const sisa = s.kuota - s.terisi;
                const kini = s.id === currentId;
                return (
                  <Chip
                    key={s.id}
                    active={kini}
                    onClick={() => !proses && !kini && sisa > 0 && pilih(s.id)}
                    sub={kini ? 'Terpilih' : sisa > 0 ? `Sisa ${sisa}` : 'Penuh'}
                    className={sisa <= 0 && !kini ? 'opacity-40 pointer-events-none' : ''}
                  >
                    {rentangJam(s.jam_mulai, s.jam_selesai)}
                  </Chip>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {bolehKosong && currentId && (
        <button
          type="button"
          onClick={() => pilih(null)}
          disabled={proses}
          className="mt-5 text-sm text-danger font-semibold hover:underline"
        >
          Hapus jadwal antar
        </button>
      )}
    </Modal>
  );
}

export function CancelModal({ isOpen, onClose, onConfirm }) {
  const [alasan, setAlasan] = useState('');
  const [proses, setProses] = useState(false);
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Batalkan pesanan?">
      <p className="text-sm text-slate-wet">Kuota jadwal jemput/antar akan dikembalikan. Pesanan yang dibatalkan tidak bisa diaktifkan lagi.</p>
      <Textarea
        id="alasan"
        label="Alasan (opsional)"
        className="mt-4"
        value={alasan}
        onChange={(e) => setAlasan(e.target.value)}
        maxLength={200}
        rows={2}
      />
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Kembali
        </Button>
        <Button
          variant="danger"
          disabled={proses}
          onClick={async () => {
            setProses(true);
            try {
              await onConfirm(alasan);
              onClose();
            } catch {
              // pesan error sudah ditampilkan oleh pemanggil
            } finally {
              setProses(false);
            }
          }}
        >
          Ya, batalkan
        </Button>
      </div>
    </Modal>
  );
}

// Aksi status + otomatis menawarkan jadwal antar setelah "Tandai siap"
export function useOrderActions(onChanged) {
  const { showToast } = useToast();
  const [busyId, setBusyId] = useState(null);
  const [pickAntar, setPickAntar] = useState(null);

  async function maju(o) {
    const a = aksiBerikut(o);
    if (!a) return;
    setBusyId(o.id);
    try {
      await setOrderStatus(o.id, a.ke);
      showToast(`${o.nama}: ${STATUS[a.ke].label.toLowerCase()}`);
      await onChanged?.();
      if (a.ke === 'siap' && o.metode === 'jemput_antar' && !o.slot_antar_id) {
        setPickAntar(o);
      }
    } catch (e) {
      showToast(e.message, 'danger');
    } finally {
      setBusyId(null);
    }
  }

  async function aturAntar(o, slotId) {
    try {
      await setOrderSlot(o.id, 'antar', slotId);
      showToast(slotId ? 'Jadwal antar disimpan' : 'Jadwal antar dihapus');
      await onChanged?.();
    } catch (e) {
      showToast(e.message, 'danger');
      throw e;
    }
  }

  const tombolMaju = (o, variant = 'primary') => {
    const a = aksiBerikut(o);
    if (!a) return null;
    return (
      <Button size="sm" variant={variant} disabled={busyId === o.id} onClick={() => maju(o)} className="gap-1.5">
        {busyId === o.id && <Spinner className="w-3.5 h-3.5 text-current" />}
        {a.label}
      </Button>
    );
  };

  const modalAntar = (
    <SlotPickerModal
      isOpen={Boolean(pickAntar)}
      onClose={() => setPickAntar(null)}
      judul={pickAntar ? `Jadwal antar untuk ${pickAntar.nama}` : ''}
      currentId={pickAntar?.slot_antar_id}
      bolehKosong
      onPick={(id) => aturAntar(pickAntar, id)}
    />
  );

  return { tombolMaju, modalAntar, bukaPilihAntar: setPickAntar, maju };
}
