// Benachrichtigungen und App ohne Internet. Der Vorrat "pam-app-…" wird von offline.js angelegt, nur auf Wunsch.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
// Mit Netz kommt alles wie immer vom Server. Antwortet er nicht, kommt die Datei aus dem Vorrat, dann eine Weile gleich von dort.
let down = 0;
self.addEventListener("fetch", (e) => {
  const q = e.request, scope = self.registration.scope; if (q.method !== "GET" || !q.url.startsWith(scope) || (!q.destination && /^(no-store|reload|no-cache)$/.test(q.cache))) return;
  e.respondWith((async () => {
    const names = (await caches.keys()).filter((k) => k.startsWith("pam-app-")).sort(); if (!names.length) return fetch(q);
    const copy = await (await caches.open(names[0])).match(q.mode === "navigate" ? scope : q.url, { ignoreSearch: true, ignoreVary: true }); if (!copy) return fetch(q);
    if (!navigator.onLine || Date.now() - down < 15000) return copy;
    const r = await Promise.race([fetch(q).catch(() => null), new Promise((ok) => setTimeout(ok, 4000, null))]);
    if (r && (r.ok || r.type === "opaqueredirect")) return r; down = Date.now(); return copy;
  })());
});
self.addEventListener("push", (e) => {
  let d; try { d = e.data.json(); } catch { d = { title: "Pam Schach", text: "Es gibt etwas Neues.", hash: "#/" }; }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.text, tag: d.hash, renotify: true, icon: "logo-192.png", data: d.hash })); // je Partie nur eine Meldung, die neueste
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const hash = String(e.notification.data ?? "#/");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => { const c = all[0]; if (!c) return self.clients.openWindow(`./${hash}`); c.postMessage({ go: hash }); return c.focus(); }));
});
