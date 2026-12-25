const key='torri-v4'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['/','/index.html','/manifest.webmanifest','/icon192.png','/icon512.png','/maskable.png'].map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('torri-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const r=e.request,u=new URL(r.url)
 if(r.method!=='GET'||u.origin!==location.origin)return
 if(r.mode==='navigate'){
  e.respondWith(fetch(r,{cache:"no-cache"}).then(res=>res.ok?res:caches.match('/')).catch(()=>caches.match('/')))
 }else e.respondWith(caches.match(r,{ignoreSearch:true}).then(x=>x||fetch(r)))
}
