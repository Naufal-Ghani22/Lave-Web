import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, MapPin, MessageCircle, AtSign, Truck, Sparkles } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { ErrorBox, Skeleton, ProgressSteps } from '../../components/common/Controls';
import { GelembungBusa } from '../../components/common/GelembungBusa';
import { rupiah, jam, waLink, nomorTampil, mapsLink, NAMA_HARI, todayWIB } from '../../lib/format';
import { useJudul } from '../../lib/head';
import { cn } from '../../lib/utils';

const FOTO_HASIL = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `/hasil/${n}.jpg`);

// Dokumentasi pengerjaan: foto asli sebelum & sesudah (dari galeri v1), disimpan di public/dokumentasi/.
// Nama pelanggan sengaja tidak ditampilkan.
const DOKUMENTASI = [
  { slug: 'skechers', nama: 'Skechers', layanan: 'Deep Clean' },
  { slug: 'nb-white-silver', nama: 'NB White Silver', layanan: 'White Clean' },
  { slug: 'nerdy-suede', nama: 'Nerdy Suede', layanan: 'Suede Clean' },
  { slug: 'sovela-biru', nama: 'Sovela Biru', layanan: 'Deep Clean' },
  { slug: 'brodo-white-silver', nama: 'Brodo White Silver', layanan: 'White Clean' },
  { slug: 'ortuseight-hitam', nama: 'Ortuseight Hitam', layanan: 'Suede Clean' }
];
const SARING = ['Semua', 'Deep Clean', 'White Clean', 'Suede Clean'];
// Sembunyikan scrollbar di jalur geser horizontal
const TANPA_SCROLLBAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
const JUDUL_BAGIAN = 'font-display font-bold text-[1.75rem] leading-[1.15] tracking-[-0.02em] sm:text-4xl';

// Bagian yang tidak butuh database tampil langsung. Bagian berisi data tampil
// sebagai kerangka abu-abu sampai datanya datang (atau langsung, dari salinan terakhir).
export function HomePage() {
  const { error, data, reload } = usePublicData();
  useJudul(null);

  const s = data?.settings;
  const services = data?.services || [];
  const areas = data?.areas || [];
  const utama = services.filter((x) => x.jenis === 'utama');
  const addons = services.filter((x) => x.jenis === 'addon');
  const hargaMulai = utama.length ? Math.min(...utama.map((x) => x.harga)) : null;
  const ongkirMulai = areas.length ? Math.min(...areas.map((a) => a.ongkir)) : null;

  return (
    <>
      <Hero s={s} hargaMulai={hargaMulai} ongkirMulai={ongkirMulai} gagal={Boolean(error)} />
      <CaraKerja />
      {data ? (
        <Harga utama={utama} addons={addons} areas={areas} />
      ) : error ? (
        <section className="max-w-md mx-auto px-4 py-10">
          <ErrorBox message={error} onRetry={reload} />
        </section>
      ) : (
        <HargaKerangka />
      )}
      <Dokumentasi />
      <CekPesanan />
      {s ? <Lokasi s={s} /> : !error && <LokasiKerangka />}
      {data && <DataBisnis s={s} utama={utama} areas={areas} />}
    </>
  );
}

// Tombol utama: pil dengan lingkaran panah di ujung kanan
function TombolPesan({ terang = false, className }) {
  return (
    <Link
      to="/pesan"
      className={cn(
        'group inline-flex h-14 items-center gap-3 rounded-full pl-6 pr-2 font-bold transition active:scale-[0.98]',
        terang
          ? 'bg-accent-gold text-brand-900 shadow-[0_12px_32px_-10px_rgba(253,184,19,0.6)] hover:brightness-105'
          : 'bg-brand-600 text-white hover:bg-brand-900',
        className
      )}
    >
      Pesan sekarang
      <span
        className={cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-0.5',
          terang ? 'bg-brand-900 text-white' : 'bg-white text-brand-600'
        )}
      >
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

const jeda = (ms, extra) => ({ '--jeda': `${ms}ms`, ...extra });

function Hero({ s, hargaMulai, ongkirMulai, gagal }) {
  return (
    <section className="latar-gelap relative isolate overflow-hidden text-white">
      <GelembungBusa className="muncul" style={jeda(500, { '--dari': '0px' })} />
      <div className="mx-auto max-w-5xl px-4 pt-24 text-center lg:pt-[6.5rem]">
        <p
          className="muncul inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/85 backdrop-blur"
          style={jeda(0)}
        >
          <MapPin className="h-3.5 w-3.5 text-brand-200" /> Antar-jemput Sidoarjo & Surabaya
        </p>
        <h1
          className="muncul mx-auto mt-5 font-display text-[2.15rem] font-bold leading-[1.08] tracking-[-0.025em] text-balance sm:max-w-[20ch] sm:text-5xl lg:text-[3.6rem]"
          style={jeda(80)}
        >
          {s || gagal ? (
            s?.hero_judul || 'Sepatu bersih, kamu tinggal tunggu.'
          ) : (
            <>
              <span className="sr-only">Lave Streat, cuci sepatu Sidoarjo dan Surabaya</span>
              <Skeleton className="mx-auto h-9 w-11/12 sm:h-12" />
              <Skeleton className="mx-auto mt-2 h-9 w-2/3 sm:h-12" />
            </>
          )}
        </h1>
        {s || gagal ? (
          s?.hero_sub && (
            <p className="muncul mx-auto mt-4 max-w-md text-pretty text-[15px] text-white/70 sm:text-lg" style={jeda(160)}>
              {s.hero_sub}
            </p>
          )
        ) : (
          <div className="mx-auto mt-4 max-w-md">
            <Skeleton className="mx-auto h-4 w-full" />
            <Skeleton className="mx-auto mt-2 h-4 w-4/5" />
          </div>
        )}
        <div className="muncul mt-7 flex flex-col items-center gap-3" style={jeda(240)}>
          <TombolPesan terang />
          <Link to="/cek" className="inline-flex h-10 items-center px-3 text-sm font-semibold text-white/75 underline-offset-4 hover:text-white hover:underline">
            Sudah pesan? Cek pesananmu
          </Link>
        </div>
      </div>
      <Panggung hargaMulai={hargaMulai} ongkirMulai={ongkirMulai} gagal={gagal} />
    </section>
  );
}

// Contoh hari siap untuk kartu status di hero: dua hari lagi
function contohHariSiap() {
  return NAMA_HARI[new Date(`${todayWIB(2)}T00:00:00Z`).getUTCDay()];
}

// Panggung hero, tiga lapis: kartu terang di belakang (menyatu dengan section di bawahnya),
// kartu info di tengah, lalu sepatu di tangan paling depan, menyembul keluar dari kartu.
// Ukuran sepatu mengikuti lebar kartu (150%), jadi semua lapis memakai kotak yang sama.
const KOTAK_TENGAH = 'absolute bottom-0 left-1/2 w-[60%] -translate-x-1/2 sm:w-[40%] lg:w-[320px]';

function Panggung({ hargaMulai, ongkirMulai, gagal }) {
  const hariSiap = useMemo(contohHariSiap, []);
  return (
    <div className="mx-auto mt-8 max-w-[900px] px-4 lg:mt-4">
      <div className="relative aspect-[100/109] sm:aspect-[100/68] lg:aspect-auto lg:h-[520px]">
        {/* Lapis 1: kartu terang */}
        <div className={cn(KOTAK_TENGAH, 'z-0')}>
          <div className="relative aspect-[100/108]">
            <div
              className="muncul absolute inset-0 rounded-t-[2.25rem] bg-gradient-to-b from-brand-200 via-brand-100 to-brand-light shadow-[inset_0_1.5px_0_rgba(255,255,255,0.8),0_-30px_80px_-20px_rgba(47,111,237,0.65)]"
              style={jeda(320, { '--dari': '40px' })}
            />
            {/* Bahu melengkung kiri & kanan: kartu tumbuh dari section terang di bawahnya */}
            <svg className="absolute bottom-0 right-[calc(100%-1px)] h-7 w-10 text-brand-light sm:h-9 sm:w-14" viewBox="0 0 48 32" preserveAspectRatio="none" aria-hidden="true">
              <path d="M48 0C48 22 30 32 0 32H48Z" fill="currentColor" />
            </svg>
            <svg className="absolute bottom-0 left-[calc(100%-1px)] h-7 w-10 -scale-x-100 text-brand-light sm:h-9 sm:w-14" viewBox="0 0 48 32" preserveAspectRatio="none" aria-hidden="true">
              <path d="M48 0C48 22 30 32 0 32H48Z" fill="currentColor" />
            </svg>
          </div>
        </div>

        {/* Lapis 2: kartu info, di belakang sepatu */}
        {/* Kartu status: titik & garis yang sama dengan halaman cek pesanan */}
        <div className="absolute right-0 top-0 z-10 w-[40%] min-w-[140px] max-w-[250px] sm:top-[4%] sm:w-[28%] lg:right-[2%] lg:top-[8%] lg:w-[250px]">
          <div className="muncul" style={jeda(760, { '--skala': 0.94 })}>
            <div
              className="melayang rounded-2xl bg-white p-3 text-left text-brand-900 shadow-[0_24px_50px_-22px_rgba(11,31,46,0.7)] sm:p-4"
              style={jeda(2200)}
            >
              <p className="text-[11px] text-slate-wet sm:text-xs">Sepatumu siap</p>
              <p className="font-display text-[15px] font-bold leading-tight tabular-nums sm:text-lg">{hariSiap}, 14.00</p>
              {/* Di HP kartu ini ringkas supaya tidak tertutup sepatu */}
              <ProgressSteps padat className="-mx-1 mt-2 hidden sm:flex" steps={['Jemput', 'Cuci', 'Siap']} current={1} label="Contoh status pesanan" />
            </div>
          </div>
        </div>

        {/* Kartu kurir (kaca), hanya layar lebar. Mengintip dari balik tumit sepatu */}
        <div className="absolute left-0 top-[14%] z-10 hidden w-[28%] max-w-[230px] sm:block lg:top-[16%] lg:w-[230px]">
          <div className="muncul" style={jeda(880, { '--skala': 0.94 })}>
            <div
              className="melayang rounded-2xl border border-white/15 bg-white/10 p-4 text-left shadow-[0_24px_50px_-22px_rgba(11,31,46,0.7)] backdrop-blur-md"
              style={jeda(1500)}
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-brand-600">
                <Truck className="h-4 w-4" />
              </span>
              <p className="mt-2.5 max-w-[9.5rem] text-sm font-semibold leading-snug">Kurir jemput ke rumahmu</p>
              <p className="mt-0.5 max-w-[9.5rem] text-xs leading-snug text-white/65">
                {ongkirMulai != null ? `Ongkir mulai ${rupiah(ongkirMulai)}` : 'Atau antar sendiri, gratis'}
              </p>
            </div>
          </div>
        </div>

        {/* Harga mulai */}
        {!gagal && (
          <div className="absolute bottom-[1%] right-0 z-10 sm:bottom-[10%] sm:left-[2%] sm:right-auto lg:bottom-[14%] lg:left-[6%]">
            <div className="muncul" style={jeda(1000, { '--skala': 0.94 })}>
              <div
                className="melayang inline-flex items-center gap-2.5 rounded-full bg-white py-1 pl-4 pr-4 text-left text-brand-900 sm:py-1.5 sm:pl-1.5 shadow-[0_20px_40px_-18px_rgba(11,31,46,0.7)]"
                style={jeda(3000)}
              >
                <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-600 sm:inline-flex">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span className="leading-tight">
                  <span className="block text-[10px] text-slate-wet">Mulai</span>
                  {hargaMulai != null ? (
                    <span className="block text-sm font-bold tabular-nums">
                      {rupiah(hargaMulai)}
                      <span className="font-normal text-slate-wet max-[359px]:hidden">/pasang</span>
                    </span>
                  ) : (
                    <Skeleton className="mt-0.5 h-4 w-20" />
                  )}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Lapis 3: sepatu di tangan, paling depan */}
        <div className={cn(KOTAK_TENGAH, 'pointer-events-none z-20')}>
          <div className="relative aspect-[100/108]">
            <img
              src="/brand/sepatu-480.webp"
              srcSet="/brand/sepatu-480.webp 480w, /brand/sepatu-800.webp 800w"
              sizes="(min-width: 1024px) 480px, (min-width: 640px) 60vw, 90vw"
              alt="Sepatu kanvas putih di tangan pelanggan, bersih setelah dicuci"
              width="480"
              height="508"
              fetchpriority="high"
              className="muncul absolute bottom-0 left-[-25%] w-[150%] max-w-none drop-shadow-[0_30px_35px_rgba(11,31,46,0.4)]"
              style={jeda(460, { '--dari': '56px' })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function CaraKerja() {
  const langkah = [
    { judul: 'Pilih treatment & jadwal', teks: 'Langsung dari HP, tanpa daftar akun. Bayar saat sepatu diserahkan.' },
    { judul: 'Kurir jemput ke rumah', teks: 'Atau antar sendiri ke outlet, gratis.' },
    { judul: 'Lihat kapan siap', teks: 'Tanggal dan jamnya muncul di link pesananmu.' }
  ];
  return (
    <section className="mx-auto max-w-5xl px-4 pb-16 pt-14 sm:pb-20 sm:pt-20">
      <h2 className={cn(JUDUL_BAGIAN, 'text-center text-brand-900')}>Pesan dalam satu menit</h2>
      <p className="mx-auto mt-2 max-w-sm text-center text-sm text-slate-wet sm:text-base">
        Tiga langkah, lalu kamu tahu persis kapan sepatumu kembali.
      </p>
      <ol className="mx-auto mt-10 grid max-w-md sm:max-w-none sm:grid-cols-3 sm:gap-6">
        {langkah.map((l, i) => {
          const akhir = i === langkah.length - 1;
          return (
            <li key={l.judul} className="relative pb-8 pl-14 last:pb-0 sm:pb-0 sm:pl-0 sm:pt-14 sm:text-center">
              {/* Garis ke langkah berikutnya: tegak di HP, mendatar di layar lebar */}
              {!akhir && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-[18.5px] top-10 w-[3px] bg-brand-200 sm:bottom-auto sm:left-[calc(50%+24px)] sm:right-[-50%] sm:top-[18.5px] sm:h-[3px] sm:w-auto"
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-0 top-0 inline-flex h-10 w-10 items-center justify-center rounded-full font-display text-sm font-extrabold sm:left-1/2 sm:-translate-x-1/2',
                  akhir
                    ? 'bg-brand-600 text-white shadow-[0_0_0_6px_rgba(47,111,237,0.18)]'
                    : 'border-[3px] border-brand-600 bg-white text-brand-600'
                )}
              >
                {i + 1}
              </span>
              <h3 className="pt-2 font-bold text-brand-900 sm:pt-0">{l.judul}</h3>
              <p className="mt-1 text-sm text-slate-wet sm:mx-auto sm:max-w-[16rem]">{l.teks}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Harga({ utama, addons, areas }) {
  return (
    <section id="harga" className="scroll-mt-16 rounded-t-[2rem] bg-white sm:rounded-t-[3rem]">
      <div className="mx-auto max-w-5xl px-4 py-14 sm:py-20">
        <div className="sm:flex sm:items-end sm:justify-between sm:gap-6">
          <div>
            <h2 className={cn(JUDUL_BAGIAN, 'text-brand-900')}>Harga per pasang</h2>
            <p className="mt-2 max-w-md text-sm text-slate-wet sm:text-base">
              Pilih satu treatment utama. Add-on hanya kalau sepatumu butuh.
            </p>
          </div>
          <TombolPesan className="hidden shrink-0 sm:inline-flex" />
        </div>

        <ul className="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {utama.map((x) => {
            // Deep Clean disorot: paling lengkap (outsole, midsole, upper, insole)
            const unggulan = /deep/i.test(x.nama);
            return (
              <li
                key={x.id}
                className={cn(
                  'flex gap-3 rounded-[1.25rem] p-2 sm:flex-col sm:p-2.5',
                  unggulan
                    ? 'bg-brand-900 text-white shadow-[0_24px_50px_-24px_rgba(10,61,102,0.9)]'
                    : 'bg-brand-light text-brand-900'
                )}
              >
                {x.foto && (
                  <img
                    src={x.foto}
                    alt=""
                    loading="lazy"
                    className="h-[7.5rem] w-24 shrink-0 rounded-2xl bg-brand-100 object-cover sm:h-44 sm:w-full"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col py-1 pr-2 sm:px-2 sm:pb-2 sm:pt-1">
                  {unggulan && (
                    <span className="mb-1.5 self-start rounded-full bg-accent-gold px-2.5 py-0.5 text-[11px] font-bold text-brand-900">
                      Paling lengkap
                    </span>
                  )}
                  <h3 className="font-bold">{x.nama}</h3>
                  <p className={cn('mt-0.5 text-xs leading-snug', unggulan ? 'text-white/70' : 'text-slate-wet')}>{x.deskripsi}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-3">
                    <p className="font-display text-xl font-bold tabular-nums sm:text-2xl">{rupiah(x.harga)}</p>
                    <p
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium',
                        unggulan ? 'bg-white/10 text-white' : 'bg-white text-brand-900'
                      )}
                    >
                      <Clock className={cn('h-3 w-3', unggulan ? 'text-brand-200' : 'text-brand-600')} /> Siap ±{x.durasi_hari} hari
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {addons.length > 0 && (
            <div className="rounded-[1.25rem] border border-brand-100 p-4 sm:p-5">
              <h3 className="font-bold text-brand-900">Add-on</h3>
              <p className="text-xs text-slate-wet">Ditambahkan ke treatment utama, per pasang.</p>
              <ul className="mt-3 divide-y divide-brand-100">
                {addons.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-brand-900">{x.nama}</span>
                    <span className="font-semibold tabular-nums text-brand-900">
                      {x.harga >= 0 ? '+' : ''}
                      {rupiah(x.harga)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {areas.length > 0 && (
            <div className="rounded-[1.25rem] border border-brand-100 p-4 sm:p-5 md:self-start">
              <h3 className="font-bold text-brand-900">Ongkir antar-jemput</h3>
              <p className="text-xs text-slate-wet">Sekali bayar untuk jemput dan antar balik. Antar sendiri gratis.</p>
              <ul className="mt-3 divide-y divide-brand-100">
                {areas.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="inline-flex items-center gap-2 text-brand-900">
                      <MapPin className="h-4 w-4 text-brand-600" /> {a.nama}
                    </span>
                    <span className="font-semibold tabular-nums text-brand-900">+{rupiah(a.ongkir)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <TombolPesan className="mt-8 sm:hidden" />
      </div>
    </section>
  );
}

function HargaKerangka() {
  return (
    <section className="rounded-t-[2rem] bg-white sm:rounded-t-[3rem]" aria-busy="true" aria-label="Memuat harga">
      <div className="mx-auto max-w-5xl px-4 py-14 text-brand-900 sm:py-20">
        <h2 className={cn(JUDUL_BAGIAN, 'text-brand-900')}>Harga per pasang</h2>
        <div className="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3 rounded-[1.25rem] bg-brand-light p-2 sm:flex-col sm:p-2.5">
              <Skeleton className="h-[7.5rem] w-24 shrink-0 rounded-2xl sm:h-44 sm:w-full" />
              <div className="flex-1 p-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-2 h-3 w-32" />
                <Skeleton className="mt-6 h-5 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function LokasiKerangka() {
  return (
    <section className="bg-white" aria-busy="true" aria-label="Memuat lokasi">
      <div className="mx-auto max-w-5xl px-4 py-14 text-brand-900 sm:py-20">
        <h2 className={cn(JUDUL_BAGIAN, 'text-brand-900')}>Mampir ke outlet</h2>
        <Skeleton className="mt-4 h-4 w-full max-w-sm" />
        <Skeleton className="mt-3 h-4 w-2/3 max-w-xs" />
      </div>
    </section>
  );
}

const HARI_SCHEMA = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Data terstruktur (schema.org) supaya Google paham ini usaha lokal: alamat, jam buka, kontak.
// Semua nilainya dari tabel settings, jadi ikut berubah saat admin mengubah Pengaturan.
function DataBisnis({ s, utama, areas }) {
  const asal = window.location.origin;
  const harga = utama.map((x) => x.harga);
  const libur = s.hari_libur || [];
  const json = {
    '@context': 'https://schema.org',
    '@type': 'DryCleaningOrLaundry',
    name: s.outlet_nama || 'Lave Streat',
    description: s.hero_sub || undefined,
    url: `${asal}/`,
    image: `${asal}/brand/og.jpg`,
    logo: `${asal}/brand/icon-512.png`,
    telephone: s.whatsapp ? `+${String(s.whatsapp).replace(/\D/g, '')}` : undefined,
    address: s.outlet_alamat
      ? { '@type': 'PostalAddress', streetAddress: s.outlet_alamat, addressCountry: 'ID' }
      : undefined,
    geo:
      s.outlet_lat != null && s.outlet_lng != null
        ? { '@type': 'GeoCoordinates', latitude: s.outlet_lat, longitude: s.outlet_lng }
        : undefined,
    openingHoursSpecification: s.jam_buka && s.jam_tutup
      ? [{
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: HARI_SCHEMA.filter((_, i) => !libur.includes(i)),
          opens: String(s.jam_buka).slice(0, 5),
          closes: String(s.jam_tutup).slice(0, 5)
        }]
      : undefined,
    areaServed: areas.length ? areas.map((a) => a.nama) : undefined,
    priceRange: harga.length ? `${rupiah(Math.min(...harga))} – ${rupiah(Math.max(...harga))}` : undefined,
    sameAs: s.instagram ? [`https://instagram.com/${s.instagram}`] : undefined
  };
  return (
    <script
      type="application/ld+json"
      // Escape "<" supaya isi teks dari database tidak bisa menutup tag script
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }}
    />
  );
}

function Dokumentasi() {
  const [saring, setSaring] = useState('Semua');
  const [aktif, setAktif] = useState(0);
  const jalurRef = useRef(null);
  const daftar = saring === 'Semua' ? DOKUMENTASI : DOKUMENTASI.filter((d) => d.layanan === saring);

  // Ganti saringan: kembali ke kartu pertama
  useEffect(() => {
    jalurRef.current?.scrollTo({ left: 0 });
    setAktif(0);
  }, [saring]);

  // Di HP kartunya digeser; titik di bawah menunjukkan posisi
  function saatGeser(e) {
    const el = e.currentTarget;
    const kartu = el.firstElementChild;
    if (!kartu) return;
    const langkah = kartu.getBoundingClientRect().width + 12;
    setAktif(Math.min(daftar.length - 1, Math.round(el.scrollLeft / langkah)));
  }

  return (
    <section id="hasil" className="latar-gelap scroll-mt-16 overflow-hidden py-16 text-white sm:py-20">
      <div className="mx-auto max-w-5xl px-4">
        <h2 className={JUDUL_BAGIAN}>Dari workshop kami</h2>
        <p className="mt-2 max-w-md text-sm text-white/70 sm:text-base">Foto asli sepatu pelanggan, sebelum dan sesudah kami kerjakan.</p>
      </div>
      <div className={cn('mx-auto mt-6 flex max-w-5xl gap-2 overflow-x-auto px-4 pb-1', TANPA_SCROLLBAR)} role="group" aria-label="Saring menurut layanan">
        {SARING.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={saring === f}
            onClick={() => setSaring(f)}
            className={cn(
              'h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors',
              saring === f ? 'bg-white text-brand-900' : 'border border-white/20 text-white/80 hover:bg-white/10'
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <ul
        ref={jalurRef}
        onScroll={saatGeser}
        className={cn(
          'mx-auto mt-5 flex max-w-5xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3',
          TANPA_SCROLLBAR
        )}
      >
        {daftar.map((d) => (
          <KartuDokumentasi key={d.slug} d={d} />
        ))}
      </ul>
      {daftar.length > 1 && (
        <div className="mt-4 flex justify-center gap-1.5 sm:hidden" aria-hidden="true">
          {daftar.map((d, i) => (
            <span key={d.slug} className={cn('h-1.5 rounded-full transition-all duration-300', i === aktif ? 'w-5 bg-white' : 'w-1.5 bg-white/30')} />
          ))}
        </div>
      )}

      <div className="mx-auto mt-12 max-w-5xl px-4">
        <h3 className="font-semibold">Hasil lainnya</h3>
      </div>
      <div className={cn('mx-auto mt-3 flex max-w-5xl snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1', TANPA_SCROLLBAR)}>
        {FOTO_HASIL.map((src) => (
          <img
            key={src}
            src={src}
            alt="Sepatu pelanggan Lave Streat setelah dirawat"
            loading="lazy"
            width="240"
            height="300"
            className="aspect-[4/5] w-[38%] shrink-0 snap-start rounded-2xl bg-brand-900 object-cover ring-1 ring-white/10 sm:w-40"
          />
        ))}
      </div>
    </section>
  );
}

function KartuDokumentasi({ d }) {
  return (
    <li className="w-[86%] shrink-0 snap-start rounded-[1.5rem] border border-white/10 bg-white/[0.06] p-2 sm:w-auto">
      <div className="grid grid-cols-2 gap-1.5">
        {[
          ['sebelum', 'Sebelum'],
          ['sesudah', 'Sesudah']
        ].map(([k, label]) => (
          <figure key={k} className="relative overflow-hidden rounded-2xl bg-brand-900">
            <img
              src={`/dokumentasi/${d.slug}-${k}.jpg`}
              alt={`${d.nama}, ${label.toLowerCase()} ${d.layanan}`}
              loading="lazy"
              width="360"
              height="480"
              className="aspect-[3/4] w-full object-cover"
            />
            <figcaption
              className={cn(
                'absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white',
                k === 'sesudah' ? 'bg-brand-600' : 'bg-ink-deep/70 backdrop-blur-sm'
              )}
            >
              {label}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-3">
        <p className="truncate text-sm font-semibold">{d.nama}</p>
        <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/80">{d.layanan}</span>
      </div>
    </li>
  );
}

function CekPesanan() {
  const [kode, setKode] = useState('');
  const navigate = useNavigate();
  return (
    <section className="mx-auto max-w-5xl px-4 py-14 sm:py-20">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (kode.trim()) navigate(`/cek/${encodeURIComponent(kode.trim().toUpperCase())}`);
        }}
        className="relative overflow-hidden rounded-[2rem] bg-brand-100 p-6 sm:p-10"
      >
        <picture>
          <source srcSet="/brand/mascot.webp" type="image/webp" />
          <img
            src="/brand/mascot.png"
            alt=""
            width="320"
            height="291"
            loading="lazy"
            className="pointer-events-none absolute right-3 top-3 w-[4.5rem] rotate-6 sm:right-8 sm:top-1/2 sm:w-44 sm:-translate-y-1/2"
          />
        </picture>
        <div className="relative max-w-md">
          <h2 className={cn(JUDUL_BAGIAN, 'pr-20 text-brand-900 sm:pr-0')}>Sudah pesan?</h2>
          <p className="mt-2 pr-12 text-sm text-brand-900/75 sm:pr-0 sm:text-base">Masukkan kode pesanan untuk lihat kapan sepatumu siap.</p>
          <label htmlFor="kode-cek" className="sr-only">Kode pesanan</label>
          <div className="mt-5 flex gap-2 rounded-full bg-white p-1.5 shadow-[0_12px_32px_-16px_rgba(10,61,102,0.45)]">
            <input
              id="kode-cek"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="LS-XXXX-XXXX"
              autoCapitalize="characters"
              className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-3 font-semibold tracking-wide sm:px-4 sm:tracking-wider text-ink-deep placeholder:font-normal placeholder:text-slate-wet/50 focus:outline-none"
            />
            <button type="submit" className="h-11 shrink-0 rounded-full bg-brand-600 px-6 font-bold text-white transition hover:bg-brand-900">
              Cek
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

function Lokasi({ s }) {
  const libur = (s.hari_libur || []).map((d) => NAMA_HARI[d]);
  return (
    <section id="lokasi" className="scroll-mt-16 rounded-t-[2rem] bg-white sm:rounded-t-[3rem]">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:py-20 md:grid-cols-2 md:items-center">
        <div>
          <h2 className={cn(JUDUL_BAGIAN, 'text-brand-900')}>Mampir ke outlet</h2>
          <p className="mt-4 flex gap-2.5 text-brand-900">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" /> {s.outlet_alamat}
          </p>
          <p className="mt-2 flex gap-2.5 text-brand-900">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <span>
              Buka {jam(s.jam_buka)}–{jam(s.jam_tutup)} WIB
              {libur.length ? `, libur setiap ${libur.join(' & ')}` : ', setiap hari'}
            </span>
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row md:flex-col md:items-stretch">
          {s.whatsapp && (
            <a
              href={waLink(s.whatsapp, 'Halo Lave Streat, saya mau tanya soal cuci sepatu.')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-success px-5 font-semibold text-white hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp {nomorTampil(s.whatsapp)}
            </a>
          )}
          <a
            href={mapsLink({ lat: s.outlet_lat, lng: s.outlet_lng, alamat: s.outlet_alamat })}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-brand-200 px-5 font-semibold text-brand-900 hover:bg-brand-light"
          >
            <MapPin className="h-4 w-4" /> Buka di Google Maps
          </a>
          {s.instagram && (
            <a
              href={`https://instagram.com/${s.instagram}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-brand-200 px-5 font-semibold text-brand-900 hover:bg-brand-light"
            >
              <AtSign className="h-4 w-4" /> {s.instagram}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
