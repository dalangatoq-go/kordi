/* Jumantik Coordinator PWA: browser-native install and optional notification permission. */
(() => {
  const $ = (s) => document.querySelector(s);
  const KEY = 'jw-coordinator-installed-v2';
  const MODES = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
  const isStandalone = () => MODES.some((m) => window.matchMedia(`(display-mode: ${m})`).matches) || window.navigator.standalone === true || new URLSearchParams(location.search).get('source') === 'pwa' || sessionStorage.getItem('jw-launched-as-app') === '1';
  if (new URLSearchParams(location.search).get('source') === 'pwa') sessionStorage.setItem('jw-launched-as-app', '1');
  const isInstalled = () => isStandalone() || localStorage.getItem(KEY) === '1';
  const toast = (message, kind = 'info') => window.JumantikToast ? window.JumantikToast(message, kind) : (() => { const el = $('#toast'); if (!el) return; el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600); })();
  let deferredInstallPrompt = null, permissionDialogShown = false;
  const style = document.createElement('style');
  style.textContent = `
  .pwa-overlay{position:fixed;inset:0;z-index:120;background:#092e34b8;backdrop-filter:blur(8px);display:grid;place-items:center;padding:20px}
  .pwa-dialog{width:min(100%,420px);background:#fff;border:1px solid #e4f0f0;border-radius:26px;padding:26px 23px 20px;box-shadow:0 28px 90px #062b315c;color:#244247;animation:pwaIn .22s ease-out;max-height:min(88dvh,720px);overflow:auto}
  @keyframes pwaIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}
  .pwa-symbol{width:62px;height:62px;border-radius:19px;background:#e8fbfc;display:grid;place-items:center;margin-bottom:17px;overflow:hidden}.pwa-symbol img{width:100%;height:100%;object-fit:cover}
  .pwa-dialog h2{font:800 22px/1.25 Manrope,system-ui;margin:0 0 8px;color:#183b40;letter-spacing:-.03em}.pwa-dialog p{font:15px/1.55 system-ui;color:#5f787d;margin:0 0 14px}
  .pwa-steps{background:#f4fafb;border:1px solid #e5f0f1;border-radius:15px;padding:14px 15px;margin:13px 0 18px;font:15px/1.7 system-ui;color:#49666b}.pwa-steps b{color:#27484d}
  .pwa-btn{width:100%;min-height:52px;border:0;border-radius:14px;background:#ef548d;color:white;font:800 15px system-ui;margin-top:9px;cursor:pointer}.pwa-btn.alt{background:#eaf7f8;color:#167f88}.pwa-btn:disabled{opacity:.55;cursor:wait}.pwa-close{border:0;background:transparent;color:#7a9296;font:700 14px system-ui;padding:14px;width:100%;cursor:pointer}
  .pwa-status{font:14px/1.55 system-ui;padding:12px 14px;border-radius:12px;background:#f4fafb;color:#557277;margin:13px 0}
  `; document.head.append(style);
  function openDialog(content) {
    document.querySelector('.pwa-overlay')?.remove();
    const overlay=document.createElement('div'); overlay.className='pwa-overlay';
    overlay.innerHTML=`<section class="pwa-dialog" role="dialog" aria-modal="true" aria-labelledby="pwaTitle">${content}</section>`;
    document.body.append(overlay); const close=()=>overlay.remove();
    overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
    overlay.querySelector('[data-pwa-close]')?.addEventListener('click',close);
    return {overlay,close};
  }
  function refreshInstallVisibility(){ if(isInstalled())document.querySelector('.pwa-overlay[data-kind="install"]')?.remove(); document.getElementById('installApp')?.toggleAttribute('hidden',isInstalled()); }
  function showInstallDialog(){
    if(isInstalled()){refreshInstallVisibility();return;}
    const canPrompt=!!deferredInstallPrompt; let guide='';
    if(!canPrompt){const ua=navigator.userAgent;guide=/iPhone|iPad|iPod/i.test(ua)
      ?'<div class="pwa-steps"><b>Di iPhone / iPad</b><br>1. Buka lewat Safari.<br>2. Ketuk Bagikan.<br>3. Pilih “Tambahkan ke Layar Utama”.</div>'
      :'<div class="pwa-steps"><b>Di Chrome Android</b><br>1. Buka menu ⋮.<br>2. Pilih “Install app” atau “Tambahkan ke layar utama”.</div>';
    }
    const dlg=openDialog(`<div class="pwa-symbol"><img src="icons/icon-192.png" alt=""></div><h2 id="pwaTitle">Pasang aplikasi</h2><p>Buka Jumantik Koordinator langsung dari layar utama.</p>${canPrompt?'':guide}<button class="pwa-btn" id="pwaInstallConfirm">${canPrompt?'Pasang':'Mengerti'}</button><button class="pwa-close" data-pwa-close>Nanti saja</button>`);
    dlg.overlay.dataset.kind='install';
    dlg.overlay.querySelector('#pwaInstallConfirm').addEventListener('click',async()=>{
      if(!deferredInstallPrompt){dlg.close();return;}
      const btn=dlg.overlay.querySelector('#pwaInstallConfirm');btn.disabled=true;btn.textContent='Menunggu…';
      try{const promptEvent=deferredInstallPrompt;deferredInstallPrompt=null;await promptEvent.prompt();const choice=await promptEvent.userChoice;
        if(choice?.outcome==='accepted'){localStorage.setItem(KEY,'1');dlg.close();refreshInstallVisibility();}
        else{btn.disabled=false;btn.textContent='Pasang';}
      }catch{btn.disabled=false;btn.textContent='Coba lagi';}
    });
  }
  window.addEventListener('beforeinstallprompt',event=>{
    if(isInstalled())return;event.preventDefault();deferredInstallPrompt=event;refreshInstallVisibility();if(localStorage.getItem('jw-install-offered-v3')!=='1'){localStorage.setItem('jw-install-offered-v3','1');showInstallDialog();}
  });
  window.addEventListener('appinstalled',()=>{localStorage.setItem(KEY,'1');deferredInstallPrompt=null;document.querySelector('.pwa-overlay[data-kind="install"]')?.remove();refreshInstallVisibility();});
  refreshInstallVisibility();
  MODES.forEach((m) => window.matchMedia(`(display-mode: ${m})`).addEventListener?.('change', refreshInstallVisibility));
  async function showPermissionDialog(){
    if(permissionDialogShown||!('Notification'in window)||Notification.permission!=='default')return;
    permissionDialogShown=true;
    const dlg=openDialog(`<div class="pwa-symbol"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#079eaa" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></div><h2 id="pwaTitle">Aktifkan notifikasi?</h2><p>Dapatkan pemberitahuan di perangkat Anda. Boleh dilewati.</p><button class="pwa-btn" id="pwaAllowNotifications">Izinkan</button><button class="pwa-btn alt" data-pwa-close>Nanti saja</button>`);
    dlg.overlay.dataset.kind='permission';
    dlg.overlay.querySelector('#pwaAllowNotifications').addEventListener('click',async e=>{
      const btn=e.currentTarget;btn.disabled=true;btn.textContent='Meminta izin…';
      try{const result=await Notification.requestPermission();if(result==='granted'){
        // Daftarkan perangkat ke server agar pesan sampai walau aplikasi ditutup; notifikasi lokal hanya cadangan bila push tidak tersedia.
        let pushed=null;try{pushed=await window.JumantikPush?.enable?.()}catch{}
        if(!pushed?.ok){const reg=await navigator.serviceWorker?.ready;if(reg?.showNotification)await reg.showNotification('Jumantik Koordinator',{body:'Izin notifikasi aktif.',icon:'./icons/icon-192.png',badge:'./icons/monochrome-512.png',tag:'jw-permission-test'});}
        dlg.close();toast(pushed?.ok?'Notifikasi aktif di perangkat ini.':'Izin aktif, tetapi pendaftaran push belum berhasil. Coba lagi dari menu Profil.',pushed?.ok?'sukses':'peringatan');
      }else{dlg.overlay.querySelector('p').textContent=result==='denied'?'Izin ditolak. Ubah lewat pengaturan situs di browser.':'Izin belum diberikan.';btn.textContent='Selesai';btn.disabled=true;}}
      catch{dlg.overlay.querySelector('p').textContent='Izin tidak bisa diminta sekarang. Pastikan memakai HTTPS.';btn.disabled=false;btn.textContent='Coba lagi';}
    });
  }
  window.addEventListener('jumantik:portal-ready',()=>{if(localStorage.getItem('jw-permission-prompted-v2')==='1')return;localStorage.setItem('jw-permission-prompted-v2','1');setTimeout(showPermissionDialog,900)});
  window.JumantikPWA={showInstallDialog,showPermissionDialog,isInstalled};
})();
