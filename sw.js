const prefix='haiku-studio-shell-'
const version=prefix+'11'
const assets=['./','read.html','month.bin','style.css','english.js','count.js','app.js','art.js','readings.js','offline.js',
 'app.webmanifest','icon-180.png','icon-192.png','icon-512.png']
const urls=assets.map(path=>new URL(path,self.registration.scope).href)

self.addEventListener('install',event=>{
 event.waitUntil(caches.open(version).then(cache=>
  cache.addAll(urls.map(url=>new Request(url,{cache:'reload'}))).then(()=>self.skipWaiting())
 ))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys()){
   if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
  }
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const url=new URL(event.request.url)
 url.search=''
 url.hash=''
 if(url.href===self.registration.scope+'index.html')url.href=self.registration.scope
 if(!urls.includes(url.href))return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  const hit=await cache.match(url.href)
  if(hit)return hit
  const response=await fetch(event.request)
  if(response.ok)await cache.put(url.href,response.clone())
  return response
 })())
})
self.addEventListener('message',event=>{
 if(event.data!=='check')return
 event.waitUntil((async()=>{
  const cache=await caches.open(version)
  const keys=await cache.keys()
  event.ports[0].postMessage(urls.every(url=>keys.some(key=>key.url===url)))
 })())
})
