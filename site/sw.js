// Nur fuer Benachrichtigungen. Dateien werden hier nicht zwischengespeichert.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d; try { d = e.data.json(); } catch { d = { title: "Pam Schach", text: "Es gibt etwas Neues.", hash: "#/" }; }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.text, tag: d.hash, renotify: true, icon: "logo-192.png", data: d.hash })); // je Partie nur eine Meldung, die neueste
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const hash = String(e.notification.data ?? "#/");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => { const c = all[0]; if (!c) return self.clients.openWindow(`./${hash}`); c.postMessage({ go: hash }); return c.focus(); }));
});
