import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Mengisi %SITE_URL% dan %SUPABASE_URL% di index.html.
// og:image butuh alamat lengkap (https://domain/...) supaya pratinjau WhatsApp muncul,
// jadi isi VITE_SITE_URL saat build produksi.
function isiAlamat(env) {
  const site = (env.VITE_SITE_URL || '').trim().replace(/\/+$/, '');
  const supabase = (env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  return {
    name: 'lave-isi-alamat',
    transformIndexHtml(html) {
      let out = html.replaceAll('%SITE_URL%', site);
      out = supabase
        ? out.replaceAll('%SUPABASE_URL%', supabase)
        : out.replace(/\s*<link rel="preconnect" href="%SUPABASE_URL%"[^>]*>/, '');
      return out;
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), isiAlamat(env)],
    server: {
      port: 3000,
      open: false
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            // supabase-js hanya dipakai admin dan dimuat belakangan (lihat lib/supabase.js)
            if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) return 'vendor-supabase';
            // Pola persis: jangan ikut menyedot lucide-react ke chunk ini
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run[\\/]router)[\\/]/.test(id)) {
              return 'vendor-react';
            }
            return undefined;
          }
        }
      }
    }
  };
});
