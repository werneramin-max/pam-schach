// Benachrichtigungen aufs Handy (Web Push). Das Schluesselpaar erzeugt sich beim ersten Mal selbst, der geheime Teil verlaesst die Datenbank nur hierher.
import webpush from "npm:web-push@3.6.7";
// deno-lint-ignore no-explicit-any
type Db = any;
export type Note = { to: string; title: string; text: string; hash: string } | null;
const SITE = "https://werneramin-max.github.io/pam-schach/"; // Absender fuer die Push-Dienste
let keys: { public_key: string; private_key: string } | null = null;

export async function pushKey(db: Db) {
  if (keys) return keys;
  const read = async () => { const { data, error } = await db.from("push_keys").select("public_key,private_key").eq("id", 1).maybeSingle(); if (error) throw error; return data; };
  keys = await read();
  if (!keys) { const k = webpush.generateVAPIDKeys(); await db.from("push_keys").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }); keys = await read(); } // war jemand schneller, gilt dessen Paar
  return keys!;
}
export async function send(db: Db, subs: { endpoint: string; p256dh: string; auth: string }[], note: { title: string; text: string; hash: string }) {
  const k = await pushKey(db);
  await Promise.all(subs.map(async (s) => {
    try {
      const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: note.title, text: note.text, hash: note.hash }),
        { vapidDetails: { subject: SITE, publicKey: k.public_key, privateKey: k.private_key }, TTL: 86400, urgency: "high" });
      const headers = new Headers(); for (const [n, v] of Object.entries(r.headers)) if (n !== "Content-Length") headers.set(n, String(v));
      const res = await fetch(r.endpoint, { method: "POST", headers, body: new Uint8Array(r.body as Uint8Array), redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (res.status === 404 || res.status === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); // Geraet abgemeldet
      else if (!res.ok) console.error("push", res.status, (await res.text()).slice(0, 200));
    } catch (e) { console.error("push", e); }
  }));
}
export async function notify(db: Db, note: Note) {
  if (!note) return;
  const { data } = await db.rpc("push_to", { p_user: note.to });
  if (data?.length) await send(db, data, note);
}
