/* Official PWA installation + explicit, optional notification permission flow. */
(() => {
  const $ = (s) => document.querySelector(s);
  const notifyToast = (message) => { const el = $('#toast'); if (el) { el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600); } }
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  let deferredInstallPrompt = null;
  let installDialogShown = false;
  let permissionDialogShown = false;

  const style = document.createElement('style');
  style.textContent = `
  .pwa-action{position:fixed;z-index:80;right:16px;bottom:calc(78px + env(safe-area-inset-bottom));border:0;border-radius:999px;padding:12px 16px;background:#ef548d;color:#fff;font:800 12px system-ui;box-shadow:0 8px 24px #163f4630;display:flex;align-items:center;gap:8px;cursor:pointer}
  @media(min-width:701px){.pwa-action{bottom:20px;right:22px}}
  .pwa-overlay{position:fixed;inset:0;z-index:120;background:#092e34a6;backdrop-filter:blur(5px);display:grid;place-items:center;padding:18px;}
  .pwa-dialog{width:min(100%,410px);background:#fff;border-radius:22px;padding:24px 21px 19px;box-shadow:0 24px 80px #062b3155;color:#244247;animation:pwaIn .2s ease-out;max-height:min(88dvh,700px);overflow:auto}
  @keyframes pwaIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
  .pwa-symbol{width:54px;height:54px;border-radius:17px;background:#e5fbfc;color:#079eaa;display:grid;place-items:center;font-size:25px;margin-bottom:15px}
  .pwa-dialog h2{font:850 20px/1.2 system-ui;margin:0 0 8px;color:#203f44}.pwa-dialog p{font:13px/1.55 system-ui;color:#698084;margin:0 0 16px}
  .pwa-steps{background:#f4fafb;border:1px solid #e5f0f1;border-radius:13px;padding:12px 14px;margin:12px 0 17px;font:12px/1.65 system-ui;color:#49666b}
  .pwa-steps b{color:#27484d}.pwa-btn{width:100%;min-height:46px;border:0;border-radius:12px;background:#ef548d;color:white;font:800 13px system-ui;margin-top:8px;cursor:pointer}.pwa-btn.alt{background:#eaf7f8;color:#167f88}.pwa-btn:disabled{opacity:.55;cursor:wait}.pwa-close{border:0;background:transparent;color:#7a9296;font:700 12px system-ui;padding:12px;width:100%;cursor:pointer}
  .pwa-status{font:12px/1.5 system-ui;padding:10px 12px;border-radius:10px;background:#f4fafb;color:#557277;margin:12px 0}
  `;
  document.head.append(style);

  const openDialog = (kind, content) => {
    document.querySelector('.pwa-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'pwa-overlay';
    overlay.innerHTML = `<section class="pwa-dialog" role="dialog" aria-modal="true" aria-labelledby="pwaTitle">${content}</section>`;
    document.body.append(overlay);
    const close = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    overlay.querySelector('[data-pwa-close]')?.addEventListener('click', close);
    return { overlay, close };
  };

  const installButton = document.createElement('button');
  installButton.type = 'button';
  installButton.className = 'pwa-action';
  installButton.innerHTML = '<span aria-hidden="true">⬇</span> Pasang aplikasi';
  installButton.addEventListener('click', showInstallDialog);
  document.body.append(installButton);

  function showInstallDialog() {
    if (isStandalone()) { installButton.hidden = true; return; }
    installDialogShown = true;
    const canPrompt = !!deferredInstallPrompt;
    let steps = '';
    if (!canPrompt) {
      const ua = navigator.userAgent;
      if (/iPhone|iPad|iPod/i.test(ua)) {
        steps = '<div class="pwa-steps"><b>Instal di iPhone / iPad</b><br>1. Buka halaman ini melalui Safari.<br>2. Tekan tombol Bagikan.<br>3. Pilih “Add to Home Screen” / “Tambahkan ke Layar Utama”.<br>4. Tekan Tambahkan.</div>';
      } else {
        steps = '<div class="pwa-steps"><b>Instal melalui Chrome Android</b><br>1. Buka menu ⋮ di Chrome.<br>2. Pilih “Install app” atau “Tambahkan ke layar utama”.<br>3. Konfirmasi pemasangan.<br><br>Jika opsi belum tersedia, pastikan situs dibuka melalui HTTPS dan muat ulang halaman.</div>';
      }
    }
    const dlg = openDialog('install', `<div class="pwa-symbol">▣</div><h2 id="pwaTitle">Pasang Jumantik Koordinator</h2><p>Akses portal lebih cepat dari layar utama perangkat, dengan tampilan seperti aplikasi.</p>${canPrompt ? '<div class="pwa-status">Perangkat mendukung pemasangan aplikasi melalui browser.</div>' : steps}<button class="pwa-btn" id="pwaInstallConfirm">${canPrompt ? 'Pasang ke perangkat' : 'Mengerti'}</button><button class="pwa-close" data-pwa-close>Nanti saja</button>`);
    dlg.overlay.querySelector('#pwaInstallConfirm').addEventListener('click', async () => {
      if (!deferredInstallPrompt) { dlg.close(); return; }
      const btn = dlg.overlay.querySelector('#pwaInstallConfirm');
      btn.disabled = true; btn.textContent = 'Menunggu konfirmasi…';
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') { dlg.close(); installButton.hidden = true; }
        else { btn.disabled = false; btn.textContent = 'Coba pasang lagi'; }
      } catch { btn.disabled = false; btn.textContent = 'Coba pasang lagi'; }
      deferredInstallPrompt = null;
    });
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.hidden = false;
    if (!installDialogShown && !isStandalone()) showInstallDialog();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installButton.hidden = true;
    document.querySelector('.pwa-overlay')?.remove();
  });
  if (isStandalone()) installButton.hidden = true;
  else window.addEventListener('load', () => setTimeout(() => { if (!installDialogShown && !isStandalone()) showInstallDialog(); }, 1300), { once:true });

  function showPermissionDialog() {
    if (permissionDialogShown || !('Notification' in window) || Notification.permission !== 'default') return;
    permissionDialogShown = true;
    let permissionState = 'Izin notifikasi belum diberikan.';
    const dlg = openDialog('permission', `<div class="pwa-symbol">♧</div><h2 id="pwaTitle">Izin notifikasi perangkat</h2><p>Izinkan notifikasi agar perangkat dapat menampilkan pemberitahuan dari portal jika fitur pemberitahuan diaktifkan. Izin ini bersifat opsional dan dapat diubah kapan saja melalui pengaturan browser.</p><div class="pwa-status">Portal tidak meminta akses lokasi, kamera, mikrofon, atau kontak karena fitur saat ini tidak membutuhkannya.</div><button class="pwa-btn" id="pwaAllowNotifications">Izinkan notifikasi</button><button class="pwa-btn alt" data-pwa-close>Lewati</button>`);
    dlg.overlay.querySelector('#pwaAllowNotifications').addEventListener('click', async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Meminta izin…';
      try {
        const result = await Notification.requestPermission();
        if (result === 'granted') {
          const reg = await navigator.serviceWorker?.ready;
          if (reg?.showNotification) await reg.showNotification('Jumantik Koordinator', { body:'Notifikasi perangkat berhasil diaktifkan.', icon:'./icons/icon-192.png', badge:'./icons/icon-192.png', tag:'jw-permission-test' });
          permissionState = 'Izin notifikasi diberikan.';
          dlg.close();
          notifyToast('Izin notifikasi berhasil diaktifkan.');
        } else {
          permissionState = result === 'denied' ? 'Izin ditolak. Ubah melalui pengaturan situs pada browser.' : 'Izin belum diberikan.';
          dlg.overlay.querySelector('.pwa-status').textContent = permissionState;
          btn.textContent = 'Izin tidak diberikan';
          btn.disabled = true;
        }
      } catch {
        dlg.overlay.querySelector('.pwa-status').textContent = 'Browser tidak dapat meminta izin saat ini. Pastikan portal dibuka melalui HTTPS.';
        btn.disabled = false; btn.textContent = 'Coba lagi';
      }
    });
  }
  window.addEventListener('jumantik:portal-ready', () => {
    if (localStorage.getItem('jw-permission-prompted') === '1') return;
    localStorage.setItem('jw-permission-prompted','1');
    setTimeout(showPermissionDialog, 700);
  });
  // Expose a manual entry point from settings or future UI.
  window.JumantikPWA = { showInstallDialog, showPermissionDialog };
})();
