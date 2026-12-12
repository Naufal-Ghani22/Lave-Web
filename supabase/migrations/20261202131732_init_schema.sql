-- ============ TABLES ============
create table public.admins (
  email text primary key
);

create table public.settings (
  id smallint primary key default 1 check (id = 1),
  outlet_nama text not null default 'Lave Streat',
  outlet_alamat text not null default '',
  outlet_lat double precision,
  outlet_lng double precision,
  whatsapp text not null default '',
  instagram text not null default '',
  jam_buka time not null default '09:00',
  jam_tutup time not null default '18:00',
  hari_libur smallint[] not null default '{}',      -- 0=Minggu ... 6=Sabtu, tutup tiap minggu
  tanggal_libur date[] not null default '{}',        -- tanggal tutup khusus
  min_jam_sebelum_slot smallint not null default 2 check (min_jam_sebelum_slot between 0 and 48),
  hero_judul text not null default '',
  hero_sub text not null default '',
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 2 and 60),
  deskripsi text not null default '',
  jenis text not null check (jenis in ('utama','addon')),
  harga integer not null check (harga between -1000000 and 10000000),
  durasi_hari smallint not null default 0 check (durasi_hari between 0 and 30),
  foto text,
  urutan smallint not null default 0,
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(nama) between 2 and 40),
  ongkir integer not null default 0 check (ongkir between 0 and 1000000),
  urutan smallint not null default 0,
  aktif boolean not null default true
);

create table public.slot_templates (
  id uuid primary key default gen_random_uuid(),
  hari smallint not null check (hari between 0 and 6),
  jam_mulai time not null,
  jam_selesai time not null,
  kuota smallint not null default 3 check (kuota between 1 and 100),
  aktif boolean not null default true,
  check (jam_selesai > jam_mulai)
);

create table public.slots (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null,
  jam_mulai time not null,
  jam_selesai time not null,
  kuota smallint not null default 3 check (kuota between 0 and 100),
  terisi smallint not null default 0 check (terisi >= 0),
  aktif boolean not null default true,
  dari_pola boolean not null default false,
  unique (tanggal, jam_mulai),
  check (jam_selesai > jam_mulai)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  whatsapp text not null,
  metode text not null check (metode in ('jemput_antar','datang_sendiri')),
  area_id uuid references public.areas(id),
  area_nama text,
  alamat text,
  lat double precision,
  lng double precision,
  slot_jemput_id uuid references public.slots(id),
  slot_antar_id uuid references public.slots(id),
  tanggal_datang date,
  items jsonb not null,
  subtotal integer not null,
  ongkir integer not null default 0,
  total integer not null,
  catatan text,
  siap_pada timestamptz not null,
  siap_diubah boolean not null default false,
  status text not null default 'dijadwalkan'
    check (status in ('dijadwalkan','dikerjakan','siap','selesai','dibatalkan')),
  riwayat jsonb not null default '[]',
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_status_idx on public.orders (status, siap_pada);
create index orders_created_idx on public.orders (created_at desc);
create index orders_wa_idx on public.orders (whatsapp, created_at);
create index orders_ip_idx on public.orders (ip_hash, created_at);
create index orders_slot_jemput_idx on public.orders (slot_jemput_id);
create index orders_slot_antar_idx on public.orders (slot_antar_id);
create index orders_area_idx on public.orders (area_id);
create index slots_tanggal_idx on public.slots (tanggal);

-- ============ HELPERS ============
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.now_wib()
returns timestamp
language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Jakarta'); $$;

create or replace function public.is_hari_buka(p_tanggal date)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not (
    extract(dow from p_tanggal)::smallint = any (s.hari_libur)
    or p_tanggal = any (s.tanggal_libur)
  )
  from public.settings s where s.id = 1;
$$;

-- Perkiraan siap: waktu diterima (WIB, naive) + N hari buka, lalu dijepit ke jam operasional
-- dan dibulatkan ke atas ke jam penuh. Hari libur tidak dihitung.
-- Logika yang sama disalin di src/lib/estimate.js untuk pratinjau di form.
create or replace function public.hitung_siap(p_diterima timestamp, p_hari int)
returns timestamptz
language plpgsql stable security definer set search_path = ''
as $$
declare
  s public.settings;
  t timestamp := p_diterima;
  sisa int := greatest(coalesce(p_hari, 0), 0);
  guard int := 0;
begin
  select * into s from public.settings where id = 1;

  -- maju per hari, lewati hari libur
  while sisa > 0 and guard < 120 loop
    t := t + interval '1 day';
    guard := guard + 1;
    if public.is_hari_buka(t::date) then
      sisa := sisa - 1;
    end if;
  end loop;

  -- bulatkan ke atas ke jam penuh
  if date_trunc('hour', t) <> t then
    t := date_trunc('hour', t) + interval '1 hour';
  end if;

  -- jepit ke jam operasional
  guard := 0;
  loop
    guard := guard + 1;
    exit when guard > 60;
    if not public.is_hari_buka(t::date) then
      t := t::date + interval '1 day' + s.jam_buka;
      continue;
    end if;
    if t::time < s.jam_buka then
      t := t::date + s.jam_buka;
    elsif t::time > s.jam_tutup then
      t := t::date + interval '1 day' + s.jam_buka;
      continue;
    end if;
    exit;
  end loop;

  return t at time zone 'Asia/Jakarta';
end;
$$;

create or replace function public.total_hari(p_items jsonb)
returns int
language sql immutable set search_path = ''
as $$
  select coalesce(max((i->>'durasi_hari')::int) filter (where i->>'jenis' = 'utama'), 0)
       + coalesce(max((i->>'durasi_hari')::int) filter (where i->>'jenis' = 'addon'), 0)
  from jsonb_array_elements(p_items) i;
$$;

create or replace function public.buat_kode()
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  alfabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  k text := '';
  i int;
begin
  for i in 0..7 loop
    k := k || substr(alfabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return 'LS-' || substr(k, 1, 4) || '-' || substr(k, 5, 4);
end;
$$;

-- Turunkan pola mingguan menjadi slot konkret untuk 14 hari ke depan.
create or replace function public.ensure_slots()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
begin
  insert into public.slots (tanggal, jam_mulai, jam_selesai, kuota, aktif, dari_pola)
  select d::date, t.jam_mulai, t.jam_selesai, t.kuota, true, true
  from generate_series(hari_ini, hari_ini + 13, interval '1 day') d
  join public.slot_templates t
    on t.aktif and t.hari = extract(dow from d)::smallint
  where public.is_hari_buka(d::date)
  on conflict (tanggal, jam_mulai) do nothing;
end;
$$;

create or replace function public.tambah_riwayat(p_riwayat jsonb, p_teks text)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(p_riwayat, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'at', now(),
    'teks', p_teks,
    'oleh', coalesce(auth.jwt() ->> 'email', 'pelanggan')
  ));
$$;

-- ============ RLS ============
alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.services enable row level security;
alter table public.areas enable row level security;
alter table public.slot_templates enable row level security;
alter table public.slots enable row level security;
alter table public.orders enable row level security;

create policy admins_self_read on public.admins for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

create policy settings_public_read on public.settings for select to anon, authenticated using (true);
create policy settings_admin_update on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy services_public_read on public.services for select to anon, authenticated
  using (aktif or public.is_admin());
create policy services_admin_insert on public.services for insert to authenticated with check (public.is_admin());
create policy services_admin_update on public.services for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy areas_public_read on public.areas for select to anon, authenticated
  using (aktif or public.is_admin());
create policy areas_admin_insert on public.areas for insert to authenticated with check (public.is_admin());
create policy areas_admin_update on public.areas for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy areas_admin_delete on public.areas for delete to authenticated using (public.is_admin());

create policy templates_admin_all on public.slot_templates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy slots_admin_read on public.slots for select to authenticated using (public.is_admin());
create policy slots_admin_insert on public.slots for insert to authenticated
  with check (public.is_admin() and terisi = 0);
create policy slots_admin_update on public.slots for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy orders_admin_read on public.orders for select to authenticated using (public.is_admin());

-- Kolom 'terisi' hanya boleh diubah lewat fungsi (diperketat di migrasi berikutnya)
revoke update (terisi) on public.slots from authenticated, anon;
-- Pelanggan tidak menyentuh tabel order secara langsung
revoke insert, update, delete on public.orders from anon, authenticated;
