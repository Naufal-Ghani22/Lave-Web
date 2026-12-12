<p align="center">
  <img src="public/logo.png" alt="Logo Lave Streat (L.A.V.E Treatment)" width="200" />
</p>

<h1 align="center">Lave Streat</h1>

<p align="center">
  Website pemesanan cuci sepatu <strong>L.A.V.E Treatment</strong> area Sidoarjo–Surabaya. Pelanggan pesan dalam satu menit dan langsung tahu kapan sepatunya siap.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-2F6FED?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/Vite-6-2F6FED?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-0A3D66?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%7C_Auth-1E9E6B?logo=supabase&logoColor=white" alt="Supabase" />
</p>

---

## Cara kerja

**Pelanggan** (tanpa akun)
1. Buka `/pesan`, pilih treatment dan jumlah pasang (add-on opsional).
2. Pilih **Dijemput & diantar balik** (pilih area, jadwal jemput, alamat) atau **Saya antar & ambil sendiri** (pilih hari datang).
3. Isi nama dan WhatsApp, lalu tekan Pesan.
4. Pelanggan mendapat link `/cek/LS-XXXX-XXXX` yang menampilkan **tanggal dan jam sepatu siap**.

**Admin** (`/admin`)
- **Hari Ini**: jemput, datang, harus siap, terlambat, dan antar hari ini, masing-masing dengan tombol satu ketukan.
- **Pesanan**: daftar dan detail pesanan, ubah waktu siap, pindah jadwal, kirim link cek ke WA pelanggan.
- **Jadwal**: buka atau tutup slot kurir per tanggal, atur kuota, dan pola mingguan.
- **Layanan**: harga, durasi, add-on, ongkir per area.
- **Pengaturan**: jam buka, hari libur, kontak, teks halaman depan, ganti password.

Status pesanan: `Dijadwalkan → Dikerjakan → Siap → Selesai` (atau `Dibatalkan`). Detail lengkap ada di [`prd-lavestreat-v2.md`](prd-lavestreat-v2.md).

## Tech Stack

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router |
| Data & logika server | Supabase (Postgres + RLS + fungsi RPC) |
| Login admin | Supabase Auth (email + password) |
| Hosting | Statis (Cloudflare Workers Assets via `wrangler.json`, atau host statis lain) |

Harga, kuota slot, perkiraan siap, dan perubahan status dihitung di database (`supabase/migrations/`), bukan di browser.

## Memulai

```bash
npm install
cp .env.example .env   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY
                       # saat build produksi isi juga VITE_SITE_URL (untuk pratinjau link di WhatsApp)
npm run dev            # http://localhost:3000
```

Database baru: jalankan file di `supabase/migrations/` secara berurutan (lewat SQL editor Supabase atau `supabase db push`), lalu tambahkan email admin ke tabel `admins` dan buat user dengan email yang sama di Authentication.

Build produksi: `npm run build` (hasil di `dist/`).

## Struktur

```
src/
├── components/   # komponen shared (common/, layout/, admin/)
├── context/      # data publik, login admin, toast
├── lib/          # api.js (semua akses Supabase), format, estimasi siap, status
└── pages/
    ├── public/   # beranda, pesan, cek pesanan
    └── admin/    # hari ini, pesanan, jadwal, layanan, pengaturan
supabase/migrations/  # skema, fungsi, aturan akses, data awal
public/hasil/         # foto hasil kerja (dari folder LAVE SNEAKERS)
```

## Contributors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Naufal-Ghani22">
        <img src="https://github.com/Naufal-Ghani22.png" width="80" alt="Naufal Ghani" /><br />
        <sub><b>Naufal Ghani</b></sub>
      </a>
    </td>
  </tr>
</table>
