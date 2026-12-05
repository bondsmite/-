/* OB5 PWA: only the offline notice is stored; never serve stale game code. */
'use strict';
const BASE=new URL(self.registration.scope);
const PREFIX='daishugo-pwa:'+BASE.pathname+':';
const CACHE=PREFIX+'offline-v1';
const OFFLINE=new URL('pwa/offline.html',BASE).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.add(new Request(OFFLINE,{cache:'reload'}));})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{for(const name of await caches.keys()){if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);}await self.clients.claim();})());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||req.headers.has('range'))return;
  // No Firebase, media, credential or player data is cached by this worker.
  if(req.mode==='navigate'){
    event.respondWith(fetch(req,{cache:'no-cache'}).catch(async()=>{
      const offline=await (await caches.open(CACHE)).match(OFFLINE);
      return offline||new Response('通信に接続してから大集合を開き直してください。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }));return;
  }
  if(['script','style','manifest'].includes(req.destination)||/\.(?:js|css|html|webmanifest)$/i.test(url.pathname)){
    event.respondWith(fetch(req,{cache:'no-cache'}));
  }
});
