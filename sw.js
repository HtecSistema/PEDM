// ===== ADMIP 360 - sw.js - NAO PRECISA MEXER, SO MUDA NO version.json =====
async function pegarVersao(){
  try{
    const resp = await fetch('version.json?t=' + Date.now());
    const dados = await resp.json();
    return dados.versao || '20261211-1';
  }catch(e){
    return '20261211-1';
  }
}

const ARQUIVOS = [
  './',
  './index.html',
  './anexo.css',
  './anexo.js',
  './manifest.json',
  './version.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    pegarVersao().then((versao) => {
      const CACHE = 'admip-360-' + versao;
      return caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting());
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    pegarVersao().then((versao) => {
      const CACHE = 'admip-360-' + versao;
      return caches.keys().then((chaves) => Promise.all(
        chaves.map((chave) => { if (chave !== CACHE) return caches.delete(chave); })
      )).then(() => self.clients.claim());
    })
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((resp) => {
      const copia = resp.clone();
      pegarVersao().then((versao) => {
        caches.open('admip-360-' + versao).then((cache) => cache.put(e.request, copia));
      });
      return resp;
    }).catch(() => caches.match(e.request))
  );
});