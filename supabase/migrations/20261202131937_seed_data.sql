-- Email admin TIDAK disimpan di repo. Tambahkan lewat SQL editor Supabase:
--   insert into public.admins (email) values ('email-admin@contoh.com');
-- lalu buat user dengan email yang sama di Authentication > Users.

insert into public.settings (id, outlet_nama, outlet_alamat, outlet_lat, outlet_lng, whatsapp, instagram,
  jam_buka, jam_tutup, hero_judul, hero_sub)
values (1, 'Lave Streat', 'Perumahan Jl. Pd. Jati No.2 BM 55, Sidoarjo, Jawa Timur', -7.4338, 112.7214,
  '6285128024120', 'lave_streat', '09:00', '18:00',
  'Sepatu kotor? Kami jemput, kamu tinggal tunggu.',
  'Cuci sepatu Sidoarjo–Surabaya. Pesan dalam satu menit dan langsung tahu kapan sepatumu siap.');

-- Harga dari PRICELIST v4 (folder LAVE SNEAKERS/03 PRICELIST). Durasi adalah perkiraan awal.
insert into public.services (nama, deskripsi, jenis, harga, durasi_hari, foto, urutan) values
  ('Easy Clean',   'Outsole + midsole',                   'utama', 15000, 1, '/services/shoe-cleaner.jpg', 1),
  ('Medium Clean', 'Outsole + midsole + upper',           'utama', 20000, 2, '/services/medium-clean.jpg', 2),
  ('Deep Clean',   'Outsole + midsole + upper + insole',  'utama', 25000, 3, '/services/deep-clean.jpg',   3),
  ('White Clean',       'Untuk sepatu putih',             'addon', 15000, 0, null, 10),
  ('Leather Clean',     'Untuk bahan kulit',              'addon', 20000, 0, null, 11),
  ('Suede Clean',       'Untuk bahan suede',              'addon', 25000, 1, null, 12),
  ('Unyellowing Treat', 'Menghilangkan sol yang menguning','addon', 25000, 1, null, 13),
  ('Boots Clean',       'Untuk sepatu boots',             'addon', 25000, 1, null, 14),
  ('Kids Shoes',        'Sepatu anak, lebih murah',       'addon', -5000, 0, null, 15);

insert into public.areas (nama, ongkir, urutan) values
  ('Sidoarjo', 5000, 1),
  ('Surabaya', 10000, 2);

-- Pola awal: setiap hari, jemput/antar 10.00–12.00 dan 15.00–17.00, kuota 4
insert into public.slot_templates (hari, jam_mulai, jam_selesai, kuota)
select h, j.mulai, j.selesai, 4
from generate_series(0, 6) h
cross join (values ('10:00'::time, '12:00'::time), ('15:00'::time, '17:00'::time)) as j(mulai, selesai);
