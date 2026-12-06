/* Toast bermaskot. Preset (`toast_preset`) dan maskot (`maskot` + bucket publik `maskot`) dibaca dari Supabase.
   Bila server/gambar tidak tersedia, toast tetap tampil sebagai teks biasa. */
import { services } from './services/index.js';

const KIT_KEY = 'jw_coordinator_toastkit_v1';
const KIT_TTL = 12 * 60 * 60 * 1000;
const TONES = ['sukses', 'error', 'peringatan', 'info', 'brand', 'loading'];
let kit = null;
let hideTimer = 0;

try {
  const saved = JSON.parse(localStorage.getItem(KIT_KEY) || 'null');
  if (saved?.kit) kit = saved.kit;
} catch {}

/** Muat/segarkan data maskot dan preset dari server (aman dipanggil sebelum login: kebijakan baca terbuka untuk yang aktif). */
export async function loadToastKit() {
  if (!services.getToastKit) return;
  try {
    const saved = JSON.parse(localStorage.getItem(KIT_KEY) || 'null');
    if (saved?.kit && Date.now() - saved.at < KIT_TTL) { kit = saved.kit; return; }
  } catch {}
  try {
    const fresh = await services.getToastKit();
    if (fresh?.preset) {
      kit = fresh;
      try { localStorage.setItem(KIT_KEY, JSON.stringify({ at: Date.now(), kit })); } catch {}
    }
  } catch (e) { console.warn('Data toast belum dapat dimuat:', e.message); }
}

const NETWORK_RE = /jaringan|koneksi|network|failed to fetch|offline/i;

/**
 * toast(pesan, jenis?, opsi?)
 *  - jenis: kunci preset (mis. 'simpan_berhasil', 'pesan_baru') atau nada ('sukses' | 'error' | 'peringatan' | 'info').
 *  - pesan null/'' memakai teks bawaan preset.
 *  - opsi: { judul, maskot (id), durasi (ms) }.
 */
export function toast(message, kind = 'info', opts = {}) {
  const el = document.getElementById('toast');
  if (!el) return;
  if (kind === 'error' && NETWORK_RE.test(String(message || ''))) kind = 'gagal_jaringan';
  const preset = kit?.preset?.[kind] || null;
  const tone = TONES.includes(preset?.nada) ? preset.nada : (TONES.includes(kind) ? kind : 'info');
  const title = opts.judul ?? preset?.judul ?? '';
  const text = String(message || preset?.pesan || '').slice(0, 220);

  const ids = opts.maskot ? [opts.maskot] : (Array.isArray(preset?.maskot_ids) ? preset.maskot_ids : []);
  const id = ids.length ? ids[Math.floor(Math.random() * ids.length)] : null;
  const art = id ? kit?.maskot?.[id] : null;

  const card = document.createElement('div');
  card.className = `toast-card tone-${tone}`;
  if (art?.berkas && kit.base) {
    const wrap = document.createElement('div');
    wrap.className = 'toast-art';
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    const h = 64;
    if (art.lebar && art.tinggi) { img.height = h; img.width = Math.round(h * art.lebar / art.tinggi); }
    img.addEventListener('load', () => img.classList.add('loaded'));
    img.addEventListener('error', () => { wrap.remove(); card.classList.add('no-art'); });
    img.src = `${kit.base}${encodeURIComponent(art.berkas)}?v=${encodeURIComponent(art.versi ?? 1)}`;
    wrap.append(img);
    card.append(wrap);
  } else card.classList.add('no-art');

  const box = document.createElement('div');
  box.className = 'toast-text';
  if (title) { const b = document.createElement('b'); b.textContent = title; box.append(b); }
  if (text) { const s = document.createElement('span'); s.textContent = text; box.append(s); }
  card.append(box);

  el.replaceChildren(card);
  el.className = 'toast show';
  clearTimeout(hideTimer);
  const base = opts.durasi ?? (preset?.durasi_ms > 0 ? preset.durasi_ms : 4500);
  hideTimer = setTimeout(hideToast, Math.max(3000, base, 2000 + text.length * 30));
}

export function hideToast() {
  clearTimeout(hideTimer);
  document.getElementById('toast')?.classList.remove('show');
}

document.getElementById('toast')?.addEventListener('click', hideToast);
window.JumantikToast = toast;
loadToastKit();
