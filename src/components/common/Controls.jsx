import React from 'react';
import { Minus, Plus, LoaderCircle, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

// Progress bertahap (maks 4 langkah): titik di atas garis. Titik yang sudah lewat berisi centang,
// titik aktif berisi titik kecil dengan lingkaran tipis, yang belum dibuka kosong.
// Langkah yang sudah lewat bisa diketuk kalau onSelect diberikan.
// padat: label kecil untuk tempat sempit (otomatis kalau lebih dari 3 langkah)
export function ProgressSteps({ steps, current, onSelect, label, className, padat = false }) {
  const rapat = padat || steps.length > 3;
  const akhir = steps.length - 1;
  return (
    <ol className={cn('flex', className)} aria-label={label}>
      {steps.map((nama, i) => {
        const lewat = i < current;
        const kini = i === current;
        const isi = (
          <>
            <span className="relative flex h-6 w-full items-center justify-center" aria-hidden="true">
              {/* Garis ke titik sebelumnya dan ke titik berikutnya, masing-masing separuh kolom */}
              {i > 0 && (
                <span
                  className={cn(
                    'absolute left-0 right-1/2 top-1/2 h-[3px] -translate-y-1/2 transition-colors duration-300',
                    i <= current ? 'bg-brand-600' : 'bg-brand-200'
                  )}
                />
              )}
              {i < akhir && (
                <span
                  className={cn(
                    'absolute left-1/2 right-0 top-1/2 h-[3px] -translate-y-1/2 transition-colors duration-300',
                    i < current ? 'bg-brand-600' : 'bg-brand-200'
                  )}
                />
              )}
              <span
                className={cn(
                  'relative inline-flex items-center justify-center rounded-full transition-all duration-300',
                  lewat && 'h-5 w-5 bg-brand-600 text-white',
                  kini && 'h-6 w-6 border-2 border-brand-600 bg-white shadow-[0_0_0_4px_rgba(47,111,237,0.18)]',
                  !lewat && !kini && 'h-4 w-4 border-2 border-brand-200 bg-white'
                )}
              >
                {lewat && <Check className="h-3 w-3" strokeWidth={3.5} />}
                {kini && <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />}
              </span>
            </span>
            <span
              className={cn(
                'mt-1 block w-full text-center leading-tight',
                rapat ? 'text-[11px] sm:text-xs' : 'text-xs',
                kini ? 'font-bold text-brand-900' : lewat ? 'font-medium text-brand-900' : 'text-slate-wet'
              )}
            >
              {nama}
            </span>
          </>
        );
        return (
          <li key={nama} className="min-w-0 flex-1" aria-current={kini ? 'step' : undefined}>
            {onSelect && lewat ? (
              <button
                type="button"
                onClick={() => onSelect(i)}
                className="flex w-full flex-col items-center rounded-md pb-1.5 pt-1 active:opacity-70"
                aria-label={`Kembali ke langkah ${i + 1}: ${nama}`}
              >
                {isi}
              </button>
            ) : (
              <div className="flex flex-col items-center pb-1.5 pt-1">{isi}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Tanda bulat di pojok kartu pilihan (seperti radio): kosong, atau biru berisi centang saat dipilih
function TandaPilih({ aktif }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
        aktif ? 'border-brand-600 bg-brand-600 text-white' : 'border-brand-200 bg-white'
      )}
    >
      {aktif && <Check className="h-3 w-3" strokeWidth={3.5} />}
    </span>
  );
}

// Kartu pilihan untuk form pelanggan. Semua opsi (cara serah, area, jam jemput) memakai ini
// supaya tinggi, jarak, dan tanda terpilihnya seragam. Pakai di dalam grid agar lebarnya sama.
// tegak: ikon & tanda di baris atas, teks di bawah (untuk kartu besar 2 kolom).
export function Pilihan({ aktif, onClick, icon: Icon, judul, sub, disabled, tegak = false, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={aktif}
      className={cn(
        'flex h-full w-full rounded-card border bg-white text-left transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        tegak ? 'flex-col gap-3 p-3.5' : 'min-h-[3.5rem] items-center gap-2.5 px-3 py-2.5',
        aktif
          ? 'border-brand-600 bg-brand-light shadow-[inset_0_0_0_1px_#2F6FED]'
          : 'border-brand-200 hover:border-brand-600/50',
        className
      )}
    >
      {tegak ? (
        <>
          <span className="flex w-full items-start justify-between gap-2">
            {Icon && (
              <span
                className={cn(
                  'inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                  aktif ? 'bg-brand-600 text-white' : 'bg-brand-100 text-brand-600'
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
            )}
            <TandaPilih aktif={aktif} />
          </span>
          <span className="block">
            <span className="block text-sm font-semibold leading-snug text-brand-900">{judul}</span>
            {sub && <span className="mt-0.5 block text-xs leading-snug text-slate-wet">{sub}</span>}
          </span>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-tight text-brand-900 tabular-nums">{judul}</span>
            {sub && <span className="mt-0.5 block text-xs leading-tight text-slate-wet">{sub}</span>}
          </span>
          <TandaPilih aktif={aktif} />
        </>
      )}
    </button>
  );
}

// Tombol jumlah [- n +]. Saat 0 hanya tampil tombol "Tambah" (di HP sempit cukup ikon +,
// supaya nama & keterangan layanan di sebelahnya tidak terpotong).
export function Stepper({ value, onChange, max = 20, label }) {
  if (!value) {
    return (
      <button
        type="button"
        onClick={() => onChange(1)}
        disabled={max < 1}
        className="h-10 w-10 min-[400px]:w-auto min-[400px]:px-4 shrink-0 rounded-full bg-brand-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand-900 active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
        aria-label={`Tambah ${label}`}
      >
        <Plus className="w-5 h-5 min-[400px]:w-4 min-[400px]:h-4" strokeWidth={2.5} />
        <span className="hidden min-[400px]:inline">Tambah</span>
      </button>
    );
  }
  return (
    <div className="inline-flex shrink-0 items-center rounded-full border border-brand-200 bg-white h-10" role="group" aria-label={`Jumlah ${label}`}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        className="w-10 h-10 inline-flex items-center justify-center text-brand-900 rounded-full hover:bg-brand-100 active:scale-90 transition"
        aria-label={`Kurangi ${label}`}
      >
        <Minus className="w-4 h-4" />
      </button>
      <span className="w-6 text-center text-sm font-bold text-brand-900 tabular-nums" aria-live="polite">{value}</span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        className="w-10 h-10 inline-flex items-center justify-center text-brand-900 rounded-full hover:bg-brand-100 active:scale-90 transition disabled:opacity-30 disabled:pointer-events-none"
        aria-label={`Tambah ${label}`}
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}

// Pilihan berbentuk pil yang bisa diketuk
export function Chip({ active, onClick, children, sub, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.97]',
        active
          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
          : 'border-brand-200 bg-white text-brand-900 hover:border-brand-600',
        className
      )}
    >
      <span className="block text-sm font-semibold leading-tight">{children}</span>
      {sub && (
        <span className={cn('block text-xs mt-0.5 leading-tight', active ? 'text-white/80' : 'text-slate-wet')}>{sub}</span>
      )}
    </button>
  );
}

export function Spinner({ className }) {
  return <LoaderCircle className={cn('w-5 h-5 animate-spin text-brand-600', className)} aria-label="Memuat" />;
}

// Kotak abu-abu berdenyut selagi data dimuat. Warnanya ikut warna teks (bisa di latar gelap).
export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cn('block rounded-md bg-current opacity-10 motion-safe:animate-pulse', className)} />;
}

export function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <Spinner className="w-7 h-7" />
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="rounded-card border border-danger/30 bg-white p-5 text-center">
      <p className="text-sm text-danger font-medium">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-3 text-sm font-semibold text-brand-600 hover:underline">
          Coba lagi
        </button>
      )}
    </div>
  );
}

export function Textarea({ label, id, className, ...props }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-semibold text-brand-900">
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={3}
        className="w-full rounded-lg border border-brand-200 bg-white px-3.5 py-2.5 text-sm text-ink-deep placeholder:text-slate-wet/60 focus:outline-none focus:ring-2 focus:border-brand-600 focus:ring-brand-600/20 resize-y"
        {...props}
      />
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors',
        checked ? 'bg-success' : 'bg-brand-200'
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );
}
