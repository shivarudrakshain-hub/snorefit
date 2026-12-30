const C='snorefit-v9';
const ASSETS=['./','./index.html','./manifest.json','./icon.svg','./training.html','./training.css?v=9','./training.js?v=9','./shiva-art.webp','./shiva-icon-192.png','./shiva-icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('snorefit-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 if(e.request.mode==='navigate'){
   e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));}return r;}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||await caches.match('./index.html')));
 }else e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
