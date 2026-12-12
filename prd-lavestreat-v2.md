# PRD v2: Lave Streat (Pemesanan Cuci Sepatu Berbasis Jadwal)
**Versi:** 2, draft usulan untuk menggantikan `prd-lavestreat.md` (v1) setelah disetujui pemilik
**Tanggal:** 2 Desember 2026
**Stack:** tetap sama dengan v1 (React + Vite + Tailwind, Firebase Auth/Firestore/Cloud Functions, Cloudinary, Leaflet)
**Auth:** login hanya untuk admin. Pelanggan tanpa akun.
**Area layanan:** Sidoarjo, Surabaya, dan sekitarnya

> **Catatan implementasi (2 Des 2026), berbeda dari draft di bawah:**
> - Backend memakai **Supabase** (Postgres + RLS + fungsi SQL), bukan Firebase/Cloud Functions. Nama fungsi: `create_order`, `get_order`, `get_public_slots`, `admin_set_status`, `admin_set_siap`, `admin_set_slot`, `admin_apply_templates`.
> - Durasi layanan dalam **hari** (`durasi_hari`), bukan jam kerja. Perkiraan siap = waktu diterima + (durasi treatment utama terlama + durasi add-on terlama) hari buka, lalu disesuaikan ke jam buka.
> - Satu jenis slot ("slot kurir") dipakai bersama untuk jemput dan antar.
> - Harga dari pricelist v4: treatment utama + add-on per pasang + ongkir per area (Sidoarjo, Surabaya).
> - Captcha belum dipasang. Penggantinya: honeypot, batas 3 pesanan per nomor WA per hari, dan 8 pesanan per IP per jam.

---

## 1. Kenapa Ada v2

Versi 1 mencoba menjadi company profile, toko sabun, CMS, dan sistem order sekaligus. Akibatnya:

- Form order panjang. Pelanggan harus memilih kategori, metode (4 istilah berbeda: dijemput, antar sendiri, dikirim, ambil), slot kasar pagi/siang/sore, pin peta, lalu captcha.
- Setelah order masuk, pelanggan **tidak tahu kapan sepatunya selesai**. Mereka tetap harus chat admin untuk tanya.
- Admin tidak punya kendali kapan kurir tersedia. Pelanggan bisa meminta jemput di hari kurir libur, lalu admin harus menghubungi untuk menjadwal ulang.
- Status ada 10 tahap dengan 3 jalur berbeda. Membingungkan untuk admin dan pelanggan.

**Inti v2:** pelanggan pesan dalam 1 menit, lalu cukup membuka satu link untuk melihat **tanggal dan jam sepatu siap diambil**. Admin yang menentukan **kapan antar-jemput tersedia** dengan membuka slot di kalender.

## 2. Pengguna

- **Pelanggan.** Ingin sepatunya bersih tanpa repot. Pertanyaan utamanya: "Kapan dijemput?" dan "Kapan selesai?"
- **Admin/Owner.** Menerima sepatu, mengerjakan, mengatur kurir. Ingin jadwal jemput tidak bentrok dan tidak perlu menjawab chat "sudah selesai belum?" berulang kali.

## 3. Goals & Non-Goals

**Goals**
- Order selesai diisi dalam **kurang dari 60 detik** untuk pelanggan yang sudah tahu layanannya.
- Setelah order, pelanggan mendapat **link cek pesanan** yang selalu menampilkan perkiraan waktu siap terbaru.
- Admin mengatur **slot antar-jemput** (tanggal, jam, kuota). Pelanggan hanya bisa memilih slot yang dibuka admin.
- Alur status cukup **4 tahap** yang sama untuk semua pesanan.

**Non-Goals (v2)**
- Penjualan sabun/produk perawatan (dipindah ke "Nanti", lihat §9).
- Pembayaran online. Pembayaran tetap transfer/tunai saat serah terima.
- Akun pelanggan, tracking kurir real-time, notifikasi WA otomatis, multi-cabang.
- Rute jalan di peta (OSRM). Diganti tombol "Buka di Google Maps" agar tidak bergantung ke server demo.

## 4. Alur Utama

### 4.0 Prinsip Form Pemesanan

Pelanggan **hanya menjawab 3 pertanyaan**, dan semuanya berupa ketukan, bukan isian panjang. Kecuali alamat, nama, dan nomor WA, tidak ada kolom yang perlu diketik.

- Tidak ada istilah teknis seperti "metode", "slot", "kuota", atau "serah terima".
- Tidak ada keputusan yang bisa ditunda ke admin. Contohnya jadwal antar balik: admin yang mengatur, pelanggan cukup melihat hasilnya.
- Jadwal yang penuh atau tutup **tidak ditampilkan**, bukan ditampilkan lalu dinonaktifkan.
- Perkiraan **siap** dan **total harga** selalu terlihat di bar bawah dan berubah langsung saat pilihan berubah.
- Pin peta tidak wajib. Cukup alamat teks; tombol "Pakai lokasi saya" tersedia sebagai pilihan.

### 4.1 Pelanggan

```
┌──────────────────────────────────────────┐
│ 1. Mau cuci apa?                         │
│    [Fast Clean   Rp35rb  2 hari]  [- 1 +]│
│    [Deep Clean   Rp50rb  3 hari]  [+]    │
│    [Repaint      Rp150rb 5 hari]  [+]    │
│                                          │
│ 2. Sepatunya gimana?                     │
│    ( Dijemput & diantar balik )          │
│    ( Saya antar & ambil sendiri )        │
│                                          │
│    Kapan dijemput?                       │
│    [Besok 09–11] [Besok 15–17] [Jum 09–11]│
│    Alamat: [______________] [📍 Lokasi saya]│
│                                          │
│ 3. Nama & WhatsApp                       │
│    [Nama______]  [08__________]          │
├──────────────────────────────────────────┤
│ Siap Sab, 5 Des · 15.00   Rp35.000       │
│                         [ Pesan ]        │
└──────────────────────────────────────────┘
```

- Jika memilih **"Saya antar & ambil sendiri"**, pertanyaan "Kapan dijemput?" berganti menjadi **"Kapan kamu datang?"** dengan pilihan hari: [Hari ini] [Besok] [Jum]. Tidak perlu memilih jam.
- Pertanyaan berikutnya baru muncul setelah pertanyaan sebelumnya dijawab, jadi layar awal tidak penuh.
- Setelah menekan **Pesan**, pelanggan langsung melihat halaman cek pesanan (§4.2) dengan tombol **"Simpan link ke WhatsApp saya"**.

### 4.2 Halaman Cek Pesanan (`/cek/{kode}`)

Halaman ini **hanya untuk dibaca**. Pelanggan tidak perlu melakukan apa pun di sini.

```
   Sepatumu siap
   Sabtu, 5 Desember · 15.00

   ● Dijadwalkan ─ ● Dikerjakan ─ ○ Siap ─ ○ Selesai

   Dijemput   Kamis, 3 Des · 09–11
   Diantar    Akan dijadwalkan admin saat sepatu siap
   Kode       LS-7K3QM2

   [ Chat Lave Streat di WhatsApp ]
```

- Setelah admin menjadwalkan antar balik, baris "Diantar" berubah menjadi tanggal dan jam.
- Jika pelanggan memilih ambil sendiri, baris "Diantar" diganti **"Ambil di outlet mulai Sabtu, 5 Des · 15.00"** + jam buka.

Tidak menampilkan alamat lengkap, nomor HP, atau harga detail. Kodenya acak, jadi siapa pun yang memegang link bisa melihat isinya.

### 4.3 Admin

```
Dashboard "Hari Ini"
  ├─ Jemput hari ini (per slot)      → centang "sudah dijemput"
  ├─ Antar hari ini (per slot)       → centang "sudah diantar"
  ├─ Target siap hari ini            → [Tandai Siap] / [Undur waktu siap]
  │                                     Saat ditandai siap & pesanan "dijemput":
  │                                     admin langsung memilih slot antar balik
  ├─ Belum dijadwalkan antar         → pesanan Siap yang belum punya slot antar
  └─ Terlambat (lewat waktu siap)    → disorot merah

Jadwal (kalender)
  ├─ Atur pola mingguan  (mis. Sen–Sab, jemput 09–11 & 15–17, kuota 5)
  ├─ Buka/tutup slot per tanggal (libur, kurir sakit, ramai)
  └─ Lihat isi tiap slot (pesanan siapa saja)
```

## 5. Functional Requirements

### 5.1 Layanan
- Field: nama, deskripsi singkat, harga (integer Rupiah), satuan (per pasang), foto (URL Cloudinary), **durasi pengerjaan (jam kerja)**, `aktif`.
- Durasi dipakai untuk menghitung perkiraan siap (§5.3). Contoh: Fast Clean 24 jam, Deep Clean 48 jam, Repaint 120 jam.
- Layanan yang pernah dipakai pesanan tidak dihapus permanen, hanya dinonaktifkan (aturan v1 tetap berlaku).

### 5.2 Slot Antar-Jemput (fitur baru)
- **Slot** = tanggal + jam mulai + jam selesai + jenis (`jemput`, `antar`, atau `keduanya`) + kuota (jumlah pesanan maksimal).
- Admin membuat **pola mingguan**. Sistem menurunkannya menjadi slot konkret untuk 14 hari ke depan.
- Admin bisa **menutup** slot tertentu (misalnya tanggal merah) atau **menambah** slot di luar pola.
- Pelanggan hanya melihat slot **jemput** yang `aktif`, belum penuh, dan dimulai paling cepat **2 jam dari sekarang** (batas waktu bisa diatur di Pengaturan). Yang ditampilkan maksimal 6 pilihan terdekat; tombol "Lihat hari lain" membuka sisanya.
- Slot **antar** hanya dipilih oleh admin, tidak pernah oleh pelanggan.
- Kuota dikurangi di Cloud Function dalam **transaksi Firestore**. Jika dua orang memilih sisa kuota terakhir bersamaan, satu berhasil dan satu mendapat pesan "Slot baru saja penuh, pilih slot lain."
- Menutup slot yang sudah berisi pesanan: sistem menampilkan daftar pesanan terdampak dan admin wajib memindahkan pesanan ke slot lain lebih dulu. Slot tidak bisa ditutup diam-diam.
- Kurir/jemput tidak tersedia sama sekali di tanggal tertentu: pelanggan tetap bisa memilih "Antar sendiri".

### 5.3 Perkiraan Waktu Siap
- Dihitung otomatis di Cloud Function saat order dibuat:
  `siap_pada = waktu sepatu diterima + durasi layanan terlama`, dihitung **hanya dalam jam operasional** (jam tutup dan hari libur dilewati), lalu dibulatkan ke atas ke jam penuh.
  - Waktu sepatu diterima = akhir slot jemput, atau jam buka outlet pada hari datang yang dipilih pelanggan (antar sendiri).
  - Saat admin menandai "Sepatu diterima", `siap_pada` dihitung ulang dari waktu diterima yang sebenarnya, kecuali admin sudah pernah mengubahnya secara manual.
- Perkiraan yang sama dihitung juga di browser agar bisa tampil di bar bawah form. Nilai final tetap dari server.
- Admin bisa **mengubah `siap_pada`** kapan saja (misalnya cuaca hujan dan pengeringan lebih lama). Perubahan langsung tampil di halaman cek pesanan dan tercatat di riwayat.
- Jika `siap_pada` diundur, halaman cek menampilkan label "Waktu siap diperbarui" agar pelanggan tahu ada perubahan.
- Jika jam operasional tidak diisi, perhitungan memakai default 09.00–21.00 setiap hari.

### 5.4 Status Pesanan (disederhanakan dari 10 tahap menjadi 4)

| Status | Artinya | Dipicu oleh |
|---|---|---|
| `Dijadwalkan` | Order masuk, menunggu sepatu diterima | Otomatis saat order dibuat |
| `Dikerjakan` | Sepatu sudah di outlet | Admin: "Sepatu diterima" / "Sudah dijemput" |
| `Siap` | Selesai, menunggu diambil/diantar | Admin: "Tandai Siap" |
| `Selesai` | Sudah di tangan pelanggan | Admin: "Sudah diambil" / "Sudah diantar" |

Ditambah `Dibatalkan` dari status mana pun sebelum `Selesai`.

- Tidak ada tahap "Menunggu Konfirmasi". Order otomatis terjadwal karena slot sudah dijaga kuotanya. Admin tetap bisa membatalkan pesanan dengan alasan.
- Status hanya maju satu tahap, hanya lewat Cloud Function, dan setiap perubahan dicatat di `status_history`.
- Saat status `Siap`, `siap_pada` otomatis diisi waktu sekarang jika lebih awal dari perkiraan.

### 5.5 Form Order
- Wajib: minimal 1 layanan (qty ≥ 1), pilihan "dijemput" atau "antar sendiri", jadwal (slot jemput atau hari datang), nama, nomor WhatsApp (format Indonesia, 10–14 digit; awalan +62/62/0 diterima).
- Jika dijemput: wajib alamat teks. Koordinat **opsional**, hanya terisi jika pelanggan menekan "Pakai lokasi saya".
- Catatan tambahan disembunyikan di balik tautan kecil "+ Tambah catatan".
- Tombol **Pesan** baru aktif setelah semua wajib terisi. Jika belum lengkap, bar bawah menyebut apa yang kurang (misalnya "Pilih jadwal jemput dulu"), bukan daftar error di atas form.
- Nama dan nomor WA disimpan di browser (localStorage) untuk order berikutnya.
- Total harga ditampilkan di form sebagai perkiraan, tetapi **dihitung ulang di server** dan item di-snapshot ke dokumen order (aturan v1 tetap berlaku).
- Captcha: reCAPTCHA v3 (tak terlihat), diverifikasi di Cloud Function. **Fail-closed**: jika secret key tidak ada, order ditolak (berbeda dengan implementasi saat ini yang meloloskan).
- Rate limit sederhana: maksimal 3 order per nomor WA per hari.

### 5.6 Landing Page
Satu halaman saja, tanpa halaman Tentang/Kontak terpisah:
1. Hero + tombol **Pesan Sekarang**
2. Daftar layanan (harga + durasi, misalnya "Siap dalam 2 hari")
3. Cara kerja dalam 3 langkah (Pesan, Dijemput, Siap)
4. Before-after (6 foto terbaru dari galeri)
5. Lokasi outlet + jam buka + tombol WhatsApp
6. Kolom "Cek pesanan" (masukkan kode)

Teks hero dan foto tetap bisa diedit admin (aturan "tidak di-hardcode" tetap berlaku), tetapi editornya cukup satu form di Pengaturan.

### 5.7 Admin Panel
Menu dipangkas dari 8 menjadi 5:
1. **Hari Ini**: dashboard kerja harian (§4.3).
2. **Pesanan**: daftar + filter status/tanggal, detail (data pelanggan, item, alamat, tombol "Buka di Google Maps", tombol WA dengan pesan otomatis berisi link cek pesanan, ubah `siap_pada`, pindah slot, riwayat).
3. **Jadwal**: kalender slot (§5.2).
4. **Layanan**: CRUD + nonaktifkan.
5. **Pengaturan**: lokasi outlet, jam operasional, hari libur, batas waktu pemesanan slot, kontak, konten landing (hero + galeri).

## 6. Data Model (Firestore)

**settings/general**
| Field | Tipe | Keterangan |
|---|---|---|
| outlet | {alamat, lat, lng} | |
| kontak | {whatsapp, instagram, email} | |
| jam_operasional | map hari → {buka, tutup} atau null (libur) | dasar hitung `siap_pada` |
| hari_libur | array of date | tanggal tutup khusus |
| min_jam_sebelum_slot | integer | default 2 |
| landing | {hero_judul, hero_sub, hero_foto} | |

**slot_templates** (pola mingguan)
| Field | Tipe |
|---|---|
| hari | 0–6 |
| jam_mulai, jam_selesai | string "HH:mm" |
| jenis | `jemput` / `antar` / `keduanya` |
| kuota | integer |
| aktif | boolean |

**slots** (slot konkret per tanggal; ID = `YYYY-MM-DD_HHmm_jenis` agar tidak dobel)
| Field | Tipe | Keterangan |
|---|---|---|
| tanggal | string `YYYY-MM-DD` | |
| jam_mulai, jam_selesai | string | |
| jenis | enum | |
| kuota | integer | |
| terisi | integer | hanya diubah Cloud Function |
| aktif | boolean | admin buka/tutup |

**services**: seperti v1, ditambah `durasi_jam` (integer), tanpa kategori `sabun`.

**orders**
| Field | Tipe | Keterangan |
|---|---|---|
| kode | string, 8 karakter acak (tanpa huruf/angka mirip seperti O/0, I/1) | untuk link `/cek/{kode}` |
| pelanggan | {nama, whatsapp} | |
| items | array {service_id, nama, harga, qty, durasi_jam} | snapshot |
| total_harga | integer | dihitung server |
| metode | `jemput_antar` / `datang_sendiri` | satu pilihan untuk pergi & pulang |
| alamat | {teks, lat?, lng?}, nullable | wajib jika `jemput_antar` |
| slot_jemput_id | string, nullable | dipilih pelanggan |
| tanggal_datang | string `YYYY-MM-DD`, nullable | jika `datang_sendiri` |
| slot_antar_id | string, nullable | diisi admin saat sepatu siap |
| siap_pada | timestamp | perkiraan, bisa diubah admin |
| siap_pada_diubah | boolean | memicu label "diperbarui" |
| status | enum (§5.4) | |
| status_history | array {status, at, oleh, catatan?} | termasuk perubahan `siap_pada` & pindah slot |
| created_at, updated_at | timestamp | |

**gallery**: tetap seperti v1. Koleksi **testimonials** dan **content/about** tidak dipakai di v2.

## 7. Cloud Functions

| Fungsi | Tugas |
|---|---|
| `createOrder` | Verifikasi captcha, validasi input, ambil harga & durasi layanan, transaksi kurangi kuota slot, hitung `siap_pada`, buat kode unik, simpan order |
| `getOrderByCode` | Publik. Mengembalikan data terbatas (§4.2) untuk halaman cek. Satu-satunya jalan publik membaca order |
| `advanceOrderStatus` | Admin. Majukan status satu tahap atau batalkan (mengembalikan kuota slot) |
| `updateReadyTime` | Admin. Ubah `siap_pada` + catat riwayat |
| `setOrderSlot` | Admin. Tetapkan atau pindah slot jemput/antar (transaksi: kuota lama +1, kuota baru −1) |
| `generateSlots` | Terjadwal harian. Turunkan `slot_templates` menjadi `slots` untuk 14 hari ke depan |

Firestore Rules: `orders` dan `slots.terisi` **tidak bisa ditulis langsung dari client**. Slot aktif boleh dibaca publik (hanya tanggal, jam, jenis, sisa kuota).

## 8. Edge Case
- Slot penuh saat submit: pesan jelas, form tidak hilang, daftar slot dimuat ulang.
- Pelanggan memilih hari datang saat outlet libur: hari itu tidak ditampilkan dan ditolak server.
- Tidak ada slot jemput sama sekali dalam 7 hari ke depan: pilihan "Dijemput & diantar balik" tetap tampil tetapi berisi teks "Jadwal jemput sedang penuh, coba antar sendiri atau chat kami" + tombol WA.
- Sepatu siap tetapi tidak ada slot antar yang cocok: pesanan tetap di daftar "Belum dijadwalkan antar" sampai admin membuka slot.
- Pesanan dibatalkan: kuota slot jemput/antar dikembalikan.
- Pelanggan tidak datang/tidak ada di rumah saat jemput: admin memindahkan slot atau membatalkan. Riwayat tercatat.
- `siap_pada` lewat tetapi status belum `Siap`: muncul di daftar "Terlambat" admin. Pelanggan tetap melihat waktu lama sampai admin memperbaruinya. Halaman tidak pernah menampilkan "seharusnya sudah siap" secara otomatis.
- Kode pesanan salah atau tidak ditemukan: pesan "Kode tidak ditemukan", dengan pembatasan request untuk mencegah tebak-tebakan kode.
- Layanan dinonaktifkan saat pelanggan sedang mengisi form: server menolak dengan pesan "Layanan X sudah tidak tersedia."
- Zona waktu: semua waktu disimpan UTC dan ditampilkan sebagai WIB (Asia/Jakarta).

## 9. Prioritas

**MVP v2**: semua isi §4–§7.

**Berikutnya**
- Notifikasi WA otomatis saat status `Siap` (sekarang admin menekan tombol WA berisi pesan siap kirim).
- Pembatasan area jemput berdasarkan jarak dari outlet.
- Ongkos antar-jemput berdasarkan jarak.

**Nanti**
- Penjualan sabun/produk perawatan.
- Testimoni, halaman Tentang Kami.
- Pembayaran online, multi-cabang, akun pelanggan.

## 10. Perubahan dari v1 (ringkas)

| Aspek | v1 | v2 |
|---|---|---|
| Jadwal | Pelanggan memilih pagi/siang/sore bebas | Pelanggan memilih slot yang dibuka admin, dengan kuota |
| Info selesai | Tidak ada, pelanggan harus chat | `siap_pada` otomatis + link cek pesanan |
| Status | 10 status, 3 jalur | 4 status, 1 jalur |
| Konfirmasi admin | Wajib sebelum diproses | Tidak perlu, slot sudah dijaga kuota |
| Metode | 4 istilah (dijemput/antar sendiri/dikirim/ambil) | 1 pilihan: "Dijemput & diantar balik" atau "Saya antar & ambil sendiri" |
| Jadwal antar balik | Tidak diatur | Diatur admin, pelanggan cukup melihat |
| Pin peta | Wajib | Opsional (tombol "Pakai lokasi saya") |
| Sabun | Ikut di form order | Dikeluarkan dari MVP |
| Halaman publik | 7 halaman | 1 landing + form order + halaman cek |
| Menu admin | 8 | 5 |
| Rute peta | OSRM demo server | Tombol Google Maps |

## 11. Success Metrics
- Median waktu isi form < 60 detik.
- ≥ 70% pelanggan membuka link cek pesanan setidaknya sekali.
- Chat "sudah selesai belum?" ke WA admin turun drastis (diukur manual oleh admin selama 1 bulan pertama).
- 0 kasus dua pesanan melebihi kuota slot yang sama.
- ≥ 80% pesanan siap sebelum atau tepat `siap_pada` awal (mengukur akurasi durasi layanan).

## 12. Open Questions
1. **Sabun:** setuju dikeluarkan dari MVP, atau tetap harus bisa dibeli (misalnya sebagai tambahan di order cuci, tanpa alur kirim terpisah)?
2. **Durasi layanan:** berapa jam kerja yang realistis untuk tiap layanan saat ini? Ini menentukan akurasi `siap_pada`.
3. **Kuota slot:** apakah kuota dihitung per **pesanan** atau per **pasang sepatu**? (Draft ini memakai per pesanan.)
4. **Ongkir antar-jemput:** gratis, flat, atau tergantung jarak? Apakah ada batas radius?
5. **Tanpa konfirmasi admin:** aman langsung terjadwal, atau tetap ingin tombol terima/tolak sebelum pesanan dianggap pasti?
6. **Halaman lama:** halaman Tentang Kami, Testimoni, dan Kontak boleh dihapus, atau disimpan sebagai section ringkas di landing page?
7. **Jemput tanpa antar balik:** draft ini menyatukan keduanya ("dijemput & diantar balik"). Apakah ada pelanggan yang perlu dijemput tetapi mengambil sendiri, atau sebaliknya? Jika jarang, lebih baik ditangani lewat chat WA daripada menambah pilihan di form.
