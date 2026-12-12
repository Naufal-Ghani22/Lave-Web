// Salinan logika public.hitung_siap() di database, hanya untuk pratinjau di form.
// Nilai final selalu dihitung ulang di server saat pesanan dibuat.
// Waktu "naive WIB" = milidetik di mana field UTC Date = jam dinding WIB.
import { dayOfWeek, timeToMinutes } from './format';

const DAY = 86400000;
const HOUR = 3600000;
const WIB_OFFSET = 7 * HOUR;

function dateStrOf(t) {
  return new Date(t).toISOString().slice(0, 10);
}

function startOfDay(t) {
  return Math.floor(t / DAY) * DAY;
}

export function isHariBuka(dateStr, settings) {
  const libur = settings?.hari_libur || [];
  const tanggalLibur = settings?.tanggal_libur || [];
  return !libur.includes(dayOfWeek(dateStr)) && !tanggalLibur.includes(dateStr);
}

export function naive(dateStr, timeStr) {
  return Date.parse(`${dateStr}T00:00:00Z`) + timeToMinutes(timeStr) * 60000;
}

export function nowNaive() {
  return Date.now() + WIB_OFFSET;
}

export function totalHari(items) {
  let utama = 0;
  let addon = 0;
  for (const it of items) {
    if (!it.qty) continue;
    if (it.jenis === 'utama') utama = Math.max(utama, it.durasi_hari || 0);
    else addon = Math.max(addon, it.durasi_hari || 0);
  }
  return utama + addon;
}

// Mengembalikan ISO string
export function hitungSiap(diterimaNaive, hari, settings) {
  let t = diterimaNaive;
  let sisa = Math.max(0, hari | 0);
  let guard = 0;
  while (sisa > 0 && guard < 120) {
    t += DAY;
    guard++;
    if (isHariBuka(dateStrOf(t), settings)) sisa--;
  }
  if (t % HOUR !== 0) t = Math.floor(t / HOUR) * HOUR + HOUR;

  const buka = timeToMinutes(settings.jam_buka) * 60000;
  const tutup = timeToMinutes(settings.jam_tutup) * 60000;
  for (guard = 0; guard < 60; guard++) {
    const awal = startOfDay(t);
    if (!isHariBuka(dateStrOf(t), settings)) {
      t = awal + DAY + buka;
      continue;
    }
    if (t - awal < buka) {
      t = awal + buka;
    } else if (t - awal > tutup) {
      t = awal + DAY + buka;
      continue;
    }
    break;
  }
  return new Date(t - WIB_OFFSET).toISOString();
}
