// Semua tampilan waktu memakai WIB (Asia/Jakarta, UTC+7, tanpa DST).
const TZ = 'Asia/Jakarta';
const WIB_OFFSET = 7 * 3600 * 1000;

export function rupiah(n) {
  const v = Math.round(Number(n) || 0);
  const s = 'Rp' + Math.abs(v).toLocaleString('id-ID');
  return v < 0 ? '−' + s : s;
}

// "YYYY-MM-DD" hari ini dalam WIB
export function todayWIB(offsetDays = 0) {
  const d = new Date(Date.now() + WIB_OFFSET + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export function nowWIBMinutes() {
  const d = new Date(Date.now() + WIB_OFFSET);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function timeToMinutes(t) {
  const [h, m] = String(t || '0:0').split(':').map(Number);
  return h * 60 + (m || 0);
}

// "10:00:00" -> "10.00"
export function jam(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':');
  return `${h.padStart(2, '0')}.${(m || '00').padStart(2, '0')}`;
}

export function rentangJam(mulai, selesai) {
  return `${jam(mulai)}–${jam(selesai)}`;
}

function dateFromStr(dateStr) {
  return new Date(`${dateStr}T12:00:00Z`);
}

export function dayOfWeek(dateStr) {
  return dateFromStr(dateStr).getUTCDay();
}

// "2026-12-03" -> "Kamis, 3 Des"
export function tanggalPendek(dateStr) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short'
  }).format(dateFromStr(dateStr));
}

// "2026-12-03" -> "Kamis, 3 Desember 2026"
export function tanggalPanjang(dateStr) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(dateFromStr(dateStr));
}

// Label hari relatif: Hari ini / Besok / Lusa / "Sab, 5 Des"
export function hariRelatif(dateStr) {
  if (dateStr === todayWIB()) return 'Hari ini';
  if (dateStr === todayWIB(1)) return 'Besok';
  if (dateStr === todayWIB(2)) return 'Lusa';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'
  }).format(dateFromStr(dateStr));
}

// ISO timestamp -> { tanggal: "Sabtu, 5 Desember", jam: "15.00", dateStr: "2026-12-05" }
export function waktuSiap(iso) {
  const d = new Date(iso);
  const tanggal = new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'
  }).format(d);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false
  }).format(d);
  const dateStr = new Date(d.getTime() + WIB_OFFSET).toISOString().slice(0, 10);
  return { tanggal, jam: parts.replace(':', '.'), dateStr };
}

export function waktuSingkat(iso) {
  const w = waktuSiap(iso);
  return `${hariRelatif(w.dateStr)}, ${w.jam}`;
}

export function tanggalJamLengkap(iso) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }).format(new Date(iso));
}

// ISO -> nilai untuk <input type="datetime-local"> dalam WIB
export function toDatetimeLocalWIB(iso) {
  const d = new Date(new Date(iso).getTime() + WIB_OFFSET);
  return d.toISOString().slice(0, 16);
}

// nilai <input type="datetime-local"> (dibaca sebagai WIB) -> ISO
export function fromDatetimeLocalWIB(value) {
  return new Date(`${value}:00+07:00`).toISOString();
}

export function waLink(nomor, teks) {
  const n = String(nomor || '').replace(/\D/g, '');
  return `https://wa.me/${n}${teks ? `?text=${encodeURIComponent(teks)}` : ''}`;
}

// "6281234567890" -> "0812-3456-7890"
export function nomorTampil(nomor) {
  let n = String(nomor || '').replace(/\D/g, '');
  if (n.startsWith('62')) n = '0' + n.slice(2);
  return n.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
}

export function mapsLink({ lat, lng, alamat }) {
  if (lat != null && lng != null) return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alamat || '')}`;
}

export const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
