# AGENTS.md — Lave Streat

Instruksi ini untuk AI coding agent (Claude Code, Cursor, dll.) yang mengerjakan repo ini. Baca dulu sebelum menulis kode. Requirement yang berlaku ada di `prd-lavestreat-v2.md` (versi sederhana, berbasis jadwal). `prd-lavestreat.md` (v1) hanya arsip. Gaya visual ada di `design-brief-lavestreat.md` dan `style-reference-lavestreat.md`.

## Ringkasan Proyek
Website pemesanan cuci sepatu **Lave Streat** (L.A.V.E Treatment), area Sidoarjo–Surabaya. Fokusnya satu: pelanggan pesan secepat mungkin dan bisa melihat **tanggal & jam sepatu siap**.
1. **Publik** (tanpa akun): beranda satu halaman, form pesan `/pesan` (3 langkah dengan progress bar: Sepatu → Jadwal → Kontak; langkah aktif ada di URL `?langkah=` supaya tombol back HP mundur satu langkah), halaman cek pesanan `/cek/:kode`.
2. **Admin** (`/admin`, login email + password): Hari Ini, Pesanan, Jadwal kurir, Layanan & ongkir, Pengaturan.

## Stack
- **Frontend:** React 18 (Vite, SPA), Tailwind CSS, React Router, ikon `lucide-react`.
- **Backend/data:** Supabase. Postgres + Row Level Security + fungsi RPC (`security definer`). Login admin via Supabase Auth. Skema lengkap di `supabase/migrations/`; setiap perubahan skema wajib ditambahkan sebagai file migrasi baru di folder itu.
- **Hosting:** statis (`dist/`). `wrangler.json` untuk Cloudflare Workers Assets, header keamanan & cache di `public/_headers`.
- **Performa publik:** halaman publik memanggil REST/RPC Supabase dengan `fetch` biasa (di `src/lib/api.js`), bukan supabase-js. supabase-js (±60 KB gzip) hanya dimuat di admin lewat `getSupabase()`. Jangan impor `@supabase/supabase-js` secara statis. Data publik disimpan di localStorage (`lave_publik_v1`) agar kunjungan ulang langsung tampil.
- **Gambar di `public/`:** perkecil dulu sebelum ditaruh (foto layanan maks 640px, foto hasil 480px, JPEG kualitas ±80).
- **Dokumentasi pengerjaan** (section "Dari workshop kami") memakai foto asli sebelum & sesudah di `public/dokumentasi/{slug}-sebelum.jpg` / `-sesudah.jpg` (360×480), didaftarkan di `DOKUMENTASI` pada `HomePage.jsx`. Jangan tampilkan nama pelanggan, dan jangan pakai foto hasil AI/stok sebagai dokumentasi (foto lama `about-*`, `specialist.jpg`, `team/` bukan foto asli). Di harga, treatment Deep Clean disorot sebagai "Paling lengkap".
- Tidak ada lagi Firebase, Cloudinary, Leaflet/OSRM, atau reCAPTCHA. Jangan menambahkannya kembali tanpa diminta.

## Aturan Bisnis Wajib
- **Logika sensitif ada di database, bukan di browser.** Harga, ongkir, total, kuota slot, perkiraan siap (`hitung_siap`), kode pesanan, dan perubahan status hanya dihitung di fungsi SQL (`create_order`, `admin_set_status`, `admin_set_siap`, `admin_set_slot`). `src/lib/estimate.js` hanya pratinjau dan harus tetap sama dengan `public.hitung_siap`.
- Publik tidak bisa membaca atau menulis tabel `orders` langsung. Publik hanya: baca `settings`, `services`/`areas` yang aktif, panggil `get_public_slots`, `create_order`, `get_order(kode)`. `get_order` hanya mengembalikan data terbatas (nama depan, status, jadwal, item, total), tanpa alamat atau nomor WA.
- Admin = email yang ada di tabel `admins` (dicek oleh `public.is_admin()`). Setiap fungsi admin wajib mengecek `is_admin()` di dalamnya.
- **Snapshot item** (nama, harga, durasi) disimpan di `orders.items` saat pesanan dibuat. Perubahan harga master tidak mengubah pesanan lama.
- **Layanan tidak dihapus**, hanya dinonaktifkan (`aktif: false`).
- Harga & ongkir disimpan sebagai integer Rupiah. Add-on boleh minus (potongan, misal Kids Shoes). Qty 1–20; jumlah tiap add-on tidak boleh melebihi jumlah pasang treatment utama.
- Minimal satu **treatment utama** per pesanan.
- Metode hanya dua: `jemput_antar` (wajib area, slot jemput, alamat teks; koordinat opsional) atau `datang_sendiri` (wajib hari datang).
- **Slot kurir** dibuka admin (pola mingguan → slot konkret 14 hari ke depan, bisa dibuka/tutup/ubah kuota per tanggal). Pelanggan hanya memilih slot **jemput**; slot **antar** hanya diatur admin. Kuota dijaga dengan `select ... for update` di fungsi SQL.
- **Status:** `dijadwalkan → dikerjakan → siap → selesai`, atau `dibatalkan` dari status mana pun sebelum `selesai`. Tidak boleh loncat tahap. Setiap perubahan dicatat di `orders.riwayat`.
- Semua waktu disimpan UTC dan ditampilkan dalam WIB (Asia/Jakarta).
- Anti-spam form publik: honeypot `website`, batas 3 pesanan/nomor WA/hari, dan 8 pesanan/IP/jam (di `create_order`). Captcha belum dipasang; jika ditambahkan, verifikasinya wajib di server.
- **Foto before/after** per pesanan: file di Storage bucket `foto-pesanan` (publik, nama acak), data di `order_photos`. Diunggah admin lewat `admin_tambah_foto` (foto diperkecil di browser, `src/lib/foto.js`). Dihapus otomatis 3 hari setelah foto after diunggah atau pesanan selesai/dibatalkan (maks 14 hari); file + baris dihapus Edge Function `hapus-foto-kedaluwarsa` (kode di `supabase/functions/`) yang dipanggil pg_cron tiap jam. Jangan hapus file lewat SQL langsung.
- Konten yang bisa diedit admin (teks hero, kontak, jam buka, libur) diambil dari tabel `settings`, bukan di-hardcode.

## Mobile
Mayoritas pelanggan dan admin memakai HP. Uji di lebar 360px dan 320px: tidak boleh ada scroll horizontal, target sentuh minimal ±40px, kolom isian 16px di HP (aturan global di `src/index.css` mencegah auto-zoom iPhone), elemen fixed di bawah memakai `env(safe-area-inset-bottom)`. Pilihan tanggal untuk pelanggan memakai `CalendarMonth`, bukan daftar chip. Opsi lain di form pelanggan (cara serah, area, jam jemput) memakai `Pilihan` di dalam grid 2 kolom supaya lebar & tingginya seragam.

## Design System (Tailwind)
Landing page = energik, hangat, dipercaya (tema air/bersih). Hero & galeri memakai latar gradasi gelap (kelas `.latar-gelap` di `src/index.css`, tanpa garis/pola). Di hero, foto tangan memegang sepatu (`public/brand/sepatu-480/800.webp`) berukuran besar dan selalu paling depan: menyembul dari kartu terang yang menyatu dengan section di bawahnya, dan kartu kecil berisi info nyata (harga mulai & ongkir dari database) berada di belakangnya. Motif "titik + garis" (`ProgressSteps`) dipakai berulang: form pesan, cek pesanan, kartu status di hero, langkah "Pesan dalam satu menit". Maskot ombak + sepatu (`public/brand/mascot.png`) dipakai sebagai stiker di kartu "Sudah pesan?". Animasi otomatis hanya urutan muncul di hero (`.muncul`), kartu mengambang (`.melayang`), dan gelembung busa sabun yang terus naik di lapisan paling belakang hero (`GelembungBusa.jsx`, kelas `.gelembung`/`.busa-*`, gambar `public/brand/busa/{film-a,film-b,kilau}.webp`; warna selaputnya dari brand.200, brand.600, accent.gold, success). Ketiganya mati saat reduced motion. Admin panel = fungsional dan tenang. Jangan pakai warna di luar palet berikut kecuali `danger` dan `success`:

```
brand.light = #EAF7FE   (page background)
brand.100   = #BEE7FA   (surface alt)
brand.200   = #8ED1F0   (border, secondary)
brand.600   = #2F6FED   (primary action)
brand.900   = #0A3D66   (dark section, heading text)
accent.gold = #FDB813   (aksen kecil & jarang, mis. CTA utama di hero)
sand.100    = #EFE7D8   (surface hangat)
danger      = #D8402C
success     = #1E9E6B
```

Font yang dipakai saat ini: Poppins (headline & UI). Komponen shared ada di `src/components/common/` (Button, Input, Card, Badge, Modal (bottom sheet di HP), Controls: Stepper, Chip, Pilihan (kartu pilihan dengan tanda bulat, untuk opsi pelanggan), Toggle, Spinner, ProgressSteps (titik di atas garis, maks 4 langkah), CalendarMonth (kalender kotak sebulan, minggu mulai Senin)). Kalau butuh varian baru, tambahkan di sana, jangan inline sekali pakai.

## Struktur Data (Supabase, schema `public`)
- `settings` (1 baris, id=1): outlet, kontak, `jam_buka`/`jam_tutup`, `hari_libur` (0=Minggu..6), `tanggal_libur`, `min_jam_sebelum_slot`, teks hero.
- `services`: `jenis` (`utama`/`addon`), `harga`, `durasi_hari`, `foto`, `urutan`, `aktif`.
- `areas`: area antar-jemput + `ongkir` (sekali bayar untuk jemput & antar balik).
- `slot_templates` (pola mingguan) dan `slots` (slot konkret: `tanggal`, jam, `kuota`, `terisi`, `aktif`, `dari_pola`).
- `orders`: `kode` (LS-XXXX-XXXX), pelanggan, `metode`, alamat, `slot_jemput_id`, `slot_antar_id`, `tanggal_datang`, `items` (snapshot), `subtotal`, `ongkir`, `total`, `siap_pada`, `siap_diubah`, `status`, `riwayat`.
- `admins`: daftar email admin.

## Konvensi Kode
- Semua akses Supabase lewat `src/lib/api.js`. Komponen UI tidak memanggil `supabase` langsung.
- Halaman publik di `src/pages/public/`, admin di `src/pages/admin/`, komponen khusus admin di `src/components/admin/`.
- Format tanggal/uang/WA di `src/lib/format.js`; label status di `src/lib/status.js`.
- Nama variabel/komponen boleh Indonesia atau Inggris, teks yang tampil ke user wajib Bahasa Indonesia yang singkat dan ramah ("kamu").

## Yang TIDAK Boleh Dikerjakan Tanpa Konfirmasi
- Payment gateway / pembayaran online (pembayaran tetap saat serah terima).
- Tracking kurir real-time.
- Akun/login pelanggan.
- Mengubah alur status pesanan atau menambah langkah di form pemesanan.
- Mengubah palet warna, font, atau layout dasar.
- Fitur di luar PRD v2 (penjualan sabun, testimoni, multi-cabang, notifikasi WA otomatis).
