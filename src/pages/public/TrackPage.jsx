import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Copy, MessageCircle, PartyPopper, Truck, Store, RefreshCw } from 'lucide-react';
import { getOrderByKode, urlFoto } from '../../lib/api';
import { usePublicData } from '../../context/PublicDataContext';
import { useToast } from '../../context/ToastContext';
import { PageLoader, ErrorBox, ProgressSteps } from '../../components/common/Controls';
import { BeforeAfter } from '../../components/common/BeforeAfter';
import { LANGKAH, STATUS } from '../../lib/status';
import { hariRelatif, jam, rentangJam, rupiah, tanggalPendek, waktuSiap, waktuSingkat, waLink } from '../../lib/format';
import { useJudul } from '../../lib/head';

export function TrackPage() {
  const { kode } = useParams();
  // Halaman pesanan berisi nama pelanggan: jangan diindeks mesin pencari
  useJudul(kode ? `Pesanan ${kode}` : 'Cek pesanan', { noindex: Boolean(kode) });
  if (!kode) return <FormKode />;
  return <DetailPesanan kode={kode} />;
}

function FormKode({ salah }) {
  const [kode, setKode] = useState('');
  const navigate = useNavigate();
  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <h1 className="font-display font-extrabold text-2xl text-brand-900">Cek pesanan</h1>
      {salah ? (
        <p className="text-sm text-danger mt-2">Kode <b>{salah}</b> tidak ditemukan. Periksa lagi kodenya.</p>
      ) : (
        <p className="text-sm text-slate-wet mt-1">Kode ada di pesan konfirmasi saat kamu memesan.</p>
      )}
      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (kode.trim()) navigate(`/cek/${encodeURIComponent(kode.trim().toUpperCase())}`);
        }}
      >
        <label htmlFor="kode" className="sr-only">Kode pesanan</label>
        <input
          id="kode"
          value={kode}
          onChange={(e) => setKode(e.target.value)}
          placeholder="LS-XXXX-XXXX"
          autoCapitalize="characters"
          className="flex-1 min-w-0 h-12 rounded-full px-5 border border-brand-200 bg-white font-semibold tracking-wider placeholder:font-normal placeholder:text-slate-wet/50 focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
        />
        <button type="submit" className="h-12 px-6 shrink-0 rounded-full bg-brand-600 text-white font-bold hover:bg-brand-900">
          Cek
        </button>
      </form>
    </div>
  );
}

function DetailPesanan({ kode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const baru = searchParams.get('baru') === '1';
  const [state, setState] = useState({ loading: true, error: null, order: null });
  const { data } = usePublicData() || {};
  const s = data?.settings;

  const muat = useCallback(
    async (diam = false) => {
      if (!diam) setState((x) => ({ ...x, loading: true, error: null }));
      try {
        const order = await getOrderByKode(kode);
        setState({ loading: false, error: null, order });
      } catch (e) {
        if (!diam) setState({ loading: false, error: e.message, order: null });
      }
    },
    [kode]
  );

  // Perbarui tiap menit selama halaman terlihat, dan langsung saat pelanggan kembali ke tab ini
  // (misalnya setelah membuka WhatsApp). Tidak memanggil server saat tab tersembunyi.
  useEffect(() => {
    muat();
    const terlihat = () => document.visibilityState === 'visible';
    const t = setInterval(() => terlihat() && muat(true), 60000);
    const onTampil = () => terlihat() && muat(true);
    document.addEventListener('visibilitychange', onTampil);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onTampil);
    };
  }, [muat]);

  if (state.loading) return <PageLoader />;
  if (state.error) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <ErrorBox message={state.error} onRetry={() => muat()} />
      </div>
    );
  }
  if (!state.order) return <FormKode salah={kode} />;

  const o = state.order;
  const link = `${window.location.origin}/cek/${o.kode}`;

  return (
    <div className="max-w-md mx-auto px-4 py-8">
      {baru && <Konfirmasi o={o} s={s} link={link} onTutup={() => setSearchParams({}, { replace: true })} />}

      <Utama o={o} s={s} />

      <Progres status={o.status} />

      <FotoHasil foto={o.foto} />

      <dl className="mt-6 rounded-card bg-white border border-brand-200 divide-y divide-brand-200/70 text-sm">
        <Baris label="Kode">
          <span className="font-mono font-bold tracking-wider">{o.kode}</span>
        </Baris>
        {o.metode === 'jemput_antar' ? (
          <>
            <Baris label="Dijemput">
              {o.jemput ? `${tanggalPendek(o.jemput.tanggal)} · ${rentangJam(o.jemput.mulai, o.jemput.selesai)}` : '–'}
            </Baris>
            <Baris label="Diantar">
              {o.antar ? (
                `${tanggalPendek(o.antar.tanggal)} · ${rentangJam(o.antar.mulai, o.antar.selesai)}`
              ) : (
                <span className="text-slate-wet">Dijadwalkan admin saat sepatu siap</span>
              )}
            </Baris>
            {o.area && <Baris label="Area">{o.area}</Baris>}
          </>
        ) : (
          <Baris label="Kamu datang">{o.tanggal_datang ? tanggalPendek(o.tanggal_datang) : '–'}</Baris>
        )}
        <Baris label="Pesanan">
          <ul className="text-right">
            {(o.items || []).map((i) => (
              <li key={i.nama}>
                {i.qty}× {i.nama}
              </li>
            ))}
          </ul>
        </Baris>
        <Baris label="Total">
          <span className="font-bold">{rupiah(o.total)}</span>
          <span className="block text-xs text-slate-wet font-normal">Bayar saat serah terima</span>
        </Baris>
      </dl>

      <div className="mt-5 flex flex-col gap-2">
        {s?.whatsapp && (
          <a
            href={waLink(s.whatsapp, `Halo Lave Streat, saya mau tanya soal pesanan ${o.kode}.`)}
            target="_blank"
            rel="noreferrer"
            className="h-11 rounded-full border border-brand-200 bg-white text-brand-900 font-semibold inline-flex items-center justify-center gap-2 hover:bg-brand-100"
          >
            <MessageCircle className="w-4 h-4" /> Tanya soal pesanan ini
          </a>
        )}
        <button
          type="button"
          onClick={() => muat()}
          className="h-10 text-sm text-slate-wet inline-flex items-center justify-center gap-1.5 hover:text-brand-900"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Perbarui
        </button>
      </div>
    </div>
  );
}

function Konfirmasi({ o, s, link, onTutup }) {
  const { showToast } = useToast();
  const pesan = `Halo Lave Streat, saya ${o.nama} baru pesan cuci sepatu.\nKode: ${o.kode}\nCek pesanan: ${link}`;
  async function salin() {
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link pesanan disalin');
    } catch {
      showToast('Gagal menyalin. Tekan lama link di browser untuk menyalin.', 'danger');
    }
  }
  return (
    <div className="mb-6 rounded-card bg-success/10 border border-success/30 p-5">
      <p className="font-bold text-success inline-flex items-center gap-2">
        <PartyPopper className="w-5 h-5" /> Pesanan diterima!
      </p>
      <p className="text-sm text-brand-900 mt-1">
        Simpan link halaman ini. Di sini kamu bisa lihat kapan sepatumu siap.
      </p>
      <div className="mt-4 grid gap-2">
        {s?.whatsapp && (
          <a
            href={waLink(s.whatsapp, pesan)}
            target="_blank"
            rel="noreferrer"
            className="h-11 rounded-full bg-success text-white font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90"
          >
            <MessageCircle className="w-4 h-4" /> Kirim konfirmasi ke WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={salin}
          className="h-11 rounded-full border border-brand-200 bg-white text-brand-900 font-semibold inline-flex items-center justify-center gap-2 hover:bg-brand-100"
        >
          <Copy className="w-4 h-4" /> Salin link
        </button>
        <button type="button" onClick={onTutup} className="text-xs text-slate-wet hover:text-brand-900 mt-1">
          Tutup
        </button>
      </div>
    </div>
  );
}

function Utama({ o, s }) {
  const w = waktuSiap(o.siap_pada);
  const jamOutlet = s ? `${jam(s.jam_buka)}–${jam(s.jam_tutup)} WIB` : '';

  if (o.status === 'dibatalkan') {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-slate-wet">Halo {o.nama},</p>
        <h1 className="font-display font-extrabold text-2xl text-danger mt-1">Pesanan dibatalkan</h1>
        <p className="text-sm text-slate-wet mt-2">Kalau ini keliru, chat kami di WhatsApp.</p>
      </div>
    );
  }
  if (o.status === 'selesai') {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-slate-wet">Halo {o.nama},</p>
        <h1 className="font-display font-extrabold text-2xl text-brand-900 mt-1">Selesai. Terima kasih!</h1>
        <p className="text-sm text-slate-wet mt-2">Semoga sepatunya awet. Sampai jumpa lagi.</p>
      </div>
    );
  }
  if (o.status === 'siap') {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-slate-wet">Halo {o.nama},</p>
        <h1 className="font-display font-extrabold text-3xl text-success mt-1">Sepatumu sudah siap!</h1>
        {o.metode === 'datang_sendiri' ? (
          <p className="text-brand-900 mt-3 inline-flex items-center gap-2">
            <Store className="w-5 h-5 text-brand-600" /> Ambil di outlet, buka {jamOutlet}
          </p>
        ) : o.antar ? (
          <p className="text-brand-900 mt-3 inline-flex items-center gap-2">
            <Truck className="w-5 h-5 text-brand-600" /> Diantar {hariRelatif(o.antar.tanggal).toLowerCase()},{' '}
            {rentangJam(o.antar.mulai, o.antar.selesai)}
          </p>
        ) : (
          <p className="text-brand-900 mt-3">Kami segera kabari jadwal antarnya.</p>
        )}
      </div>
    );
  }
  return (
    <div className="text-center py-4">
      <p className="text-sm text-slate-wet">Halo {o.nama}, sepatumu siap</p>
      <h1 className="font-display font-extrabold text-[2rem] leading-tight text-brand-900 mt-1">{w.tanggal}</h1>
      <p className="font-display font-extrabold text-4xl text-brand-600 mt-1 tabular-nums">{w.jam}</p>
      {o.siap_diubah && (
        <p className="mt-3 inline-block rounded-full bg-accent-gold/25 text-brand-900 text-xs font-semibold px-3 py-1">
          Waktu siap diperbarui
        </p>
      )}
    </div>
  );
}

function Progres({ status }) {
  if (status === 'dibatalkan') return null;
  return (
    <ProgressSteps
      className="mt-6"
      steps={LANGKAH.map((l) => STATUS[l].label)}
      current={LANGKAH.indexOf(status)}
      label="Status pesanan"
    />
  );
}

function FotoHasil({ foto }) {
  if (!foto || (!foto.before && !foto.after)) return null;
  const hapus = [foto.before, foto.after].filter(Boolean).map((f) => f.hapus_pada).sort()[0];
  const dua = foto.before && foto.after;
  return (
    <section className="mt-6">
      <h2 className="font-bold text-brand-900 mb-2">{foto.after ? 'Before & after' : 'Foto sebelum dicuci'}</h2>
      <BeforeAfter before={foto.before && urlFoto(foto.before.path)} after={foto.after && urlFoto(foto.after.path)} />
      <p className="mt-2 text-xs text-slate-wet">
        {foto.after
          ? `${dua ? 'Geser garisnya untuk membandingkan. ' : ''}Simpan fotonya sebelum ${waktuSingkat(hapus)}, setelah itu dihapus otomatis.`
          : 'Foto sesudah muncul di sini saat sepatumu siap.'}
      </p>
    </section>
  );
}

function Baris({ label, children }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-3">
      <dt className="text-slate-wet shrink-0">{label}</dt>
      <dd className="text-brand-900 text-right font-medium">{children}</dd>
    </div>
  );
}

