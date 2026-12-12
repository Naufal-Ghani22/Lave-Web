import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Truck, Store, LocateFixed, Check, ChevronDown, ChevronLeft, Clock, ArrowRight } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import { Stepper, Pilihan, Spinner, PageLoader, ErrorBox, Textarea, ProgressSteps } from '../../components/common/Controls';
import { CalendarMonth } from '../../components/common/CalendarMonth';
import { Input } from '../../components/common/Input';
import { createOrder, getPublicSlots } from '../../lib/api';
import { hitungSiap, isHariBuka, naive, nowNaive, totalHari } from '../../lib/estimate';
import {
  rupiah, hariRelatif, rentangJam, todayWIB, nowWIBMinutes, timeToMinutes, waktuSiap, jam
} from '../../lib/format';
import { cn } from '../../lib/utils';
import { useJudul } from '../../lib/head';

const KUNCI_KONTAK = 'lave_kontak';

// Tiga langkah = tiga pertanyaan. Langkah aktif disimpan di URL (?langkah=2)
// supaya tombol "kembali" di HP mundur satu langkah, bukan keluar dari form.
const LANGKAH = [
  { nama: 'Sepatu', judul: 'Mau cuci apa?', sub: 'Bayar nanti saat sepatu diserahkan.' },
  { nama: 'Jadwal', judul: 'Sepatunya gimana?', sub: null },
  { nama: 'Kontak', judul: 'Nama & WhatsApp', sub: 'Untuk konfirmasi pesanan. Tidak perlu daftar akun.' }
];
const NAMA_LANGKAH = LANGKAH.map((l) => l.nama);

function bacaKontak() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_KONTAK)) || {};
  } catch {
    return {};
  }
}

function waValid(v) {
  let n = String(v || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  return /^628\d{7,12}$/.test(n);
}

// Lompat ke atas tanpa animasi (html memakai scroll-behavior: smooth)
function keAtas() {
  const html = document.documentElement;
  const semula = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  html.style.scrollBehavior = semula;
}

export function OrderPage() {
  const { loading, error, data, reload } = usePublicData();
  useJudul('Pesan cuci sepatu');
  if (loading) return <PageLoader />;
  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <ErrorBox message={error} onRetry={reload} />
      </div>
    );
  }
  return <OrderForm data={data} />;
}

function OrderForm({ data }) {
  const { settings: s, services, areas } = data;
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const tersimpan = useMemo(bacaKontak, []);
  const judulRef = useRef(null);
  const waRef = useRef(null);

  const utama = services.filter((x) => x.jenis === 'utama');
  const addons = services.filter((x) => x.jenis === 'addon');

  const [qty, setQty] = useState({});
  const [bukaAddon, setBukaAddon] = useState(false);
  const [metode, setMetode] = useState(null);
  const [areaId, setAreaId] = useState(areas.length === 1 ? areas[0].id : null);
  const [slotId, setSlotId] = useState(null);
  const [tanggalJemput, setTanggalJemput] = useState(null);
  const [alamat, setAlamat] = useState('');
  const [lokasi, setLokasi] = useState({ status: 'idle', lat: null, lng: null });
  const [tanggalDatang, setTanggalDatang] = useState(null);
  const [nama, setNama] = useState(tersimpan.nama || '');
  const [wa, setWa] = useState(tersimpan.wa || '');
  const [bukaCatatan, setBukaCatatan] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [website, setWebsite] = useState('');
  const [slots, setSlots] = useState({ loading: false, error: null, list: [] });
  const [mengirim, setMengirim] = useState(false);
  const [errorKirim, setErrorKirim] = useState(null);

  const muatSlot = useCallback(async () => {
    setSlots((x) => ({ ...x, loading: true, error: null }));
    try {
      const list = await getPublicSlots();
      setSlots({ loading: false, error: null, list });
    } catch (e) {
      setSlots({ loading: false, error: e.message, list: [] });
    }
  }, []);

  // Jadwal jemput dimuat di awal supaya langsung muncul di langkah 2
  useEffect(() => {
    muatSlot();
  }, [muatSlot]);

  const pasang = utama.reduce((n, x) => n + (qty[x.id] || 0), 0);

  function ubahQty(id, n, jenis) {
    setErrorKirim(null);
    setQty((q) => {
      const baru = { ...q, [id]: Math.max(0, n) };
      if (jenis === 'utama') {
        const total = utama.reduce((t, x) => t + (baru[x.id] || 0), 0);
        for (const a of addons) if ((baru[a.id] || 0) > total) baru[a.id] = total;
      }
      return baru;
    });
  }

  function pilihSlot(id) {
    setErrorKirim(null);
    setSlotId(id);
  }

  // Ganti tanggal jemput di kalender: jam yang dipilih di tanggal lain dilepas
  function pilihTanggalJemput(d) {
    setTanggalJemput(d);
    if (slot && slot.tanggal !== d) setSlotId(null);
  }

  const dipilih = services.filter((x) => (qty[x.id] || 0) > 0).map((x) => ({ ...x, qty: qty[x.id] }));
  const subtotal = Math.max(0, dipilih.reduce((t, x) => t + x.harga * x.qty, 0));
  const area = areas.find((a) => a.id === areaId);
  const ongkir = metode === 'jemput_antar' && area ? area.ongkir : 0;
  const total = subtotal + ongkir;
  const hari = totalHari(dipilih);
  const slot = slots.list.find((x) => x.id === slotId);

  // Hari datang: hari buka dalam 14 hari ke depan. Hari ini hanya jika outlet belum tutup.
  const pilihanHari = useMemo(() => {
    const out = [];
    for (let i = 0; i < 14; i++) {
      const d = todayWIB(i);
      if (!isHariBuka(d, s)) continue;
      if (i === 0 && nowWIBMinutes() >= timeToMinutes(s.jam_tutup)) continue;
      out.push(d);
    }
    return out;
  }, [s]);

  let diterima = null;
  if (metode === 'jemput_antar' && slot) diterima = naive(slot.tanggal, slot.jam_selesai);
  if (metode === 'datang_sendiri' && tanggalDatang) {
    diterima = Math.max(naive(tanggalDatang, s.jam_buka), nowNaive());
  }
  const siapIso = pasang > 0 && diterima != null ? hitungSiap(diterima, hari, s) : null;

  // Apa yang masih kurang di tiap langkah (null = langkah itu sudah lengkap)
  function cekKurang(n) {
    if (n === 1) return pasang === 0 ? 'Pilih treatment dulu' : null;
    if (n === 2) {
      if (!metode) return 'Pilih: dijemput atau antar sendiri';
      if (metode === 'jemput_antar') {
        if (!areaId) return 'Pilih area kamu';
        if (!slot) return 'Pilih jadwal jemput';
        if (alamat.trim().length < 8) return 'Tulis alamat jemput';
      }
      if (metode === 'datang_sendiri' && !tanggalDatang) return 'Pilih hari kamu datang';
      return null;
    }
    if (nama.trim().length < 2) return 'Isi nama kamu';
    if (!waValid(wa)) return 'Isi nomor WhatsApp yang benar';
    return null;
  }

  // Langkah yang diminta URL dibatasi sampai langkah pertama yang belum lengkap
  const diminta = Math.min(3, Math.max(1, Number(searchParams.get('langkah')) || 1));
  const maksLangkah = cekKurang(1) ? 1 : cekKurang(2) ? 2 : 3;
  const langkah = Math.min(diminta, maksLangkah);
  const kurang = cekKurang(langkah);
  // Berapa entri riwayat di belakang yang masih langkah-langkah form ini
  const mundurTersedia = location.state?.mundur || 0;

  function keLangkah(n, { ganti = false, mundur = 0 } = {}) {
    navigate(
      { pathname: location.pathname, search: n > 1 ? `?langkah=${n}` : '' },
      { replace: ganti, state: mundur ? { mundur } : null }
    );
  }

  function kembaliKe(n) {
    const jarak = langkah - n;
    if (jarak <= 0) return;
    if (jarak <= mundurTersedia) navigate(-jarak);
    else keLangkah(n, { ganti: true });
  }

  // Samakan URL kalau langkah yang diminta belum boleh dibuka (misal setelah reload)
  useEffect(() => {
    if (diminta !== langkah) keLangkah(langkah, { ganti: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diminta, langkah]);

  // Pindah langkah: kembali ke atas, fokus ke judul pertanyaan
  const langkahAwal = useRef(langkah);
  useEffect(() => {
    if (langkahAwal.current === langkah) return;
    langkahAwal.current = langkah;
    keAtas();
    judulRef.current?.focus({ preventScroll: true });
  }, [langkah]);

  function lanjut() {
    if (kurang || mengirim) return;
    if (langkah < 3) keLangkah(langkah + 1, { mundur: mundurTersedia + 1 });
    else kirim();
  }

  function pakaiLokasi() {
    if (!navigator.geolocation) {
      setLokasi({ status: 'error', lat: null, lng: null });
      return;
    }
    setLokasi({ status: 'loading', lat: null, lng: null });
    navigator.geolocation.getCurrentPosition(
      (pos) => setLokasi({ status: 'ok', lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setLokasi({ status: 'error', lat: null, lng: null }),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  async function kirim() {
    if (cekKurang(1) || cekKurang(2) || cekKurang(3) || mengirim) return;
    setMengirim(true);
    setErrorKirim(null);
    try {
      const kode = await createOrder({
        nama: nama.trim(),
        whatsapp: wa,
        metode,
        items: dipilih.map((x) => ({ service_id: x.id, qty: x.qty })),
        area_id: metode === 'jemput_antar' ? areaId : null,
        alamat: metode === 'jemput_antar' ? alamat.trim() : null,
        lat: metode === 'jemput_antar' ? lokasi.lat : null,
        lng: metode === 'jemput_antar' ? lokasi.lng : null,
        slot_id: metode === 'jemput_antar' ? slotId : null,
        tanggal_datang: metode === 'datang_sendiri' ? tanggalDatang : null,
        catatan: catatan.trim() || null,
        website
      });
      try {
        localStorage.setItem(KUNCI_KONTAK, JSON.stringify({ nama: nama.trim(), wa }));
      } catch {
        /* abaikan */
      }
      // Ganti entri riwayat langkah terakhir supaya "kembali" tidak membuka form kosong
      navigate(`/cek/${kode}?baru=1`, { replace: true });
    } catch (e) {
      setErrorKirim(e.message);
      showToast(e.message, 'danger');
      // Jadwal keburu penuh: kosongkan pilihan, otomatis kembali ke langkah 2
      if (/jadwal/i.test(e.message)) {
        setSlotId(null);
        muatSlot();
      }
    } finally {
      setMengirim(false);
    }
  }

  // Kalender jemput: tanggal yang punya slot. Default ke tanggal slot terpilih atau tanggal pertama.
  const tanggalAdaSlot = useMemo(() => [...new Set(slots.list.map((x) => x.tanggal))], [slots.list]);
  const tglJemput =
    (tanggalJemput && tanggalAdaSlot.includes(tanggalJemput) ? tanggalJemput : null) ||
    slot?.tanggal ||
    tanggalAdaSlot[0] ||
    null;
  const slotHariItu = slots.list.filter((x) => x.tanggal === tglJemput);

  const info = LANGKAH[langkah - 1];

  return (
    <div className="pb-44">
      {/* Progress bar: selalu terlihat di atas saat menggulir */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-brand-200/60">
        <div className="max-w-xl mx-auto px-4 pt-2.5 pb-1">
          <ProgressSteps
            steps={NAMA_LANGKAH}
            current={langkah - 1}
            onSelect={(i) => kembaliKe(i + 1)}
            label={`Langkah ${langkah} dari ${LANGKAH.length}`}
          />
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 pt-4">
        {langkah > 1 ? (
          <button
            type="button"
            onClick={() => kembaliKe(langkah - 1)}
            className="-ml-1.5 h-9 pr-2 inline-flex items-center gap-0.5 text-sm font-semibold text-brand-600 rounded-md active:opacity-70"
          >
            <ChevronLeft className="w-5 h-5" /> Kembali
          </button>
        ) : (
          <p className="h-9 flex items-center text-sm font-semibold text-slate-wet">Pesan cuci sepatu</p>
        )}
        <h1 ref={judulRef} tabIndex={-1} className="font-display font-extrabold text-2xl text-brand-900 outline-none">
          {info.judul}
        </h1>
        {info.sub && <p className="text-sm text-slate-wet mt-1">{info.sub}</p>}

        <div className="mt-5">
          {/* 1. Layanan */}
          {langkah === 1 && (
            <>
              <ul className="flex flex-col gap-2">
                {utama.map((x) => (
                  <li
                    key={x.id}
                    className={cn(
                      'flex items-center gap-3 rounded-card border p-3 transition',
                      qty[x.id] ? 'border-brand-600 bg-brand-light shadow-[inset_0_0_0_1px_#2F6FED]' : 'border-brand-200'
                    )}
                  >
                    {x.foto && <img src={x.foto} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0 bg-brand-100" loading="lazy" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-brand-900 leading-tight">{x.nama}</p>
                      <p className="text-xs text-slate-wet line-clamp-3">{x.deskripsi}</p>
                      <p className="text-sm mt-0.5">
                        <span className="font-bold text-brand-600">{rupiah(x.harga)}</span>
                        <span className="block sm:inline text-slate-wet text-xs whitespace-nowrap">
                          <span className="hidden sm:inline"> · </span>Siap ±{x.durasi_hari} hari
                        </span>
                      </p>
                    </div>
                    <Stepper value={qty[x.id] || 0} onChange={(n) => ubahQty(x.id, n, 'utama')} label={x.nama} />
                  </li>
                ))}
              </ul>

              {addons.length > 0 && pasang > 0 && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setBukaAddon((v) => !v)}
                    className="w-full text-left text-sm font-semibold text-brand-600 inline-flex items-center justify-between gap-2 rounded-card border border-dashed border-brand-200 bg-white/60 px-3 py-3"
                    aria-expanded={bukaAddon}
                  >
                    Sepatu putih, suede, kulit, boots, atau sepatu anak?
                    <ChevronDown className={cn('w-4 h-4 shrink-0 transition', bukaAddon && 'rotate-180')} />
                  </button>
                  {bukaAddon && (
                    <ul className="mt-2 flex flex-col gap-2">
                      {addons.map((x) => (
                        <li
                          key={x.id}
                          className={cn(
                            'flex min-h-[3.5rem] items-center gap-3 rounded-card border px-3 py-2 transition',
                            qty[x.id] ? 'border-brand-600 bg-brand-light shadow-[inset_0_0_0_1px_#2F6FED]' : 'border-brand-200 bg-white'
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-brand-900 text-sm leading-tight">{x.nama}</p>
                            <p className="text-xs text-slate-wet">
                              {x.harga >= 0 ? '+' : ''}
                              {rupiah(x.harga)} per pasang
                              {x.durasi_hari > 0 && <span className="whitespace-nowrap"> · +{x.durasi_hari} hari</span>}
                            </p>
                          </div>
                          <Stepper value={qty[x.id] || 0} onChange={(n) => ubahQty(x.id, n, 'addon')} max={pasang} label={x.nama} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}

          {/* 2. Cara serah & jadwal */}
          {langkah === 2 && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Pilihan
                  tegak
                  aktif={metode === 'jemput_antar'}
                  onClick={() => setMetode('jemput_antar')}
                  icon={Truck}
                  judul="Dijemput & diantar balik"
                  sub={areas.length ? `Ongkir mulai ${rupiah(Math.min(...areas.map((a) => a.ongkir)))}` : 'Belum tersedia'}
                  disabled={!areas.length}
                />
                <Pilihan
                  tegak
                  aktif={metode === 'datang_sendiri'}
                  onClick={() => setMetode('datang_sendiri')}
                  icon={Store}
                  judul="Antar & ambil sendiri"
                  sub="Gratis, ke outlet"
                />
              </div>

              {metode === 'jemput_antar' && (
                <div className="mt-6 grid gap-6">
                  {areas.length > 1 && (
                    <div>
                      <p className="text-sm font-semibold text-brand-900 mb-2">Area kamu</p>
                      <div className="grid grid-cols-2 gap-2">
                        {areas.map((a) => (
                          <Pilihan
                            key={a.id}
                            aktif={areaId === a.id}
                            onClick={() => setAreaId(a.id)}
                            judul={a.nama}
                            sub={`+${rupiah(a.ongkir)} ongkir`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-slate-wet mt-2">Di luar area ini? Chat kami di WhatsApp dulu.</p>
                    </div>
                  )}

                  <div>
                    <p className="text-sm font-semibold text-brand-900 mb-2">Kapan dijemput?</p>
                    {slots.loading && <Spinner />}
                    {slots.error && <ErrorBox message={slots.error} onRetry={muatSlot} />}
                    {!slots.loading && !slots.error && slots.list.length === 0 && (
                      <p className="text-sm rounded-card bg-sand-100 text-brand-900 p-3">
                        Jadwal jemput sedang penuh. Pilih “antar sendiri” atau chat kami di WhatsApp.
                      </p>
                    )}
                    {slots.list.length > 0 && (
                      <>
                        <CalendarMonth
                          tersedia={tanggalAdaSlot}
                          dipilih={tglJemput}
                          onPilih={pilihTanggalJemput}
                          label="Tanggal jemput"
                        />
                        {tglJemput && (
                          <div className="mt-4">
                            <p className="text-sm text-slate-wet mb-2">
                              Jam jemput · <span className="font-semibold text-brand-900">{hariRelatif(tglJemput)}</span>
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              {slotHariItu.map((x) => (
                                <Pilihan
                                  key={x.id}
                                  aktif={slotId === x.id}
                                  onClick={() => pilihSlot(x.id)}
                                  judul={rentangJam(x.jam_mulai, x.jam_selesai)}
                                  sub={x.sisa <= 2 ? `Sisa ${x.sisa} tempat` : 'Tersedia'}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div>
                    <Textarea
                      id="alamat"
                      label="Alamat jemput"
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, patokan"
                      maxLength={300}
                      rows={2}
                      autoComplete="street-address"
                    />
                    <button
                      type="button"
                      onClick={pakaiLokasi}
                      className="mt-1 h-10 text-sm font-semibold text-brand-600 inline-flex items-center gap-1.5 hover:underline disabled:opacity-60"
                      disabled={lokasi.status === 'loading'}
                    >
                      {lokasi.status === 'ok' ? <Check className="w-4 h-4 text-success" /> : <LocateFixed className="w-4 h-4" />}
                      {lokasi.status === 'ok'
                        ? 'Lokasi tersimpan (opsional)'
                        : lokasi.status === 'loading'
                          ? 'Mencari lokasi…'
                          : 'Pakai lokasi saya (opsional)'}
                    </button>
                    {lokasi.status === 'error' && (
                      <p className="text-xs text-slate-wet">Lokasi tidak bisa diambil. Alamat saja sudah cukup.</p>
                    )}
                  </div>
                </div>
              )}

              {metode === 'datang_sendiri' && (
                <div className="mt-6">
                  <p className="text-sm font-semibold text-brand-900 mb-2">Kapan kamu datang?</p>
                  <CalendarMonth
                    tersedia={pilihanHari}
                    dipilih={tanggalDatang}
                    onPilih={setTanggalDatang}
                    label="Tanggal datang ke outlet"
                  />
                  {tanggalDatang && (
                    <p className="mt-3 text-sm text-slate-wet">
                      Datang · <span className="font-semibold text-brand-900">{hariRelatif(tanggalDatang)}</span>
                    </p>
                  )}
                  <p className="text-xs text-slate-wet mt-3 flex gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0 mt-px" />
                    <span>
                      Outlet buka {jam(s.jam_buka)}–{jam(s.jam_tutup)} WIB. {s.outlet_alamat}
                    </span>
                  </p>
                </div>
              )}
            </>
          )}

          {/* 3. Kontak */}
          {langkah === 3 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="nama"
                  label="Nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      waRef.current?.focus();
                    }
                  }}
                  autoComplete="name"
                  enterKeyHint="next"
                  maxLength={60}
                  placeholder="Nama kamu"
                />
                <Input
                  ref={waRef}
                  id="wa"
                  label="Nomor WhatsApp"
                  type="tel"
                  inputMode="tel"
                  value={wa}
                  onChange={(e) => setWa(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      lanjut();
                    }
                  }}
                  autoComplete="tel"
                  enterKeyHint="send"
                  placeholder="0812 3456 7890"
                />
              </div>
              {/* Jebakan bot: tidak terlihat oleh manusia */}
              <div className="absolute -left-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
              {!bukaCatatan ? (
                <button type="button" onClick={() => setBukaCatatan(true)} className="mt-2 h-10 text-sm font-semibold text-brand-600 hover:underline">
                  + Tambah catatan
                </button>
              ) : (
                <Textarea
                  id="catatan"
                  label="Catatan (opsional)"
                  className="mt-4"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Misal: tali sepatu ikut dicuci, sol sudah lepas sedikit"
                />
              )}
            </>
          )}
        </div>
      </div>

      <BarBawah
        langkah={langkah}
        pasang={pasang}
        hari={hari}
        siapIso={siapIso}
        total={total}
        ongkir={ongkir}
        kurang={kurang}
        errorKirim={errorKirim}
        mengirim={mengirim}
        onLanjut={lanjut}
      />
    </div>
  );
}


function BarBawah({ langkah, pasang, hari, siapIso, total, ongkir, kurang, errorKirim, mengirim, onLanjut }) {
  const w = siapIso ? waktuSiap(siapIso) : null;
  const terakhir = langkah === 3;
  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-brand-200 shadow-[0_-8px_24px_rgba(10,61,102,0.08)]">
      <div className="max-w-xl mx-auto px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-display font-extrabold text-xl text-brand-900 tabular-nums leading-tight">{rupiah(total)}</p>
            <p className="text-sm text-brand-900 leading-snug truncate">
              {w ? (
                <>
                  <span className="text-slate-wet">Siap </span>
                  <span className="font-semibold">
                    {hariRelatif(w.dateStr)} · {w.jam}
                  </span>
                </>
              ) : pasang > 0 ? (
                <>
                  <span className="text-slate-wet">Siap </span>
                  <span className="font-semibold">± {hari} hari</span>
                </>
              ) : (
                <span className="text-slate-wet">Belum ada pilihan</span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onLanjut}
            disabled={Boolean(kurang) || mengirim}
            className="h-12 px-6 rounded-full bg-brand-600 text-white font-bold inline-flex items-center gap-2 shrink-0 hover:bg-brand-900 active:scale-[0.97] transition disabled:bg-brand-200 disabled:text-brand-900/60 disabled:pointer-events-none"
          >
            {mengirim && <Spinner className="text-white w-4 h-4" />}
            {terakhir ? 'Pesan' : 'Lanjut'}
            {!terakhir && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
        {(errorKirim || kurang || ongkir > 0) && (
          <p className={cn('text-xs mt-1.5', errorKirim ? 'text-danger font-medium' : 'text-slate-wet')} role={errorKirim ? 'alert' : undefined}>
            {errorKirim || kurang || `Sudah termasuk ongkir antar-jemput ${rupiah(ongkir)}`}
          </p>
        )}
      </div>
    </div>
  );
}
