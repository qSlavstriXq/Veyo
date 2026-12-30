const cacheName='veyo-shell-__VERSION__'
const base = self.registration.scope
const assets = new Set(['__FILES__'].map(path=>new URL(path,base).href))
self.addEventListener('install',event=>{
event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
event.waitUntil((async()=>{
for(const key of await caches.keys()) if(key.startsWith('veyo-shell-') && key!==cacheName) await caches.delete(key)
await self.clients.claim()
})())
})
self.addEventListener('message',event=>{if(event.data==='activate') event.waitUntil(self.skipWaiting())})
self.addEventListener('fetch',event=>{
const {request}=event
if(request.method!=='GET')return
const url = request.mode==='navigate' && request.url.split(/[?#]/)[0]===base ? base+'index.html':request.url
if(!assets.has(url))return
event.respondWith(caches.open(cacheName).then(async cache=>await cache.match(url)??fetch(request)))
})
