'use strict';
// Each release has its own immutable application asset URLs and offline snapshot.
const VERSION='1.0.8',CACHE='engineer-v'+VERSION,ROOT=new URL('./',self.location.href);
const asset=path=>{const u=new URL(path,ROOT);u.searchParams.set('v',VERSION);return u.href};
const INDEX=asset('index.html');
const PATHS=['index.html','mobile-1.0.8.html','photo-markup.js','photo-journal.js','app.js','catalog.js','engineer10.js','passport-data.js','passport-ui.js','vendor/tesseract.min.js','vendor/ocr-worker.min.js','geometry.js','geometry3.js','mounting-geometry.js','mounting-ui.js','hydraulics.js','hydraulics-ui.js','spatial-editor.js','mobile-layout.js','installation.js','render-cache.js','ifc.js','editor2.js','editor3.js','pdf.js','start.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const CORE=new Set(PATHS.map(asset));
const ICONS=new Set(['icon-192.png','icon-512.png'].map(p=>new URL(p,ROOT).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);
  await cache.addAll([...CORE,...ICONS].map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('engineer-v')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
async function navigation(request){
 try{const response=await fetch(request,{cache:'no-store'});if(response.status<500)return response;}catch{}
 const current=await caches.open(CACHE);return (await current.match(INDEX))||Response.error();
}
async function releaseAsset(request){
 const current=await caches.open(CACHE),saved=await current.match(request);
 if(saved)return saved;
 try{const response=await fetch(request,{cache:'no-store'});if(response.ok)await current.put(request,response.clone());return response;}catch{return Response.error()}
}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==='navigate'){event.respondWith(navigation(req));return}
 if(CORE.has(u.href)||ICONS.has(u.href)){event.respondWith(releaseAsset(req));return}
 // Never serve a previous bundle under a newer version's URL, or vice versa.
 event.respondWith(fetch(req,{cache:'no-store'}).catch(()=>Response.error()));
});
