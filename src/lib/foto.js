// Foto dari HP biasanya 3–8 MB. Sebelum diunggah, diperkecil di browser jadi JPEG
// sisi terpanjang 1600px (±200–400 KB) supaya cepat diunggah dan hemat Storage.
export async function kecilkanFoto(file, sisiMaks = 1600, kualitas = 0.82) {
  if (!file || !String(file.type || '').startsWith('image/')) {
    throw new Error('File harus berupa foto.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new Error('Foto tidak bisa dibaca. Coba foto lain (JPG atau PNG).');
    }
    const skala = Math.min(1, sisiMaks / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * skala));
    const h = Math.max(1, Math.round(img.naturalHeight * skala));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG transparan jadi latar putih, bukan hitam
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', kualitas));
    if (!blob) throw new Error('Foto gagal diproses. Coba lagi.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Nama acak untuk file. crypto.getRandomValues tetap ada walau dibuka lewat http (IP lokal).
export function namaAcak() {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
