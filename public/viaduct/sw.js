// Keeps the whole simulation on the device. A new version replaces the old one in a single step.
const V = "viaduct-85cb19054316", FILES = ["./", "app.mjs", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("viaduct-") && n !== V).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const page = e.request.mode === "navigate";
  e.respondWith(caches.open(V).then((c) => c.match(page ? "./" : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
