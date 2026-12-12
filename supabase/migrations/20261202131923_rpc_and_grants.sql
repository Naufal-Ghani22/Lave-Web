-- Kolom yang boleh diubah admin langsung (terisi hanya lewat fungsi)
revoke update on public.slots from anon, authenticated;
grant update (kuota, aktif, jam_mulai, jam_selesai) on public.slots to authenticated;
alter table public.slots add constraint slots_terisi_le_kuota check (terisi <= kuota);

-- ============ PUBLIC RPC ============
create or replace function public.get_public_slots()
returns table (id uuid, tanggal date, jam_mulai time, jam_selesai time, sisa int)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  s public.settings;
begin
  perform public.ensure_slots();
  select * into s from public.settings where settings.id = 1;
  return query
    select sl.id, sl.tanggal, sl.jam_mulai, sl.jam_selesai, (sl.kuota - sl.terisi)::int
    from public.slots sl
    where sl.aktif
      and sl.terisi < sl.kuota
      and public.is_hari_buka(sl.tanggal)
      and (sl.tanggal + sl.jam_mulai) >= public.now_wib() + make_interval(hours => s.min_jam_sebelum_slot)
      and sl.tanggal <= public.now_wib()::date + 13
    order by sl.tanggal, sl.jam_mulai;
end;
$$;

create or replace function public.create_order(p jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  s public.settings;
  v_nama text := btrim(coalesce(p->>'nama', ''));
  v_wa text := regexp_replace(coalesce(p->>'whatsapp', ''), '\D', '', 'g');
  v_metode text := coalesce(p->>'metode', '');
  v_catatan text := nullif(btrim(coalesce(p->>'catatan', '')), '');
  v_alamat text := nullif(btrim(coalesce(p->>'alamat', '')), '');
  v_items jsonb := '[]'::jsonb;
  v_subtotal int := 0;
  v_pasang int := 0;
  v_area public.areas;
  v_slot public.slots;
  v_lat double precision;
  v_lng double precision;
  v_tgl date;
  v_diterima timestamp;
  v_kode text;
  v_ip text;
  v_ip_hash text;
  v_count int;
  r record;
begin
  if coalesce(p->>'website', '') <> '' then
    raise exception 'Permintaan ditolak.';
  end if;

  select * into s from public.settings where id = 1;

  -- Data pelanggan
  if char_length(v_nama) < 2 or char_length(v_nama) > 60 then
    raise exception 'Isi nama kamu (2–60 huruf).';
  end if;
  if v_wa like '0%' then
    v_wa := '62' || substr(v_wa, 2);
  elsif v_wa like '8%' then
    v_wa := '62' || v_wa;
  end if;
  if v_wa !~ '^628[0-9]{7,12}$' then
    raise exception 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.';
  end if;
  if v_catatan is not null and char_length(v_catatan) > 300 then
    raise exception 'Catatan maksimal 300 huruf.';
  end if;

  -- Batas pesanan (anti-spam)
  v_ip := btrim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1));
  if v_ip <> '' then
    v_ip_hash := encode(extensions.digest('lave:' || v_ip, 'sha256'), 'hex');
    select count(*) into v_count from public.orders
      where ip_hash = v_ip_hash and created_at > now() - interval '1 hour';
    if v_count >= 8 then
      raise exception 'Terlalu banyak pesanan dari perangkat ini. Coba lagi sebentar lagi.';
    end if;
  end if;
  select count(*) into v_count from public.orders
    where whatsapp = v_wa and status <> 'dibatalkan' and created_at > now() - interval '1 day';
  if v_count >= 3 then
    raise exception 'Nomor ini sudah membuat 3 pesanan hari ini. Chat kami di WhatsApp untuk pesanan tambahan.';
  end if;

  -- Item: harga & durasi diambil dari tabel layanan, bukan dari browser
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') = 0 then
    raise exception 'Pilih minimal satu layanan.';
  end if;
  if jsonb_array_length(p->'items') > 20 then
    raise exception 'Terlalu banyak item dalam satu pesanan.';
  end if;

  for r in
    select sv.id, sv.nama, sv.jenis, sv.harga, sv.durasi_hari, x.qty
    from (
      select (e->>'service_id')::uuid as sid, sum((e->>'qty')::int)::int as qty
      from jsonb_array_elements(p->'items') e
      group by 1
    ) x
    left join public.services sv on sv.id = x.sid and sv.aktif
  loop
    if r.id is null then
      raise exception 'Ada layanan yang sudah tidak tersedia. Muat ulang halaman.';
    end if;
    if r.qty < 1 or r.qty > 20 then
      raise exception 'Jumlah tiap layanan 1–20.';
    end if;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'service_id', r.id, 'nama', r.nama, 'jenis', r.jenis,
      'harga', r.harga, 'qty', r.qty, 'durasi_hari', r.durasi_hari));
    v_subtotal := v_subtotal + r.harga * r.qty;
    if r.jenis = 'utama' then
      v_pasang := v_pasang + r.qty;
    end if;
  end loop;

  if v_pasang = 0 then
    raise exception 'Pilih minimal satu treatment utama.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_items) i
    where i->>'jenis' = 'addon' and (i->>'qty')::int > v_pasang
  ) then
    raise exception 'Jumlah add-on tidak boleh lebih dari jumlah pasang sepatu.';
  end if;
  v_subtotal := greatest(v_subtotal, 0);

  -- Cara serah sepatu
  if v_metode = 'jemput_antar' then
    select * into v_area from public.areas
      where id = nullif(p->>'area_id', '')::uuid and aktif;
    if v_area.id is null then
      raise exception 'Pilih area penjemputan.';
    end if;
    if v_alamat is null or char_length(v_alamat) < 8 then
      raise exception 'Tulis alamat penjemputan dengan lengkap.';
    end if;
    if char_length(v_alamat) > 300 then
      raise exception 'Alamat maksimal 300 huruf.';
    end if;
    v_lat := nullif(p->>'lat', '')::double precision;
    v_lng := nullif(p->>'lng', '')::double precision;
    if v_lat is null or v_lng is null or v_lat not between -90 and 90 or v_lng not between -180 and 180 then
      v_lat := null;
      v_lng := null;
    end if;

    select * into v_slot from public.slots
      where id = nullif(p->>'slot_id', '')::uuid
      for update;
    if v_slot.id is null or not v_slot.aktif or not public.is_hari_buka(v_slot.tanggal) then
      raise exception 'Jadwal jemput itu sudah tidak tersedia. Pilih jadwal lain.';
    end if;
    if (v_slot.tanggal + v_slot.jam_mulai) < public.now_wib() + make_interval(hours => s.min_jam_sebelum_slot) then
      raise exception 'Jadwal jemput itu sudah terlalu dekat. Pilih jadwal lain.';
    end if;
    if v_slot.terisi >= v_slot.kuota then
      raise exception 'Jadwal jemput itu baru saja penuh. Pilih jadwal lain.';
    end if;
    update public.slots set terisi = terisi + 1 where id = v_slot.id;
    v_diterima := v_slot.tanggal + v_slot.jam_selesai;

  elsif v_metode = 'datang_sendiri' then
    v_tgl := nullif(p->>'tanggal_datang', '')::date;
    if v_tgl is null
       or v_tgl < public.now_wib()::date
       or v_tgl > public.now_wib()::date + 13
       or not public.is_hari_buka(v_tgl) then
      raise exception 'Pilih hari datang yang tersedia.';
    end if;
    if v_tgl = public.now_wib()::date and public.now_wib()::time >= s.jam_tutup then
      raise exception 'Outlet sudah tutup hari ini. Pilih hari lain.';
    end if;
    v_diterima := greatest(v_tgl + s.jam_buka, public.now_wib());
    v_alamat := null;
  else
    raise exception 'Pilih: dijemput atau antar sendiri.';
  end if;

  loop
    v_kode := public.buat_kode();
    exit when not exists (select 1 from public.orders where kode = v_kode);
  end loop;

  insert into public.orders (
    kode, nama, whatsapp, metode, area_id, area_nama, alamat, lat, lng,
    slot_jemput_id, tanggal_datang, items, subtotal, ongkir, total, catatan,
    siap_pada, riwayat, ip_hash
  ) values (
    v_kode, v_nama, v_wa, v_metode, v_area.id, v_area.nama, v_alamat, v_lat, v_lng,
    v_slot.id, v_tgl, v_items, v_subtotal, coalesce(v_area.ongkir, 0),
    v_subtotal + coalesce(v_area.ongkir, 0), v_catatan,
    public.hitung_siap(v_diterima, public.total_hari(v_items)),
    public.tambah_riwayat('[]'::jsonb, 'Pesanan dibuat'),
    v_ip_hash
  );

  return jsonb_build_object('kode', v_kode);
end;
$$;

create or replace function public.get_order(p_kode text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  k text := upper(regexp_replace(coalesce(p_kode, ''), '[^A-Za-z0-9]', '', 'g'));
  hasil jsonb;
begin
  if k like 'LS%' and char_length(k) = 10 then
    k := substr(k, 3);
  end if;
  if char_length(k) <> 8 then
    return null;
  end if;
  k := 'LS-' || substr(k, 1, 4) || '-' || substr(k, 5, 4);

  select jsonb_build_object(
    'kode', o.kode,
    'nama', split_part(o.nama, ' ', 1),
    'status', o.status,
    'siap_pada', o.siap_pada,
    'siap_diubah', o.siap_diubah,
    'metode', o.metode,
    'area', o.area_nama,
    'tanggal_datang', o.tanggal_datang,
    'jemput', case when sj.id is null then null else
      jsonb_build_object('tanggal', sj.tanggal, 'mulai', sj.jam_mulai, 'selesai', sj.jam_selesai) end,
    'antar', case when sa.id is null then null else
      jsonb_build_object('tanggal', sa.tanggal, 'mulai', sa.jam_mulai, 'selesai', sa.jam_selesai) end,
    'items', (select jsonb_agg(jsonb_build_object('nama', i->>'nama', 'qty', (i->>'qty')::int, 'jenis', i->>'jenis'))
              from jsonb_array_elements(o.items) i),
    'total', o.total,
    'created_at', o.created_at
  ) into hasil
  from public.orders o
  left join public.slots sj on sj.id = o.slot_jemput_id
  left join public.slots sa on sa.id = o.slot_antar_id
  where o.kode = k;

  return hasil;
end;
$$;

-- ============ ADMIN RPC ============
create or replace function public.admin_set_status(p_id uuid, p_status text, p_catatan text default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  o public.orders;
  v_siap timestamptz;
  v_teks text;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  select * into o from public.orders where id = p_id for update;
  if o.id is null then
    raise exception 'Pesanan tidak ditemukan.';
  end if;

  if not (
       (o.status = 'dijadwalkan' and p_status = 'dikerjakan')
    or (o.status = 'dikerjakan' and p_status = 'siap')
    or (o.status = 'siap' and p_status = 'selesai')
    or (o.status in ('dijadwalkan', 'dikerjakan', 'siap') and p_status = 'dibatalkan')
  ) then
    raise exception 'Status tidak bisa diubah dari % ke %.', o.status, p_status;
  end if;

  v_siap := o.siap_pada;
  if p_status = 'dikerjakan' then
    if not o.siap_diubah then
      v_siap := public.hitung_siap(public.now_wib(), public.total_hari(o.items));
    end if;
    v_teks := 'Sepatu diterima, mulai dikerjakan';
  elsif p_status = 'siap' then
    v_siap := now();
    v_teks := 'Sepatu siap';
  elsif p_status = 'selesai' then
    v_teks := 'Selesai, sepatu sudah diterima pelanggan';
  else
    if o.status = 'dijadwalkan' and o.slot_jemput_id is not null then
      update public.slots set terisi = greatest(terisi - 1, 0) where id = o.slot_jemput_id;
    end if;
    if o.slot_antar_id is not null then
      update public.slots set terisi = greatest(terisi - 1, 0) where id = o.slot_antar_id;
    end if;
    v_teks := 'Pesanan dibatalkan';
  end if;

  if nullif(btrim(coalesce(p_catatan, '')), '') is not null then
    v_teks := v_teks || ': ' || left(btrim(p_catatan), 200);
  end if;

  update public.orders set
    status = p_status,
    siap_pada = v_siap,
    riwayat = public.tambah_riwayat(riwayat, v_teks),
    updated_at = now()
  where id = p_id;
end;
$$;

create or replace function public.admin_set_siap(p_id uuid, p_siap timestamptz)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  o public.orders;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  select * into o from public.orders where id = p_id for update;
  if o.id is null then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if o.status not in ('dijadwalkan', 'dikerjakan') then
    raise exception 'Waktu siap hanya bisa diubah sebelum sepatu siap.';
  end if;
  if p_siap is null then
    raise exception 'Isi tanggal dan jam siap.';
  end if;

  update public.orders set
    siap_pada = p_siap,
    siap_diubah = true,
    riwayat = public.tambah_riwayat(riwayat,
      'Perkiraan siap diubah ke ' || to_char(p_siap at time zone 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI')),
    updated_at = now()
  where id = p_id;
end;
$$;

create or replace function public.admin_set_slot(p_id uuid, p_jenis text, p_slot uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  o public.orders;
  v_lama uuid;
  v_slot public.slots;
  v_siap timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  select * into o from public.orders where id = p_id for update;
  if o.id is null then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if o.metode <> 'jemput_antar' then
    raise exception 'Pesanan ini tidak memakai antar-jemput.';
  end if;

  if p_jenis = 'jemput' then
    if o.status <> 'dijadwalkan' then
      raise exception 'Jadwal jemput hanya bisa dipindah sebelum sepatu dijemput.';
    end if;
    if p_slot is null then
      raise exception 'Pilih jadwal jemput.';
    end if;
    v_lama := o.slot_jemput_id;
  elsif p_jenis = 'antar' then
    if o.status not in ('dikerjakan', 'siap') then
      raise exception 'Jadwal antar hanya bisa diatur saat sepatu dikerjakan atau sudah siap.';
    end if;
    v_lama := o.slot_antar_id;
  else
    raise exception 'Jenis jadwal tidak dikenal.';
  end if;

  if v_lama is not distinct from p_slot then
    return;
  end if;

  if p_slot is not null then
    select * into v_slot from public.slots where id = p_slot for update;
    if v_slot.id is null or not v_slot.aktif then
      raise exception 'Jadwal itu tidak tersedia.';
    end if;
    if v_slot.terisi >= v_slot.kuota then
      raise exception 'Jadwal itu sudah penuh. Tambah kuotanya di menu Jadwal.';
    end if;
    update public.slots set terisi = terisi + 1 where id = p_slot;
  end if;
  if v_lama is not null then
    update public.slots set terisi = greatest(terisi - 1, 0) where id = v_lama;
  end if;

  if p_jenis = 'jemput' then
    v_siap := o.siap_pada;
    if not o.siap_diubah then
      v_siap := public.hitung_siap(v_slot.tanggal + v_slot.jam_selesai, public.total_hari(o.items));
    end if;
    update public.orders set
      slot_jemput_id = p_slot,
      siap_pada = v_siap,
      riwayat = public.tambah_riwayat(riwayat,
        'Jadwal jemput dipindah ke ' || to_char(v_slot.tanggal, 'DD/MM/YYYY') || ' ' ||
        to_char(v_slot.jam_mulai, 'HH24:MI') || '–' || to_char(v_slot.jam_selesai, 'HH24:MI')),
      updated_at = now()
    where id = p_id;
  else
    update public.orders set
      slot_antar_id = p_slot,
      riwayat = public.tambah_riwayat(riwayat, case when p_slot is null then 'Jadwal antar dihapus' else
        'Jadwal antar: ' || to_char(v_slot.tanggal, 'DD/MM/YYYY') || ' ' ||
        to_char(v_slot.jam_mulai, 'HH24:MI') || '–' || to_char(v_slot.jam_selesai, 'HH24:MI') end),
      updated_at = now()
    where id = p_id;
  end if;
end;
$$;

-- Terapkan ulang pola mingguan ke slot mendatang yang belum dipakai & belum diubah admin
create or replace function public.admin_apply_templates()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  delete from public.slots sl
  where sl.dari_pola
    and sl.aktif
    and sl.terisi = 0
    and sl.tanggal >= public.now_wib()::date
    and not exists (
      select 1 from public.orders o
      where o.slot_jemput_id = sl.id or o.slot_antar_id = sl.id
    );
  perform public.ensure_slots();
end;
$$;

create or replace function public.admin_ensure_slots()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  perform public.ensure_slots();
end;
$$;

-- ============ HAK EKSEKUSI ============
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_public_slots() to anon, authenticated;
grant execute on function public.create_order(jsonb) to anon, authenticated;
grant execute on function public.get_order(text) to anon, authenticated;
grant execute on function public.admin_set_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_siap(uuid, timestamptz) to authenticated;
grant execute on function public.admin_set_slot(uuid, text, uuid) to authenticated;
grant execute on function public.admin_apply_templates() to authenticated;
grant execute on function public.admin_ensure_slots() to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
