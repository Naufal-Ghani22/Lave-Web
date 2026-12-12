import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { muatUlangSekali } from './components/common/ErrorBoundary';

// Setelah rilis baru, file JS lama sudah tidak ada. Muat ulang sekali untuk mengambil versi baru.
window.addEventListener('vite:preloadError', (e) => {
  if (muatUlangSekali()) e.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
