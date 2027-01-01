/* Content-addressed game downloads. Firebase and player saves are never cached. */
'use strict';
const BASE=new URL(self.registration.scope), PREFIX='daishugo-data:'+BASE.pathname;
const DATA=PREFIX+':blobs-v1',META=PREFIX+':meta-v1';
const key=name=>new URL('__daishugo__/'+name,BASE).href;
const blobKey=hash=>key('sha256/'+hash);
async function readMeta(name){const r=await(await caches.open(META)).match(key(name));return r?await r.json():null;}
async function writeMeta(name,value){await(await caches.open(META)).put(key(name),new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}));}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
let downloading=null;
// GitHub Pages/CDNs may serve old asset bytes just after a release. Keep
// SHA-256 validation and retry using an immutable content-specific URL.
async function readRemoteManifest(retry=0){
 const url=new URL('data-manifest.json',BASE);
 if(retry)url.searchParams.set('daishugo_manifest',Date.now()+'-'+retry);
 const response=await fetch(url,{cache:'no-store'});
 if(!response.ok)throw Error('データ一覧を取得できませんでした。');
 const manifest=await response.json();
 if(manifest.schema!==1||!Array.isArray(manifest.files)||!manifest.files.length)throw Error('データ一覧の形式が不正です。');
 const seen=new Set();
 for(const f of manifest.files){const url=new URL(f.path,BASE);if(url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||url.search||url.hash||seen.has(url.pathname)||!/^([a-f0-9]{64})$/.test(f.sha256)||!Number.isSafeInteger(f.size)||f.size<0)throw Error('データ一覧を確認してください。');seen.add(url.pathname);}
 if(manifest.codeBundle){
  const b=manifest.codeBundle;
  if(!/^[a-f0-9]{64}$/.test(manifest.revision)||b.path!=='data-release/code-'+manifest.revision+'.json'||
    !/^[a-f0-9]{64}$/.test(b.sha256)||!Number.isSafeInteger(b.size)||b.size<1||b.size>32*1024*1024)
    throw Error('予備データ一覧の形式を確認してください。');
 }
 return manifest;
}
async function sameBytes(bytes,file){
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 return bytes.byteLength===file.size&&hash===file.sha256;
}
function codeMime(path){
 const ext=path.split('.').pop().toLowerCase();
 return {js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',html:'text/html; charset=utf-8',json:'application/json; charset=utf-8',webmanifest:'application/manifest+json; charset=utf-8',svg:'image/svg+xml'}[ext]||null;
}
async function loadVerifiedCodeBundle(manifest){
 // Unique revision URL avoids older copies at the ordinary asset paths.
 const meta=manifest.codeBundle;
 const response=await fetchVerifiedAsset(meta);
 const bundle=await response.json();
 if(bundle.schema!==1||bundle.revision!==manifest.revision||!bundle.files||typeof bundle.files!=='object')
  throw Error('予備データ一覧の内容が正しくありません。');
 return bundle.files;
}
async function recoverCodeAsset(f,getBundle){
 const mime=codeMime(f.path);
 if(!mime)return null;
 const files=await getBundle();
 if(!files||!Object.hasOwn(files,f.path)||typeof files[f.path]!=='string')return null;
 const bytes=Uint8Array.from(atob(files[f.path]),c=>c.charCodeAt(0));
 if(!await sameBytes(bytes,f))return null;
 return new Response(bytes,{status:200,headers:{'Content-Type':mime}});
}
async function fetchVerifiedAsset(f){
 for(let attempt=0;attempt<3;attempt++){
  const url=new URL(f.path,BASE);
  if(attempt){url.searchParams.set('daishugo_sha256',f.sha256);if(attempt===2)url.searchParams.set('retry',Date.now().toString());}
  const r=await fetch(url,{cache:'no-store'});
  if(!r.ok||r.type==='opaque'){if(r.status===404&&attempt<2)continue;const e=Error(f.path+' を取得できませんでした（HTTP '+r.status+'）。公開先のファイルを確認してください。');e.assetMismatch=true;throw e;}
  const bytes=await r.arrayBuffer();
  if(!await sameBytes(bytes,f))continue;
  const headers=new Headers(r.headers);headers.delete('content-encoding');headers.delete('content-length');
  return new Response(bytes,{status:200,headers});
 }
 const e=Error(f.path+' の内容がデータ一覧と一致しません。公開先のファイルとdata-manifest.jsonを同じ版にそろえてください。');
 e.assetMismatch=true;throw e;
}
async function download(send){
 let manifest=await readRemoteManifest();
 for(let releaseAttempt=0;releaseAttempt<3;releaseAttempt++){
  try{return await downloadRelease(manifest,send);}
  catch(e){
   if(!e.assetMismatch||releaseAttempt===2)throw e;
   // The manifest itself may have changed mid-transfer. Re-read it and
   // reuse already verified blobs; do not switch the active release yet.
   let next;
   try{next=await readRemoteManifest(releaseAttempt+1);}catch{throw e;}
   if(next.revision===manifest.revision)throw e;
   send({type:'refreshing',revision:next.revision});
   manifest=next;
  }
 }
}
async function downloadRelease(manifest,send){
 const cache=await caches.open(DATA),total=manifest.files.reduce((n,f)=>n+f.size,0);
 let done=0,downloaded=0,reused=0,codeBundlePromise=null;
 const getBundle=()=>codeBundlePromise|| (codeBundlePromise=loadVerifiedCodeBundle(manifest));
 for(const f of manifest.files){
  const requestKey=blobKey(f.sha256);
  if(await cache.match(requestKey)){reused++;done+=f.size;}
  else{
   send({type:'progress',done,total,file:f.path,downloaded,reused});
   let verified;
   try{verified=await fetchVerifiedAsset(f);}
   catch(e){
    // A genuine code mismatch gets a second, independently versioned source
    // of the expected bytes. Never silently accept the wrong published code.
    if(!e.assetMismatch||!manifest.codeBundle||!codeMime(f.path))throw e;
    send({type:'recovering-code',file:f.path});
    try{verified=await recoverCodeAsset(f,getBundle);}catch{throw e;}
    if(!verified)throw e;
   }
   await cache.put(requestKey,verified);done+=f.size;downloaded++;
  }
  send({type:'progress',done,total,file:f.path,downloaded,reused});
 }
 // Commit only after every file is verified. Failed attempts leave the last release active.
 const previous=await readMeta('active');
 await writeMeta('active',manifest);
 send({type:'done',revision:manifest.revision,changed:previous?.revision!==manifest.revision,downloaded,reused,total});
 // Keep assets used by open pages; remove retired data only when no client needs it.
 const clients=await self.clients.matchAll({includeUncontrolled:true,type:'window'});
 const keep=new Set(manifest.files.map(f=>f.sha256));
 for(const client of clients){const pinned=await readMeta('client/'+client.id);for(const f of pinned?.files||[])keep.add(f.sha256);}
 for(const request of await cache.keys()){const hash=new URL(request.url).pathname.split('/').at(-1);if(!keep.has(hash))await cache.delete(request);}
}
self.addEventListener('message',event=>{
 const port=event.ports[0],send=data=>port?.postMessage(data);
 if(event.data?.type==='STATUS'){event.waitUntil(readMeta('active').then(m=>send({type:'status',ready:!!m,revision:m?.revision})));return;}
 if(event.data?.type!=='DOWNLOAD')return;
 if(downloading){send({type:'error',message:'別の画面でダウンロード中です。完了後に再試行してください。'});return;}
 downloading=download(send).catch(e=>send({type:'error',message:e.name==='QuotaExceededError'?'保存容量が不足しています。端末の空き容量を増やして再試行してください。':e.message})).finally(()=>{downloading=null;});
 event.waitUntil(downloading);
});
async function serve(event){
 const req=event.request,url=new URL(req.url),meta=await readMeta('active');
 if(!meta)return fetch(req);
 let manifest=meta;
 if(req.mode==='navigate'){
  if(event.resultingClientId)await writeMeta('client/'+event.resultingClientId,meta);
 }else if(event.clientId){
  const pinned=await readMeta('client/'+event.clientId);
  manifest=pinned||meta;
  if(!pinned)await writeMeta('client/'+event.clientId,manifest);
 }
 const entry=manifest.files.find(f=>new URL(f.path,BASE).pathname===url.pathname||(url.pathname===BASE.pathname&&f.path==='index.html'));
 if(!entry)return fetch(req);
 const cached=await(await caches.open(DATA)).match(blobKey(entry.sha256));
 if(!cached)return fetch(req);
 const range=req.headers.get('range');
 if(!range)return cached;
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m)return new Response(null,{status:416});
 const bytes=await cached.arrayBuffer(),size=bytes.byteLength;
 let start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2])),end=m[1]?(m[2]?Math.min(size-1,Number(m[2])):size-1):size-1;
 if(start>end||start>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 const headers=new Headers(cached.headers);headers.set('Content-Range',`bytes ${start}-${end}/${size}`);headers.set('Content-Length',String(end-start+1));headers.set('Accept-Ranges','bytes');
 return new Response(bytes.slice(start,end+1),{status:206,headers});
}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||url.pathname.endsWith('/sw.js')||url.pathname.endsWith('/data-manifest.json')||url.pathname.includes('/__daishugo__/'))return;
 event.respondWith(serve(event));
});
