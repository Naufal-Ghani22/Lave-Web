import React from 'react';
import { cn } from '../../lib/utils';

// Gelembung busa sabun di belakang hero. Gerak & kedalaman diatur di src/index.css (.busa*, .gelembung*).
// Tiap gelembung dua lapis gambar dari public/brand/busa/ (WebP transparan, 192px):
// selaput warna (berputar pelan, seperti warna sabun yang mengalir) dan kilau yang diam (tepi + pantulan cahaya).
// Warna selaput diambil dari palet: brand.200, brand.600, accent.gold, success.

// x: posisi, w: diameter (px, di HP dikali 0,75), naik: tinggi sebelum pecah (% tinggi hero),
// t: lama naik (detik), tunda: mulai (negatif = sudah di tengah jalan saat halaman dibuka),
// jarak & ayun: goyang ke samping, kenyal: denyut selaput, putar: putaran warna, film: a/b,
// gugus: beberapa gelembung menempel (busa), hp: tampil juga di layar kecil.
const BUSA = [
  // Besar, paling dekat
  { x: '5%', w: 72, dalam: 'dekat', naik: 100, t: 19, tunda: -6, jarak: 22, ayun: 5.2, kenyal: 2.4, putar: 16, film: 'b', hp: true },
  { x: '83%', w: 84, dalam: 'dekat', naik: 100, t: 22, tunda: -15, jarak: 26, ayun: 6, kenyal: 2.8, putar: 18, film: 'a', hp: true },
  { x: '62%', w: 58, dalam: 'dekat', naik: 72, t: 15, tunda: -2, jarak: 18, ayun: 4.6, kenyal: 2.2, putar: 14, film: 'b' },
  // Sedang
  { x: '18%', w: 36, dalam: 'tengah', naik: 85, t: 16, tunda: -9, jarak: 16, ayun: 3.8, kenyal: 1.9, putar: 12, film: 'a', hp: true },
  { x: '30%', w: 28, dalam: 'tengah', naik: 60, t: 13, tunda: -4, jarak: 14, ayun: 3.4, kenyal: 1.7, putar: 11, film: 'b' },
  { x: '46%', w: 40, dalam: 'tengah', naik: 100, t: 20, tunda: -12, jarak: 20, ayun: 4.2, kenyal: 2, putar: 13, film: 'b', hp: true },
  { x: '72%', w: 32, dalam: 'tengah', naik: 90, t: 17, tunda: -7, jarak: 16, ayun: 3.6, kenyal: 1.8, putar: 12, film: 'a', hp: true },
  { x: '93%', w: 30, dalam: 'tengah', naik: 65, t: 14, tunda: -10, jarak: 12, ayun: 3.2, kenyal: 1.6, putar: 10, film: 'b' },
  // Kecil, jauh
  { x: '11%', w: 14, dalam: 'jauh', naik: 100, t: 24, tunda: -3, jarak: 10, ayun: 3, film: 'a', hp: true },
  { x: '24%', w: 10, dalam: 'jauh', naik: 80, t: 21, tunda: -16, jarak: 8, ayun: 2.6, film: 'b' },
  { x: '36%', w: 16, dalam: 'jauh', naik: 100, t: 26, tunda: -20, jarak: 10, ayun: 3.4, film: 'b', hp: true },
  { x: '53%', w: 12, dalam: 'jauh', naik: 75, t: 22, tunda: -8, jarak: 9, ayun: 2.8, film: 'a' },
  { x: '67%', w: 18, dalam: 'jauh', naik: 100, t: 25, tunda: -13, jarak: 12, ayun: 3.6, film: 'b', hp: true },
  { x: '79%', w: 10, dalam: 'jauh', naik: 90, t: 23, tunda: -19, jarak: 8, ayun: 2.4, film: 'a' },
  { x: '97%', w: 14, dalam: 'jauh', naik: 100, t: 27, tunda: -5, jarak: 10, ayun: 3, film: 'b' },
  // Gugus busa
  { x: '1%', w: 64, dalam: 'tengah', naik: 100, t: 21, tunda: -13, jarak: 14, ayun: 5, kenyal: 2.2, putar: 15, gugus: true, hp: true },
  { x: '55%', w: 56, dalam: 'tengah', naik: 95, t: 24, tunda: -21, jarak: 12, ayun: 4.8, kenyal: 2, putar: 13, gugus: true }
];

// Susunan gugus (persen dari kotak gugus): gelembung saling menempel seperti busa
const GUGUS = [
  { l: 0, t: 28, d: 52, film: 'b' },
  { l: 40, t: 0, d: 60, film: 'a' },
  { l: 44, t: 52, d: 44, film: 'b' },
  { l: 12, t: 70, d: 30, film: 'a' }
];

function Badan({ film, kenyal, putar, balik, style, className }) {
  return (
    <span
      className={cn('busa-badan', kenyal && 'busa-kenyal', className)}
      style={{ '--t-kenyal': kenyal ? `${kenyal}s` : undefined, ...style }}
    >
      <img
        src={`/brand/busa/film-${film}.webp`}
        alt=""
        width="192"
        height="192"
        decoding="async"
        draggable={false}
        className={cn(putar && 'busa-putar', balik && 'busa-balik')}
        style={putar ? { '--t-putar': `${putar}s` } : undefined}
      />
      <img src="/brand/busa/kilau.webp" alt="" width="192" height="192" decoding="async" draggable={false} />
    </span>
  );
}

// Lapisan paling belakang di section yang `relative isolate`. Mati saat reduced motion.
export function GelembungBusa({ className, style }) {
  return (
    <div aria-hidden="true" className={cn('lapisan-busa pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)} style={style}>
      {BUSA.map((b) => (
        <span
          key={b.x}
          className={cn('gelembung', !b.hp && 'hidden sm:block')}
          style={{
            '--x': b.x,
            '--w': `${b.w}px`,
            '--naik': `${b.naik}cqh`,
            '--t-naik': `${b.t}s`,
            '--tunda': `${b.tunda}s`,
            '--jarak': `${b.jarak}px`,
            '--t-ayun': `${b.ayun}s`
          }}
        >
          <span className={cn('busa-ayun', `busa-${b.dalam}`)}>
            {b.gugus ? (
              GUGUS.map((g, i) => (
                <Badan
                  key={i}
                  film={g.film}
                  kenyal={b.kenyal * (1 + i * 0.17)}
                  putar={b.putar + i * 3}
                  balik={i % 2 === 1}
                  style={{ left: `${g.l}%`, top: `${g.t}%`, width: `${g.d}%`, height: `${g.d}%` }}
                />
              ))
            ) : (
              <Badan film={b.film} kenyal={b.kenyal} putar={b.putar} />
            )}
          </span>
        </span>
      ))}
    </div>
  );
}
