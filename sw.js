// Site taşındı: eski kopya silinir, ziyaretçi yönlendirme sayfasını görür.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (olay) => {
  olay.waitUntil(
    caches
      .keys()
      .then((adlar) => Promise.all(adlar.filter((a) => a.startsWith('belge-karart-')).map((a) => caches.delete(a))))
      .then(() => self.registration.unregister())
  );
});
