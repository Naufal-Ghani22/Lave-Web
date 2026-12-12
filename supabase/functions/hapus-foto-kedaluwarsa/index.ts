// Pembersih foto before/after. Dipanggil pg_cron setiap jam (lihat migrasi 20261202161821).
// 1. Foto yang hapus_pada-nya sudah lewat: file di Storage dihapus, lalu barisnya di order_photos.
// 2. File di bucket tanpa baris data (unggahan yang gagal disimpan) yang umurnya > 1 hari.
// Fungsi ini hanya menghapus yang memang sudah waktunya, jadi aman walau dipanggil siapa pun
// (verify_jwt dimatikan supaya pg_cron bisa memanggil tanpa menyimpan kunci di database).
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKET = 'foto-pesanan';

function kunciRahasia(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
  } catch {
    // pakai kunci lama di bawah
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Gunakan POST' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, kunciRahasia(), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const hasil = { kedaluwarsa: 0, yatim: 0 };

  // 1. Foto kedaluwarsa: hapus file dulu. Baris baru dihapus kalau file berhasil dihapus,
  //    supaya tidak ada file yang tertinggal tanpa catatan.
  const { data: lama, error } = await db
    .from('order_photos')
    .select('id, path')
    .lte('hapus_pada', new Date().toISOString())
    .order('hapus_pada')
    .limit(200);
  if (error) return json({ error: error.message }, 500);

  if (lama && lama.length) {
    const { error: eFile } = await db.storage.from(BUCKET).remove(lama.map((f) => f.path));
    if (eFile) return json({ error: `Storage: ${eFile.message}` }, 500);
    const { error: eBaris } = await db.from('order_photos').delete().in('id', lama.map((f) => f.id));
    if (eBaris) return json({ error: eBaris.message }, 500);
    hasil.kedaluwarsa = lama.length;
  }

  // 2. File yatim
  const { data: yatim, error: eYatim } = await db.rpc('foto_yatim');
  if (!eYatim && Array.isArray(yatim) && yatim.length) {
    const { error: e } = await db.storage.from(BUCKET).remove(yatim as string[]);
    if (!e) hasil.yatim = yatim.length;
  }

  return json(hasil);
});
