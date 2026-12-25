// Sayfanın kendisini saklar ki internet kapalıyken de açılsın.
// Yalnız sitenin kendi dosyaları saklanır; belgeler buraya hiç uğramaz.
const SURUM = "f59a8f3b17";
const DOSYALAR = ["./","gizlilik.html","rehber/kimlik-fotografi-gonderirken.html","rehber/kimlik-fotografimi-gonderdim.html","rehber/otel-kimlik-fotokopisi.html","belge-karart-e7f48bd37f.js","stil-08aa843f92.css","plus-jakarta-sans.woff2","ikon-512.png","manifest.webmanifest"];
const DEPO = `belge-karart-${SURUM}`;

self.addEventListener('install', (olay) => {
  // 'reload': tarayıcının 10 dakikalık önbelleğindeki eski sayfa yeni depoya girmesin.
  const istekler = DOSYALAR.map((u) => new Request(u, { cache: 'reload' }));
  olay.waitUntil(caches.open(DEPO).then((d) => d.addAll(istekler)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    caches
      .keys()
      .then((adlar) =>
        Promise.all(
          adlar.filter((a) => a.startsWith('belge-karart-') && a !== DEPO).map((a) => caches.delete(a))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (olay) => {
  const { request } = olay;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Önce ağ: düzeltmeler hemen ulaşsın. Ağ yoksa saklanan sayfa, o da yoksa ana sayfa.
    olay.respondWith(
      fetch(request).catch(
        async () => (await caches.match(request, { ignoreSearch: true })) ?? Response.redirect('./')
      )
    );
    return;
  }
  olay.respondWith(caches.match(request).then((bulunan) => bulunan ?? fetch(request)));
});
