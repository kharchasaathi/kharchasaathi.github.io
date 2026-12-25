// Network-only application. Never store login links, account data or API responses.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => /^ks-cache-v\d+$/.test(key)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" ||
      url.origin !== self.location.origin || /^\/(?:api|__)(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(request, {cache: "no-store"}).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Offline | KharchaSaathi</title><main><h1>You are offline</h1>' +
    '<p>Reconnect and refresh to open KharchaSaathi. Check your records before retrying any payment.</p>' +
    '<a href="/index.html">Return home</a></main></html>',
    {status: 503, headers: {"Content-Type":"text/html; charset=utf-8", "Cache-Control":"no-store",
      "Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'", "Referrer-Policy":"no-referrer"}}
  )));
});
