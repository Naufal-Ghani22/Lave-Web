import React, { useRef, useState } from 'react';
import { ChevronsLeftRight } from 'lucide-react';
import { cn } from '../../lib/utils';

function Label({ children, kanan }) {
  return (
    <span
      className={cn(
        'pointer-events-none absolute top-2.5 rounded-full bg-brand-900/75 px-2.5 py-1 text-xs font-semibold text-white',
        kanan ? 'right-2.5' : 'left-2.5'
      )}
    >
      {children}
    </span>
  );
}

// Perbandingan sebelum/sesudah. Dua foto: geser garis tengah ke kiri-kanan.
// Satu foto saja: tampil biasa dengan labelnya.
export function BeforeAfter({ before, after, className }) {
  const kotak = useRef(null);
  const [posisi, setPosisi] = useState(50);

  if (!before && !after) return null;

  if (!before || !after) {
    return (
      <div className={cn('relative aspect-[4/5] overflow-hidden rounded-card bg-brand-100', className)}>
        <img src={before || after} alt={before ? 'Sepatu sebelum dicuci' : 'Sepatu sesudah dicuci'} className="h-full w-full object-cover" />
        <Label>{before ? 'Sebelum' : 'Sesudah'}</Label>
      </div>
    );
  }

  function geser(e) {
    const r = kotak.current.getBoundingClientRect();
    const p = ((e.clientX - r.left) / r.width) * 100;
    setPosisi(Math.min(100, Math.max(0, p)));
  }

  return (
    <div className={className}>
      <div
        ref={kotak}
        className="relative aspect-[4/5] overflow-hidden rounded-card bg-brand-100 select-none touch-pan-y cursor-ew-resize"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          geser(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) geser(e);
        }}
      >
        <img src={after} alt="Sepatu sesudah dicuci" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        <img
          src={before}
          alt="Sepatu sebelum dicuci"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - posisi}% 0 0)` }}
          draggable={false}
        />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -ml-px bg-white shadow-[0_0_6px_rgba(0,0,0,0.35)]" style={{ left: `${posisi}%` }}>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white text-brand-900 shadow-md inline-flex items-center justify-center">
            <ChevronsLeftRight className="w-5 h-5" />
          </span>
        </div>
        <Label>Sebelum</Label>
        <Label kanan>Sesudah</Label>
      </div>
      {/* Untuk keyboard & pembaca layar */}
      <label className="sr-only">
        Geser untuk membandingkan sebelum dan sesudah
        <input type="range" min="0" max="100" value={Math.round(posisi)} onChange={(e) => setPosisi(Number(e.target.value))} />
      </label>
    </div>
  );
}
