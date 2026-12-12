import React, { useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { PageLoader, ErrorBox, Textarea, Chip, Spinner } from '../../components/common/Controls';
import { AdminTitle } from './AdminLayout';
import { useToast } from '../../context/ToastContext';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { changePassword, getSettings, updateSettings } from '../../lib/api';
import { NAMA_HARI, tanggalPendek, todayWIB } from '../../lib/format';

const FIELD = [
  'outlet_nama', 'outlet_alamat', 'outlet_lat', 'outlet_lng', 'whatsapp', 'instagram', 'jam_buka', 'jam_tutup',
  'hari_libur', 'tanggal_libur', 'min_jam_sebelum_slot', 'hero_judul', 'hero_sub'
];

export function SettingsPage() {
  const { showToast } = useToast();
  const [state, setState] = useState({ loading: true, error: null });
  const [f, setF] = useState(null);
  const [proses, setProses] = useState(false);
  const [libur, setLibur] = useState('');

  useEffect(() => {
    getSettings()
      .then((s) => {
        const awal = {};
        for (const k of FIELD) awal[k] = s[k];
        awal.jam_buka = s.jam_buka?.slice(0, 5);
        awal.jam_tutup = s.jam_tutup?.slice(0, 5);
        setF(awal);
        setState({ loading: false, error: null });
      })
      .catch((e) => setState({ loading: false, error: e.message }));
  }, []);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} />;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function simpan(e) {
    e.preventDefault();
    let wa = String(f.whatsapp || '').replace(/\D/g, '');
    if (wa.startsWith('0')) wa = '62' + wa.slice(1);
    if (wa && !/^62\d{8,13}$/.test(wa)) {
      showToast('Nomor WhatsApp outlet belum benar.', 'danger');
      return;
    }
    if (f.jam_tutup <= f.jam_buka) {
      showToast('Jam tutup harus setelah jam buka.', 'danger');
      return;
    }
    const lat = f.outlet_lat === '' || f.outlet_lat == null ? null : Number(f.outlet_lat);
    const lng = f.outlet_lng === '' || f.outlet_lng == null ? null : Number(f.outlet_lng);
    if ((lat != null && Number.isNaN(lat)) || (lng != null && Number.isNaN(lng))) {
      showToast('Koordinat harus angka, contoh -7.4338', 'danger');
      return;
    }
    setProses(true);
    try {
      await updateSettings({
        ...f,
        whatsapp: wa,
        instagram: String(f.instagram || '').replace(/^@/, '').trim(),
        outlet_lat: lat,
        outlet_lng: lng,
        min_jam_sebelum_slot: Number(f.min_jam_sebelum_slot) || 0
      });
      showToast('Pengaturan disimpan');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <AdminTitle>Pengaturan</AdminTitle>

      <form onSubmit={simpan} className="grid gap-4">
        <Kartu judul="Jam buka">
          <div className="grid grid-cols-2 gap-3">
            <Input id="jam_buka" label="Buka" type="time" value={f.jam_buka} onChange={set('jam_buka')} />
            <Input id="jam_tutup" label="Tutup" type="time" value={f.jam_tutup} onChange={set('jam_tutup')} />
          </div>
          <p className="text-sm font-semibold text-brand-900 mt-4 mb-2">Libur setiap minggu</p>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((h) => {
              const aktif = (f.hari_libur || []).includes(h);
              return (
                <Chip
                  key={h}
                  active={aktif}
                  onClick={() =>
                    setF({ ...f, hari_libur: aktif ? f.hari_libur.filter((x) => x !== h) : [...(f.hari_libur || []), h] })
                  }
                >
                  {NAMA_HARI[h]}
                </Chip>
              );
            })}
          </div>
          <p className="text-sm font-semibold text-brand-900 mt-4 mb-2">Tanggal libur khusus</p>
          <div className="flex flex-wrap gap-2 items-center">
            {(f.tanggal_libur || [])
              .slice()
              .sort()
              .map((d) => (
                <span key={d} className="inline-flex items-center gap-1 rounded-full bg-sand-100 px-3 py-1 text-sm text-brand-900">
                  {tanggalPendek(d)}
                  <button
                    type="button"
                    aria-label={`Hapus libur ${d}`}
                    onClick={() => setF({ ...f, tanggal_libur: f.tanggal_libur.filter((x) => x !== d) })}
                    className="text-slate-wet hover:text-danger"
                  >
                    ×
                  </button>
                </span>
              ))}
            <input
              type="date"
              min={todayWIB()}
              value={libur}
              onChange={(e) => setLibur(e.target.value)}
              className="h-9 rounded-md border border-brand-200 px-2 text-sm"
              aria-label="Tambah tanggal libur"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={!libur}
              onClick={() => {
                if (!(f.tanggal_libur || []).includes(libur)) setF({ ...f, tanggal_libur: [...(f.tanggal_libur || []), libur] });
                setLibur('');
              }}
            >
              Tambah
            </Button>
          </div>
          <div className="mt-4 max-w-xs">
            <Input
              id="min_jam"
              label="Pesan jemput paling lambat (jam sebelum slot)"
              type="number"
              min={0}
              max={48}
              value={f.min_jam_sebelum_slot}
              onChange={set('min_jam_sebelum_slot')}
            />
          </div>
        </Kartu>

        <Kartu judul="Outlet & kontak">
          <div className="grid gap-3">
            <Input id="outlet_nama" label="Nama" value={f.outlet_nama} onChange={set('outlet_nama')} />
            <Textarea id="outlet_alamat" label="Alamat outlet" rows={2} value={f.outlet_alamat} onChange={set('outlet_alamat')} />
            <div className="grid grid-cols-2 gap-3">
              <Input id="lat" label="Latitude" value={f.outlet_lat ?? ''} onChange={set('outlet_lat')} placeholder="-7.4338" />
              <Input id="lng" label="Longitude" value={f.outlet_lng ?? ''} onChange={set('outlet_lng')} placeholder="112.7214" />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input id="wa_outlet" label="WhatsApp outlet" type="tel" value={f.whatsapp} onChange={set('whatsapp')} placeholder="0851 2802 4120" />
              <Input id="ig" label="Instagram" value={f.instagram} onChange={set('instagram')} placeholder="lave_streat" />
            </div>
          </div>
        </Kartu>

        <Kartu judul="Teks halaman depan">
          <div className="grid gap-3">
            <Input id="hero_judul" label="Judul" value={f.hero_judul} onChange={set('hero_judul')} maxLength={80} />
            <Textarea id="hero_sub" label="Kalimat pendukung" rows={2} value={f.hero_sub} onChange={set('hero_sub')} maxLength={200} />
          </div>
        </Kartu>

        <div className="sticky bottom-20 md:bottom-4 z-10">
          <Button type="submit" size="lg" disabled={proses} className="gap-2 shadow-lg">
            {proses && <Spinner className="w-4 h-4 text-white" />} Simpan pengaturan
          </Button>
        </div>
      </form>

      <GantiPassword />
    </div>
  );
}

function GantiPassword() {
  const { showToast } = useToast();
  const { session } = useAdminAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [proses, setProses] = useState(false);

  async function simpan(e) {
    e.preventDefault();
    if (pw.length < 10) return showToast('Password minimal 10 karakter.', 'danger');
    if (pw !== pw2) return showToast('Ulangi password belum sama.', 'danger');
    setProses(true);
    try {
      await changePassword(pw);
      setPw('');
      setPw2('');
      showToast('Password diganti');
    } catch (err) {
      showToast(err.message, 'danger');
    } finally {
      setProses(false);
    }
  }

  return (
    <form onSubmit={simpan} className="mt-8">
      <Kartu judul={`Akun admin · ${session?.user?.email || ''}`}>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input id="pw" label="Password baru" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <Input id="pw2" label="Ulangi password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" className="mt-3" disabled={proses || !pw}>
          Ganti password
        </Button>
      </Kartu>
    </form>
  );
}

function Kartu({ judul, children }) {
  return (
    <section className="rounded-card bg-white border border-brand-200 p-4 sm:p-5">
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-wet mb-3">{judul}</h2>
      {children}
    </section>
  );
}
