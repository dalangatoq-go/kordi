const CACHE='jw-coordinator-shell-v17';
const SHELL=['./','./index.html','./coordinator.css','./coordinator.js','./push.js','./feed.js','./toast.js','./pwa-prompts.js','./services/index.js','./services/mock-adapter.js','./services/api-adapter.js','./services/supabase-adapter.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/monochrome-512.png','./icons/apple-touch-icon.png','./icons/favicon-32.png','./icons/favicon-48.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}return response;}).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached=>{
    const network=fetch(request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}return response;});
    return cached||network.catch(()=>new Response('',{status:503,statusText:'Offline'}));
  }));
});

/* ---------- Web Push ----------
   Payload dikirim fungsi Edge `push-kirim`: {tipe,id,tingkat,bunyi,judul,isi,url,...}.
   Setiap push WAJIB menampilkan notifikasi (syarat userVisibleOnly; Safari mencabut langganan bila tidak). */
function parsePush(event){
  if(!event.data)return {};
  try{return event.data.json()||{}}catch{}
  try{return {isi:event.data.text()}}catch{}
  return {};
}
self.addEventListener('push',event=>{
  const d=parsePush(event);
  const urgent=d.bunyi==='alarm'||d.tingkat==='darurat'||d.alarm===true;
  const title=String(d.judul||'Jumantik Koordinator').slice(0,120);
  const options={
    body:String(d.isi||'Ada pembaruan baru.').slice(0,300),
    icon:'./icons/icon-192.png',
    badge:'./icons/monochrome-512.png',
    tag:d.tipe?`jw-${d.tipe}-${d.id??d.kegiatan_id??'x'}`:'jw-umum',
    renotify:true,
    requireInteraction:urgent,
    vibrate:urgent?[400,150,400,150,400]:[180,80,180],
    timestamp:Date.now(),
    data:{url:typeof d.url==='string'?d.url:'./',tipe:d.tipe||'',id:d.id??null}
  };
  event.waitUntil((async()=>{
    await self.registration.showNotification(title,options);
    // Bila aplikasi sedang terbuka, beri tahu halaman agar menampilkan toast dan memuat ulang data (mis. obrolan).
    const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    wins.forEach(w=>w.postMessage({type:'push-received',payload:{judul:title,isi:options.body,tipe:d.tipe||'',id:d.id??null,url:options.data.url}}));
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||'./',self.registration.scope).href;
  event.waitUntil((async()=>{
    const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const mine=wins.find(w=>w.url.startsWith(self.registration.scope));
    if(mine){
      try{await mine.focus()}catch{}
      mine.postMessage({type:'notification-click',url:target});
      return;
    }
    await self.clients.openWindow(target);
  })());
});
self.addEventListener('pushsubscriptionchange',event=>{
  // Langganan dicabut/diganti browser: minta halaman yang terbuka mendaftar ulang; bila tidak ada, dilakukan saat aplikasi dibuka berikutnya.
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(wins=>wins.forEach(w=>w.postMessage({type:'push-resubscribe'}))));
});
