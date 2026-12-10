// Service worker de Jarvis: permite instalarlo como app y abrirlo aunque la conexión ande mal.
// - La página (HTML): primero la red, y si no hay conexión, la última copia guardada.
// - Archivos de la app (JS, CSS, imágenes, audios): la copia guardada, y se actualiza por detrás.
// - Todo lo de otros sitios (IA, clima, dólar, radios, YouTube) va directo a internet, sin guardar.
const CACHE = 'jarvis-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const viejas = (await caches.keys()).filter((c) => c !== CACHE);
    await Promise.all(viejas.map((c) => caches.delete(c)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    evento.respondWith((async () => {
      try {
        const respuesta = await fetch(request);
        (await caches.open(CACHE)).put(request, respuesta.clone());
        return respuesta;
      } catch {
        return (await caches.match(request)) || (await caches.match(self.registration.scope)) || Response.error();
      }
    })());
    return;
  }

  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const guardada = await cache.match(request);
    const deRed = fetch(request).then((respuesta) => {
      if (respuesta.ok) cache.put(request, respuesta.clone());
      return respuesta;
    }).catch(() => guardada || Response.error());
    return guardada || deRed;
  })());
});

// Tocar la notificación de una alarma vuelve a la pestaña de Jarvis
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (ventanas.length) return ventanas[0].focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
