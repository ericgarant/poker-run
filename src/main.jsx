import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/playfair-display/latin-900.css';
import './index.css';
import App from './App.jsx';
import { installAudioUnlock } from './sound.js';

installAudioUnlock();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Offline support + installability (production builds only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const secure = window.location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        /* offline mode just won't be available */
      });
    });
  }
}

// Capture Chrome/Android's install prompt even if it fires before React mounts.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__pokerRunInstallPrompt = e;
  window.dispatchEvent(new Event('pokerrun:installprompt'));
});
