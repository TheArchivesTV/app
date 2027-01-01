const prefix='archives-tv-'+self.registration.scope+'-',version=prefix+'1.4.0'
const files=['./','index.html','app.js','style.css','guide.json','live.json','categories.js','live.js','hls.min.js','manifest.webmanifest','tv-192.png','tv-512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k)
 await clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(['live.json','guide.json'].some(f=>e.request.url===new URL(f,self.registration.scope).href)){
  e.respondWith(caches.open(version).then(async cache=>{
   try{
    const response=await fetch(e.request)
    if(!response.ok)throw Error(response.status)
    await cache.put(e.request,response.clone())
    return response
   }catch(err){return (await cache.match(e.request))||Response.error()}
  }))
  return
 }
 if(e.request.method!=='GET'||!files.some(f=>new URL(f,self.registration.scope).href===e.request.url))return
 e.respondWith(caches.open(version).then(async c=>(await c.match(e.request))||fetch(e.request)))
})
