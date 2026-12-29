// Benachrichtigungen auf diesem Geraet und die Meldung "ich schaue gerade zu", damit niemand unnoetig angepingt wird.
const ON = "pam-push", bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
// an, aus, verboten (im Browser gesperrt), homescreen (iPhone: erst zum Home-Bildschirm hinzufuegen), nie
export const pushState = () => can() ? (Notification.permission === "denied" ? "verboten" : Notification.permission === "granted" && localStorage.getItem(ON) === "an" ? "an" : "aus") : iphone() && !navigator.standalone ? "homescreen" : "nie";
let sb, rpc;
const call = async (body) => { const { data, error } = await sb.functions.invoke("move", { body }); if (error || data?.error) throw new Error(data?.error ?? "Keine Verbindung zum Server. Bitte gleich noch einmal versuchen."); return data; };
async function subscribe() {
  await navigator.serviceWorker.register("sw.js"); const reg = await navigator.serviceWorker.ready, { key } = await call({ push: "key" });
  let s = await reg.pushManager.getSubscription(); const old = s?.options?.applicationServerKey;
  if (s && old && String(new Uint8Array(old)) !== String(bytes(key))) { await s.unsubscribe(); s = null; }
  s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  const j = s.toJSON(); await rpc("push_on", { p_endpoint: j.endpoint, p_key: j.keys.p256dh, p_auth: j.keys.auth }); return s;
}
export async function pushOn() { // muss direkt aus einem Tippen kommen, sonst fragt das iPhone nicht
  if (await Notification.requestPermission() !== "granted") throw new Error("Ohne deine Erlaubnis kann ich mich nicht melden.");
  try { await subscribe(); } catch (e) { throw e.name === "AbortError" || e.name === "NotAllowedError" ? new Error("Dieser Browser lässt Benachrichtigungen gerade nicht zu.") : e; }
  localStorage.setItem(ON, "an");
}
export async function pushOff() {
  if (localStorage.getItem(ON) !== "an") return; localStorage.setItem(ON, "aus");
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (!s) return;
  await rpc("push_off", { p_endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe();
}
export async function pushTest() { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); await call({ push: "test", endpoint: s?.endpoint }); }
// Sagt dem Server, dass der Gegner etwas erfahren soll. Stoert die Partie nie.
export const tell = (push, id) => { sb.functions.invoke("move", { body: { push, id } }).catch(() => {}); };

export function startPush(client, call2, session, config) {
  sb = client; rpc = call2; let last = "";
  const here = (on) => { const t = session()?.access_token; if (!t) return; fetch(`${config.SUPABASE_URL}/rest/v1/rpc/here`, { method: "POST", keepalive: true, headers: { apikey: config.SUPABASE_KEY, authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ p_on: on }) }).catch(() => {}); };
  const beat = () => { if (document.hidden) return; here(true); const id = session()?.user.id; if (id && id !== last) { last = id; if (pushState() === "an") subscribe().catch(() => {}); } }; // Anmeldung des Geraets auffrischen
  setInterval(beat, 10000); beat();
  document.addEventListener("visibilitychange", () => document.hidden ? here(false) : beat()); addEventListener("pagehide", () => here(false));
  navigator.serviceWorker?.addEventListener("message", (e) => { if (/^#\//.test(e.data?.go)) location.hash = e.data.go; });
}
