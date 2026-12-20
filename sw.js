const CACHE='travel-guide-mxvjxkea';
const SHELL=['./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const SLOW_NETWORK_MS=3500;
const HOME=new URL('./',self.location).pathname;
// 일부 호스팅은 /index.html을 /로 돌려보낸다. 리디렉션된 응답은 화면 이동에 쓸 수 없어 새 응답으로 만든다.
const plain=r=>r.redirected?new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers}):r;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(async u=>{
  const r=await fetch(u,{cache:'reload'});
  if(!r.ok)throw Error(u);
  await c.put(u,plain(r));
})))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('travel-guide-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin||e.request.method!=='GET')return;
  if(e.request.mode==='navigate'){
    const isApp=u.pathname===HOME||u.pathname===HOME+'index.html';
    // 앱 화면은 서버에 새 버전이 있는지 항상 확인한다.
    const network=(isApp?fetch(u.href,{cache:'no-cache',credentials:'same-origin'}).then(plain):fetch(e.request)).then(async r=>{
      if(r.ok&&isApp){const copy=r.clone();await (await caches.open(CACHE)).put('./index.html',copy)}
      return r;
    });
    e.waitUntil(network.catch(()=>{}));
    e.respondWith((async()=>{
      const saved=await caches.match('./index.html');
      if(!saved)return network;
      // 느린 로밍 환경에서는 기다리지 않고 저장본을 먼저 연다.
      const slow=new Promise(done=>setTimeout(()=>done(saved),SLOW_NETWORK_MS));
      return Promise.race([network.catch(()=>saved),slow]);
    })());
    return;
  }
  if(SHELL.some(p=>u.pathname===HOME+p.slice(2)))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
