// Keeps the whole simulation on the device. A new version replaces the old one in a single step.
const V = "viaduct-2f799ca0f557", FILES = ["./", "app.mjs", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "c2_boxer.bin", "c2_facet.bin", "c2_lux.bin", "c2_plank.bin", "c2_pod.bin", "c2_super.bin", "c2_titan.bin", "c2_volta.bin", "c2_xsuv.bin", "c2_wheels.bin", "hero.bin", "hero_a.webp", "hero_n.webp", "hero_o.webp", "hero_h.webp", "snd2.bin", "heavy_dozer.bin", "heavy_excavator.bin", "heavy_loader.bin", "heavy_truck.bin", "heavy_ctl.bin", "heavy_worksite.bin", "heavy_labels.webp", "plane.bin", "stunt.bin", "racer.bin", "bizjet.bin", "delta.bin"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("viaduct-") && n !== V).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const page = e.request.mode === "navigate";
  e.respondWith(caches.open(V).then((c) => c.match(page ? "./" : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
