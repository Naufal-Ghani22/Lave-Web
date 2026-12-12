// Semua akses ke Supabase lewat file ini. Komponen UI tidak memanggil supabase langsung.
// Publik: fetch biasa ke REST API (tanpa supabase-js, supaya halaman pelanggan ringan).
// Admin: supabase-js, dimuat saat pertama kali dibutuhkan.
import { SUPABASE_URL, SUPABASE_KEY, getSupabase } from './supabase';
import { kecilkanFoto, namaAcak } from './foto';

function pesanError(error) {
  if (!error) return 'Terjadi kesalahan.';
  const msg = error.message || '';
  if (error.name === 'TimeoutError' || error.name === 'AbortError') {
    return 'Koneksi lambat. Periksa internet lalu coba lagi.';
  }
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) return 'Koneksi bermasalah. Periksa internet lalu coba lagi.';
  if (error.code === 'P0001') return msg;
  if (error.code === '22P02') return 'Ada data yang tidak valid. Muat ulang halaman lalu coba lagi.';
  if (error.code === '23514') return 'Nilai yang diisi tidak diperbolehkan.';
  if (/Invalid login credentials/i.test(msg)) return 'Email atau password salah.';
  return msg || 'Terjadi kesalahan.';
}

function unwrap({ data, error }) {
  if (error) throw new Error(pesanError(error));
  return data;
}

const ORDER_SELECT =
  '*, slot_jemput:slots!orders_slot_jemput_id_fkey(id,tanggal,jam_mulai,jam_selesai), slot_antar:slots!orders_slot_antar_id_fkey(id,tanggal,jam_mulai,jam_selesai), foto:order_photos(id,jenis,path,created_at,hapus_pada)';

// ============ PUBLIK (REST langsung) ============
function batasWaktu(ms) {
  return ms && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(ms)
    : undefined;
}

async function rest(path, { body, timeout = 15000 } = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        ...(body !== undefined && { 'Content-Type': 'application/json' })
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: batasWaktu(timeout)
    });
  } catch (e) {
    throw new Error(pesanError(e));
  }
  const teks = await res.text();
  let data = null;
  try {
    data = teks ? JSON.parse(teks) : null;
  } catch {
    /* bukan JSON, misalnya halaman error gateway */
  }
  if (!res.ok) {
    throw new Error(pesanError(data && data.message ? data : { message: 'Server sedang bermasalah. Coba lagi sebentar.' }));
  }
  return data;
}

export async function getPublicData() {
  const [settings, services, areas] = await Promise.all([
    rest('settings?select=*&id=eq.1'),
    rest('services?select=*&aktif=eq.true&order=urutan.asc,nama.asc'),
    rest('areas?select=*&aktif=eq.true&order=urutan.asc,nama.asc')
  ]);
  if (!settings?.[0]) throw new Error('Pengaturan toko belum diisi.');
  return { settings: settings[0], services: services || [], areas: areas || [] };
}

export async function getPublicSlots() {
  return (await rest('rpc/get_public_slots', { body: {} })) || [];
}

export async function createOrder(payload) {
  // Tanpa batas waktu: kalau dipotong di tengah, pesanan bisa saja sudah tersimpan di server
  const data = await rest('rpc/create_order', { body: { p: payload }, timeout: 0 });
  return data.kode;
}

export async function getOrderByKode(kode) {
  return rest('rpc/get_order', { body: { p_kode: kode } });
}

// ============ AUTH ADMIN ============
export async function signIn(email, password) {
  const sb = await getSupabase();
  unwrap(await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
}

export async function signOut() {
  const sb = await getSupabase();
  await sb.auth.signOut();
}

export async function getSession() {
  const sb = await getSupabase();
  const { data } = await sb.auth.getSession();
  return data.session;
}

export function onAuthChange(cb) {
  let batal = false;
  let langganan = null;
  getSupabase().then((sb) => {
    if (batal) return;
    langganan = sb.auth.onAuthStateChange((_event, session) => cb(session)).data.subscription;
  });
  return () => {
    batal = true;
    langganan?.unsubscribe();
  };
}

export async function checkIsAdmin() {
  const sb = await getSupabase();
  return unwrap(await sb.rpc('is_admin'));
}

export async function changePassword(password) {
  const sb = await getSupabase();
  unwrap(await sb.auth.updateUser({ password }));
}

// ============ ADMIN: PESANAN ============
export async function listActiveOrders() {
  const sb = await getSupabase();
  return unwrap(
    await sb
      .from('orders')
      .select(ORDER_SELECT)
      .in('status', ['dijadwalkan', 'dikerjakan', 'siap'])
      .order('siap_pada')
  );
}

export async function listOrders({ status, cari, limit = 100 } = {}) {
  const sb = await getSupabase();
  let q = sb.from('orders').select(ORDER_SELECT).order('created_at', { ascending: false }).limit(limit);
  if (status === 'aktif') q = q.in('status', ['dijadwalkan', 'dikerjakan', 'siap']);
  else if (status && status !== 'semua') q = q.eq('status', status);
  const c = (cari || '').trim().replace(/[,()%]/g, ' ').trim();
  if (c) {
    const digits = c.replace(/\D/g, '');
    const parts = [`kode.ilike.%${c}%`, `nama.ilike.%${c}%`];
    if (digits.length >= 4) parts.push(`whatsapp.ilike.%${digits.replace(/^0/, '')}%`);
    q = q.or(parts.join(','));
  }
  return unwrap(await q);
}

export async function getOrderById(id) {
  const sb = await getSupabase();
  return unwrap(await sb.from('orders').select(ORDER_SELECT).eq('id', id).single());
}

export async function setOrderStatus(id, status, catatan) {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_set_status', { p_id: id, p_status: status, p_catatan: catatan || null }));
}

export async function setOrderSiap(id, iso) {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_set_siap', { p_id: id, p_siap: iso }));
}

export async function setOrderSlot(id, jenis, slotId) {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_set_slot', { p_id: id, p_jenis: jenis, p_slot: slotId }));
}

// ============ FOTO BEFORE / AFTER ============
// File di bucket publik "foto-pesanan" (nama acak). Data & jadwal hapus diatur di database:
// lihat admin_tambah_foto / admin_hapus_foto dan Edge Function hapus-foto-kedaluwarsa.
const BUCKET_FOTO = 'foto-pesanan';

// Sama dengan storage.getPublicUrl(), tanpa perlu memuat supabase-js di halaman cek pesanan
export function urlFoto(path) {
  const aman = String(path || '').split('/').map(encodeURIComponent).join('/');
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_FOTO}/${aman}`;
}

export async function unggahFotoPesanan(orderId, jenis, file) {
  const blob = await kecilkanFoto(file);
  const path = `${orderId}/${jenis}-${namaAcak()}.jpg`;
  const sb = await getSupabase();
  const { error } = await sb.storage
    .from(BUCKET_FOTO)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '86400', upsert: false });
  if (error) {
    const msg = error.message || '';
    if (/row-level security|unauthorized|403/i.test(msg)) throw new Error('Hanya admin yang boleh mengunggah foto.');
    if (/size|too large|413/i.test(msg)) throw new Error('Foto terlalu besar.');
    throw new Error(pesanError(error));
  }
  return unwrap(await sb.rpc('admin_tambah_foto', { p_order: orderId, p_jenis: jenis, p_path: path }));
}

export async function hapusFotoPesanan(id) {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_hapus_foto', { p_id: id }));
}

// Foto yang masih berlaku, terbaru per jenis: { before?: {...}, after?: {...} }
export function fotoAktif(list = []) {
  const kini = Date.now();
  const out = {};
  for (const f of [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))) {
    if (new Date(f.hapus_pada).getTime() > kini && !out[f.jenis]) out[f.jenis] = f;
  }
  return out;
}

// ============ ADMIN: JADWAL ============
export async function listSlots(dari, sampai) {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_ensure_slots'));
  return unwrap(
    await sb
      .from('slots')
      .select('*')
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .order('tanggal')
      .order('jam_mulai')
  );
}

export async function listOrdersInSlots(slotIds) {
  if (!slotIds.length) return [];
  const sb = await getSupabase();
  const ids = slotIds.join(',');
  return unwrap(
    await sb
      .from('orders')
      .select('id,kode,nama,status,slot_jemput_id,slot_antar_id,area_nama')
      .neq('status', 'dibatalkan')
      .or(`slot_jemput_id.in.(${ids}),slot_antar_id.in.(${ids})`)
  );
}

export async function updateSlot(id, patch) {
  const sb = await getSupabase();
  // Slot yang diubah manual tidak ditimpa saat pola mingguan diterapkan ulang
  unwrap(await sb.from('slots').update({ ...patch, dari_pola: false }).eq('id', id));
}

export async function addSlot(row) {
  const sb = await getSupabase();
  unwrap(await sb.from('slots').insert({ ...row, dari_pola: false }));
}

export async function listTemplates() {
  const sb = await getSupabase();
  return unwrap(await sb.from('slot_templates').select('*').order('hari').order('jam_mulai'));
}

export async function saveTemplate(row) {
  const sb = await getSupabase();
  if (row.id) {
    const { id, ...rest } = row;
    unwrap(await sb.from('slot_templates').update(rest).eq('id', id));
  } else {
    unwrap(await sb.from('slot_templates').insert(row));
  }
}

export async function deleteTemplate(id) {
  const sb = await getSupabase();
  unwrap(await sb.from('slot_templates').delete().eq('id', id));
}

export async function applyTemplates() {
  const sb = await getSupabase();
  unwrap(await sb.rpc('admin_apply_templates'));
}

// ============ ADMIN: LAYANAN & ONGKIR ============
export async function listAllServices() {
  const sb = await getSupabase();
  return unwrap(await sb.from('services').select('*').order('jenis', { ascending: false }).order('urutan').order('nama'));
}

export async function saveService(row) {
  const sb = await getSupabase();
  const { id, created_at, ...rest } = row;
  if (id) unwrap(await sb.from('services').update(rest).eq('id', id));
  else unwrap(await sb.from('services').insert(rest));
}

export async function listAllAreas() {
  const sb = await getSupabase();
  return unwrap(await sb.from('areas').select('*').order('urutan').order('nama'));
}

export async function saveArea(row) {
  const sb = await getSupabase();
  const { id, ...rest } = row;
  if (id) unwrap(await sb.from('areas').update(rest).eq('id', id));
  else unwrap(await sb.from('areas').insert(rest));
}

// ============ ADMIN: PENGATURAN ============
export async function getSettings() {
  const sb = await getSupabase();
  return unwrap(await sb.from('settings').select('*').eq('id', 1).single());
}

export async function updateSettings(patch) {
  const sb = await getSupabase();
  unwrap(await sb.from('settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1));
}
