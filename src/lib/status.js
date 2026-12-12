export const STATUS = {
  dijadwalkan: { label: 'Dijadwalkan', badge: 'waiting' },
  dikerjakan: { label: 'Dikerjakan', badge: 'process' },
  siap: { label: 'Siap', badge: 'primary' },
  selesai: { label: 'Selesai', badge: 'success' },
  dibatalkan: { label: 'Dibatalkan', badge: 'danger' }
};

export const LANGKAH = ['dijadwalkan', 'dikerjakan', 'siap', 'selesai'];

// Aksi "maju satu tahap" untuk admin, teksnya menyesuaikan metode
export function aksiBerikut(order) {
  const jemput = order.metode === 'jemput_antar';
  switch (order.status) {
    case 'dijadwalkan':
      return { ke: 'dikerjakan', label: jemput ? 'Sudah dijemput' : 'Sepatu sudah diterima' };
    case 'dikerjakan':
      return { ke: 'siap', label: 'Tandai siap' };
    case 'siap':
      return { ke: 'selesai', label: jemput ? 'Sudah diantar' : 'Sudah diambil' };
    default:
      return null;
  }
}

export function ringkasItem(items = []) {
  return items
    .filter((i) => i.jenis === 'utama')
    .map((i) => `${i.qty}× ${i.nama}`)
    .join(', ');
}
