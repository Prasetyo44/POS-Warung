import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';
import { db } from './lib/db.js';
import { isDemo, siapkanDemo } from './lib/demo.js';
import { isNative } from './lib/native.js';

siapkanDemo(db)
  .catch(() => {})
  .then(() => render(<App />, document.getElementById('app')));

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__installPrompt = e;
});

if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// minta penyimpanan permanen supaya data tidak dihapus otomatis oleh browser
if (!isDemo) navigator.storage?.persist?.().catch(() => {});
