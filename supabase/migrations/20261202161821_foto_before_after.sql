-- Foto before/after per pesanan.
-- File disimpan di Storage bucket "foto-pesanan" (publik, nama file acak di folder <order_id>/),
-- datanya di tabel order_photos. Semua foto punya waktu hapus (hapus_pada):
--   * 3 hari setelah foto "after" terakhir diunggah (foto before ikut jadwal yang sama),
--   * atau 3 hari setelah pesanan selesai/dibatalkan, mana yang lebih dulu,
--   * paling lama 14 hari sejak diunggah (batas aman kalau pesanan terlupa).
-- Foto yang lewat waktunya langsung tidak ditampilkan. File + barisnya dihapus permanen oleh
-- Edge Function "hapus-foto-kedaluwarsa" yang dipanggil pg_cron setiap jam.

-- ========== Tabel ==========
create table public.order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  jenis text not null check (jenis in ('before', 'after')),
  path text not null unique,
  created_at timestamptz not null default now(),
  hapus_pada timestamptz not null
);
create index order_photos_order_idx on public.order_photos (order_id);
create index order_photos_hapus_idx on public.order_photos (hapus_pada);

alter table public.order_photos enable row level security;
revoke all on public.order_photos from anon;
revoke insert, update, delete on public.order_photos from authenticated;
create policy "Admin melihat foto pesanan" on public.order_photos
  for select to authenticated using (public.is_admin());

-- Satu tempat untuk mengubah lama simpan foto
create or replace function public.lama_simpan_foto()
returns interval
language sql immutable set search_path = ''
as $$ select interval '3 days' $$;

-- ========== Storage ==========
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-pesanan', 'foto-pesanan', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Hanya admin yang boleh mengunggah. Tidak ada policy select/list: publik hanya bisa membuka
-- file lewat URL lengkap (nama acak), tidak bisa melihat daftar isi bucket.
create policy "Admin unggah foto pesanan" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'foto-pesanan' and public.is_admin());

-- ========== RPC admin ==========
create or replace function public.admin_tambah_foto(p_order uuid, p_jenis text, p_path text)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_status text;
  v_hapus timestamptz;
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  if p_jenis not in ('before', 'after') then
    raise exception 'Jenis foto tidak dikenal.';
  end if;
  select o.status into v_status from public.orders o where o.id = p_order;
  if not found then
    raise exception 'Pesanan tidak ditemukan.';
  end if;
  if p_path is null or p_path not like p_order::text || '/%' or position('..' in p_path) > 0 then
    raise exception 'Lokasi foto tidak valid.';
  end if;
  if not exists (select 1 from storage.objects so where so.bucket_id = 'foto-pesanan' and so.name = p_path) then
    raise exception 'Foto belum terunggah. Coba lagi.';
  end if;

  -- Foto lama dengan jenis yang sama langsung kedaluwarsa (tidak tampil, lalu dibersihkan job)
  update public.order_photos f set hapus_pada = now()
   where f.order_id = p_order and f.jenis = p_jenis and f.hapus_pada > now();

  if p_jenis = 'after' then
    -- Hitungan 3 hari dimulai dari foto after; foto before ikut jadwal yang sama
    v_hapus := now() + public.lama_simpan_foto();
    update public.order_photos f set hapus_pada = v_hapus
     where f.order_id = p_order and f.hapus_pada > now();
  else
    v_hapus := now() + interval '14 days';
    select least(v_hapus, min(f.hapus_pada)) into v_hapus
      from public.order_photos f
     where f.order_id = p_order and f.jenis = 'after' and f.hapus_pada > now();
    v_hapus := coalesce(v_hapus, now() + interval '14 days');
  end if;

  if v_status in ('selesai', 'dibatalkan') then
    v_hapus := least(v_hapus, now() + public.lama_simpan_foto());
  end if;

  insert into public.order_photos (order_id, jenis, path, hapus_pada)
  values (p_order, p_jenis, p_path, v_hapus)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'hapus_pada', v_hapus);
end;
$$;

create or replace function public.admin_hapus_foto(p_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.';
  end if;
  update public.order_photos f set hapus_pada = now()
   where f.id = p_id and f.hapus_pada > now();
  if not found then
    raise exception 'Foto tidak ditemukan atau sudah dihapus.';
  end if;
end;
$$;

-- ========== Ikut status pesanan ==========
create or replace function public.foto_ikut_status()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status in ('selesai', 'dibatalkan') and new.status is distinct from old.status then
    update public.order_photos f
       set hapus_pada = least(f.hapus_pada, now() + public.lama_simpan_foto())
     where f.order_id = new.id and f.hapus_pada > now();
  end if;
  return new;
end;
$$;

create trigger orders_foto_ikut_status
  after update of status on public.orders
  for each row execute function public.foto_ikut_status();

-- ========== Untuk job pembersih (hanya service_role) ==========
-- File di bucket yang tidak punya baris data (misal unggahan yang gagal disimpan), umur > 1 hari
create or replace function public.foto_yatim(p_batas int default 200)
returns setof text
language sql stable security definer set search_path = ''
as $$
  select so.name
    from storage.objects so
   where so.bucket_id = 'foto-pesanan'
     and so.created_at < now() - interval '1 day'
     and not exists (select 1 from public.order_photos f where f.path = so.name)
   limit p_batas
$$;

-- ========== get_order: tambah foto yang masih berlaku ==========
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
    'created_at', o.created_at,
    'foto', (select jsonb_object_agg(f.jenis, jsonb_build_object('path', f.path, 'hapus_pada', f.hapus_pada))
               from (select distinct on (p.jenis) p.jenis, p.path, p.hapus_pada
                       from public.order_photos p
                      where p.order_id = o.id and p.hapus_pada > now()
                      order by p.jenis, p.created_at desc) f)
  ) into hasil
  from public.orders o
  left join public.slots sj on sj.id = o.slot_jemput_id
  left join public.slots sa on sa.id = o.slot_antar_id
  where o.kode = k;

  return hasil;
end;
$$;

-- ========== Hak akses fungsi ==========
revoke execute on function public.lama_simpan_foto() from public, anon, authenticated;
revoke execute on function public.admin_tambah_foto(uuid, text, text) from public, anon;
revoke execute on function public.admin_hapus_foto(uuid) from public, anon;
revoke execute on function public.foto_ikut_status() from public, anon, authenticated;
revoke execute on function public.foto_yatim(int) from public, anon, authenticated;
grant execute on function public.admin_tambah_foto(uuid, text, text) to authenticated;
grant execute on function public.admin_hapus_foto(uuid) to authenticated;
grant execute on function public.foto_yatim(int) to service_role;
grant execute on function public.get_order(text) to anon, authenticated;

-- ========== Jadwal pembersihan: setiap jam menit ke-17 ==========
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select cron.schedule(
  'hapus-foto-kedaluwarsa',
  '17 * * * *',
  $$
  select net.http_post(
    url := 'https://jzrclaqunwklgztgtgxg.supabase.co/functions/v1/hapus-foto-kedaluwarsa',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000
  );
  $$
);
