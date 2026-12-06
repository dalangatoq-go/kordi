/* Klien Web Push Koordinator: mendaftarkan perangkat ke fungsi Edge `push-pengguna` dan menyiapkan penerimaan pesan dari service worker. */
import { services } from './services/index.js';

const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const supported = () => window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toBytes = (b64u) => {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const raw = atob((b64u + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const toB64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function registration() {
  return (await navigator.serviceWorker.getRegistration()) || navigator.serviceWorker.ready;
}

/** Pastikan perangkat ini terdaftar atas nama pengguna yang sedang masuk. Aman dipanggil berulang. */
async function ensure() {
  if (!supported() || !services.push || Notification.permission !== 'granted') return { ok: false, reason: 'tidak-siap' };
  const reg = await navigator.serviceWorker.ready;
  const key = await services.push.getKey();
  if (!key) throw new Error('Kunci notifikasi server belum tersedia.');
  let sub = await reg.pushManager.getSubscription();
  // Kunci server berubah => langganan lama tidak valid lagi.
  if (sub?.options?.applicationServerKey && toB64u(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  const json = sub.toJSON();
  // Endpoint yang sama selalu dialihkan server ke pengguna yang sedang masuk (HP dipakai bergantian).
  await services.push.save({ endpoint: json.endpoint, keys: json.keys });
  return { ok: true, endpoint: json.endpoint };
}

async function status() {
  if (!supported() || !services.push) {
    return { state: 'unsupported', hint: isIOS() && !isStandalone() ? 'Di iPhone/iPad, pasang aplikasi ke Layar Utama terlebih dahulu (iOS 16.4 ke atas), lalu buka dari ikon aplikasi.' : 'Browser atau mode ini belum mendukung notifikasi push. Gunakan Chrome/Edge/Firefox/Safari terbaru lewat HTTPS.' };
  }
  if (Notification.permission === 'denied') return { state: 'denied', hint: 'Notifikasi diblokir. Buka pengaturan situs/aplikasi di browser lalu ubah izin Notifikasi menjadi Izinkan.' };
  if (Notification.permission === 'default') return { state: 'default', hint: 'Aktifkan agar pesan dari kader tampil di perangkat ini, termasuk saat aplikasi ditutup.' };
  const reg = await registration().catch(() => null);
  const sub = await reg?.pushManager?.getSubscription?.().catch(() => null);
  return sub ? { state: 'active', hint: 'Perangkat ini terdaftar. Pesan baru akan tampil di perangkat meski aplikasi ditutup.' } : { state: 'granted-unregistered', hint: 'Izin sudah ada tetapi perangkat belum terdaftar. Tekan Aktifkan untuk mendaftarkan.' };
}

/** Harus dipanggil dari gestur pengguna (klik), karena meminta izin. */
async function enable() {
  if (!supported()) return { ok: false, reason: 'unsupported' };
  let permission = Notification.permission;
  if (permission === 'default') permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: permission };
  try { return await ensure(); } catch (e) { return { ok: false, reason: 'error', message: e.message }; }
}

async function disable() {
  const reg = await registration().catch(() => null);
  const sub = await reg?.pushManager?.getSubscription?.().catch(() => null);
  if (!sub) return true;
  try { await services.push.remove(sub.endpoint); } catch {}
  return sub.unsubscribe();
}

async function test() { return services.push.test(); }

window.JumantikPush = { supported, status, enable, disable, ensure, test };

/* Pesan dari service worker: push masuk saat aplikasi terbuka, klik notifikasi, atau langganan perlu didaftarkan ulang. */
if (supported()) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    const m = event.data || {};
    if (m.type === 'push-received') window.dispatchEvent(new CustomEvent('jumantik:push', { detail: m.payload }));
    else if (m.type === 'notification-click') window.dispatchEvent(new CustomEvent('jumantik:open-url', { detail: m.url }));
    else if (m.type === 'push-resubscribe') ensure().catch(() => {});
  });
}
