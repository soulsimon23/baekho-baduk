const PREFIX='baekho-baduk-offline-';
const LOCAL=PREFIX+encodeURIComponent(self.registration.scope)+'-';
const CACHE=LOCAL+'v1.2.0';
const ASSETS=['./','./index.html','./style.css','./app.mjs','./go-core.mjs','./levels.mjs','./ai.mjs','./expert.mjs','./ai-worker.mjs','./manifest.webmanifest','./assets/tiger.webp','./assets/icon-192.png','./assets/icon-512.png'];
const urls=new Set(ASSETS.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key!==CACHE&&key.startsWith(LOCAL))await caches.delete(key);
      if(/^baekho-baduk-offline-v1\.[01](?:\.\d+)?$/.test(key)){
        const prev=await caches.open(key);
        if(await prev.match(self.registration.scope))await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';url.hash='';
  if(!urls.has(url.href))return;
  event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.href))
    .then(cached=>cached||fetch(event.request)));
});
