import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tanggalPanjang, todayWIB } from '../../lib/format';

// Minggu dimulai Senin (kebiasaan kalender Indonesia)
const NAMA_HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const bulanDari = (dateStr) => dateStr.slice(0, 7); // "YYYY-MM"

function geserBulan(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

function namaBulan(ym) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${ym}-01T12:00:00Z`)
  );
}

// Sel kalender satu bulan: null = kotak kosong sebelum tanggal 1 / sesudah akhir bulan
function selBulan(ym) {
  const [y, m] = ym.split('-').map(Number);
  const geser = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const jumlah = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const sel = Array(geser).fill(null);
  for (let d = 1; d <= jumlah; d++) sel.push(`${ym}-${String(d).padStart(2, '0')}`);
  while (sel.length % 7) sel.push(null);
  return sel;
}

// Kalender kotak sebulan. Hanya tanggal di `tersedia` yang bisa diketuk.
export function CalendarMonth({ tersedia, dipilih, onPilih, label = 'Pilih tanggal', className }) {
  const daftar = useMemo(() => [...tersedia].sort(), [tersedia]);
  const bisa = useMemo(() => new Set(daftar), [daftar]);
  const hariIni = todayWIB();
  const awal = bulanDari(daftar[0] || hariIni);
  const akhir = bulanDari(daftar[daftar.length - 1] || hariIni);
  const [bulan, setBulan] = useState(dipilih ? bulanDari(dipilih) : awal);

  // Data jadwal berubah: pastikan bulan yang tampil masih dalam rentang
  useEffect(() => {
    if (bulan < awal || bulan > akhir) setBulan(awal);
  }, [awal, akhir, bulan]);

  const sel = useMemo(() => selBulan(bulan), [bulan]);
  const satuBulan = awal === akhir;

  return (
    <div className={cn('rounded-card border border-brand-200 bg-white p-2.5 sm:p-3', className)}>
      <div className="flex items-center justify-between gap-2 px-1 mb-1.5">
        <p className="font-bold text-brand-900 capitalize" aria-live="polite">
          {namaBulan(bulan)}
        </p>
        {!satuBulan && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setBulan((b) => geserBulan(b, -1))}
              disabled={bulan <= awal}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full text-brand-900 hover:bg-brand-100 disabled:opacity-25 disabled:pointer-events-none"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setBulan((b) => geserBulan(b, 1))}
              disabled={bulan >= akhir}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full text-brand-900 hover:bg-brand-100 disabled:opacity-25 disabled:pointer-events-none"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1" role="group" aria-label={label}>
        {NAMA_HARI.map((h) => (
          <span key={h} className="text-center text-[11px] font-semibold text-slate-wet pb-1" aria-hidden="true">
            {h}
          </span>
        ))}
        {sel.map((d, i) => {
          if (!d) return <span key={`k${i}`} aria-hidden="true" />;
          const aktif = bisa.has(d);
          const pilih = d === dipilih;
          const kini = d === hariIni;
          return (
            <button
              key={d}
              type="button"
              disabled={!aktif}
              onClick={() => onPilih(d)}
              aria-pressed={pilih}
              aria-label={`${tanggalPanjang(d)}${kini ? ' (hari ini)' : ''}${aktif ? '' : ', tidak tersedia'}`}
              className={cn(
                'relative aspect-square w-full rounded-lg text-sm tabular-nums inline-flex items-center justify-center transition-colors',
                pilih
                  ? 'bg-brand-600 text-white font-bold shadow-sm'
                  : aktif
                    ? 'bg-brand-100/70 text-brand-900 font-semibold hover:bg-brand-200 active:scale-95'
                    : 'text-slate-wet/40',
                kini && !pilih && 'ring-1 ring-inset ring-brand-600'
              )}
            >
              {Number(d.slice(8))}
              {kini && (
                <span
                  className={cn('absolute bottom-1 h-1 w-1 rounded-full', pilih ? 'bg-white' : 'bg-brand-600')}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
