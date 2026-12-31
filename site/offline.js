// Ueben ohne Internet. Drei Teile: (1) alle Dateien der App aufs Geraet laden, sw.js liefert sie ohne Netz aus.
// (2) Lesende Serveraufrufe merken sich ihre letzte Antwort. (3) Ergebnisse ohne Netz kommen in eine Warteschlange und werden spaeter nachgetragen.
const CACHE = "pam-app-", READY = "pam-offline", home = new URL("./", location.href).href, NEED = "Dafür brauchst du Internet.", DAYS = [0, 1, 3, 7, 14, 30], DAY = 864e5;
const READS = ["learn_status", "own_list", "daily_status", "rush_board", "home", "friend_list", "friends_live", "team_list", "bot_status", "leaderboard", "head_to_head", "my_stats", "badge_check", "board_list"];
let sb, config, uid = () => null, onChange = () => {}, off = false, wake, gone = new Promise((r) => { wake = r; }), timer, flushing = null;
const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const key = (name) => `pam-merk-${uid()}-${name}`, get = (name) => read(key(name), null), put = (name, v) => write(key(name), v);
const waiting = () => read(key("warteschlange"), []), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());

// ---------- Netz da oder nicht ----------
export const offline = () => off;
async function probe() { // jede Antwort des Servers zaehlt, auch eine Fehlermeldung
  if (!navigator.onLine) return false;
  try { await fetch(`${config.SUPABASE_URL}/auth/v1/health`, { headers: { apikey: config.SUPABASE_KEY }, cache: "no-store", signal: AbortSignal.timeout(5000) }); return true; } catch { return false; }
}
async function setOff(v) {
  if (v === off) return; off = v; clearInterval(timer); document.documentElement.toggleAttribute("data-offline", v);
  if (v) { wake(); timer = setInterval(again, 10000); onChange(true, 0); return; }
  gone = new Promise((r) => { wake = r; }); const n = waiting().length; await flush(); onChange(false, n - waiting().length);
}
const again = async () => { if (off && await probe()) await setOff(false); };
export const check = async () => { if (await probe()) await again(); else await setOff(true); return !off; };

// Gespeicherte Anmeldung. Ist sie abgelaufen und kein Netz da, kann Supabase sie nicht erneuern, sie gilt hier aber weiter.
export const savedSession = () => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)), s = k && read(k, null); return s?.user ? s : null; };
export async function startSession(client, cfg, session, changed) {
  sb = client; config = cfg; uid = () => session()?.user.id; onChange = changed;
  addEventListener("offline", () => setOff(true)); addEventListener("online", again); document.addEventListener("visibilitychange", () => { if (!document.hidden) again(); });
  const real = sb.auth.getSession().then((r) => r.data.session), saved = savedSession(); if (!saved) return real;
  const net = check(); return Promise.race([real.then((s) => s ?? net.then((ok) => (ok ? s : saved))), net.then((ok) => (ok ? real : saved))]);
}

// ---------- Serveraufrufe ----------
const text = (e) => (e.code === "P0001" ? e.message : "Keine Verbindung zum Server. Bitte gleich noch einmal versuchen.");
export async function rpc(name, args) {
  const local = READS.includes(name) && !args || name in WRITES;
  if (off) return offlineCall(name, args);
  if (local && waiting().length) { await Promise.race([flush(), gone]); if (off) return offlineCall(name, args); }
  const id = uid(), r = await Promise.race([sb.rpc(name, args), ...(local ? [gone.then(() => null), wait(15000).then(() => null)] : [])]);
  if (!r || (r.error && !r.status)) { // nichts angekommen: wirklich kein Netz?
    if (off || !(await probe())) { await setOff(true); return offlineCall(name, args); }
    throw new Error(text({}));
  }
  if (r.error) throw new Error(text(r.error));
  if (READS.includes(name) && !args && id && id === uid()) put(name, r.data);
  return r.data;
}
function offlineCall(name, args) {
  if (name in WRITES) { const answer = WRITES[name](args); if (!put("warteschlange", [...waiting(), { name, args, day: today() }])) throw new Error("Der Speicher auf diesem Gerät ist voll."); return answer; }
  if (!READS.includes(name) || args) throw new Error(NEED);
  const v = get(name); if (v === null) throw new Error("Das ist noch nicht für unterwegs geladen. Dafür brauchst du einmal Internet.");
  if (name === "learn_status") for (const s of Object.values(v)) s.due = Date.parse(s.at) <= Date.now();
  if (name === "daily_status" && v.day !== today()) return { ...v, day: today(), mine: null, friends: [] };
  if (name === "friends_live") return { ...v, games: [] };
  if (name === "home") return { ...v, challenges: [], invites: [] };
  if (name === "badge_check") return v.map((b) => ({ ...b, fresh: false }));
  return v;
}
// Was ohne Netz gespeichert werden darf. Jede Funktion aendert die gemerkten Antworten so, wie es der Server spaeter tut.
const WRITES = {
  learn_result({ p_line, p_ok }) {
    const st = get("learn_status") ?? {}, v = st[p_line] ?? { box: 0, at: new Date(0).toISOString() }; if (p_ok && Date.parse(v.at) > Date.now()) return;
    const box = p_ok ? Math.min(5, v.box + 1) : 0; st[p_line] = { box, at: new Date(Date.now() + DAYS[box] * DAY).toISOString() }; put("learn_status", st);
  },
  daily_save({ p_ok }) { const d = offlineCall("daily_status"); put("daily_status", { ...d, mine: d.mine ?? p_ok }); },
  rush_save({ p_score }) {
    const rows = get("rush_board") ?? [], old = rows.find((r) => r.me), best = old?.best ?? 0;
    if (old) old.best = Math.max(best, p_score); else rows.push({ username: get("home")?.me?.username ?? "Du", best: p_score, me: true });
    put("rush_board", rows.sort((a, b) => b.best - a.best)); return { record: p_score > best, best: Math.max(best, p_score) };
  },
  save_bot_game(g) {
    if (g.p_placement) throw new Error("Die Einstufung lässt sich nur mit Internet speichern."); // daran haengt die Elo
    if (g.p_score === 0 && (g.p_moves.length + (g.p_color === "w" ? 1 : 0)) >> 1 < 2) return; // abgebrochen, zaehlt nicht
    const s = get("bot_status"); if (s) put("bot_status", { ...s, games: [{ id: g.p_id, level: g.p_level, color: g.p_color, moves: g.p_moves, score: g.p_score, placement: false, rated: false, delta: null, created_at: new Date().toISOString() }, ...s.games] });
  },
  board_save({ p_id, p_name, p_start, p_moves }) { put("board_list", [{ id: p_id, name: p_name, start: p_start, moves: p_moves }, ...(get("board_list") ?? [])]); },
  board_delete({ p_id }) { put("board_list", (get("board_list") ?? []).filter((x) => x.id !== p_id)); },
  review_save({ p_tasks }) {
    const list = get("own_list") ?? [], fresh = p_tasks.filter((t) => !list.some((x) => x.id === t.id)); put("own_list", [...fresh.map((t) => ({ ...t, at: new Date().toISOString() })), ...list]); return fresh.length;
  },
};
const flush = () => (flushing ??= send().finally(() => { flushing = null; }));
async function send() {
  const id = uid();
  for (let x; id === uid() && (x = waiting()[0]);) {
    if (!(x.name === "daily_save" && x.day !== today())) { // eine alte Aufgabe des Tages darf nicht als heutige zaehlen
      const r = await Promise.race([sb.rpc(x.name, x.args), wait(15000).then(() => null)]);
      if (!r || (r.error && (!r.status || r.status >= 500 || [401, 403, 408, 429].includes(r.status)))) return; // spaeter noch einmal
    }
    if (id !== uid()) return; put("warteschlange", waiting().slice(1)); // angekommen oder vom Server endgueltig abgelehnt
  }
}

// ---------- App aufs Geraet laden ----------
export const canLoad = () => "serviceWorker" in navigator && "caches" in window;
export const ready = async () => canLoad() && !!localStorage.getItem(READY) && (await caches.keys()).some((k) => k.startsWith(CACHE));
const stamp = async () => { const r = await fetch(home, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(); return r.headers.get("last-modified") ?? "da"; };
let loading = null;
export const load = (say = () => {}) => (loading ??= loadAll(say).finally(() => { loading = null; }));
async function loadAll(say) {
  const name = CACHE + Date.now();
  try {
    await navigator.serviceWorker.register("sw.js"); const v = await stamp(), files = await (await fetch("dateien.json", { cache: "no-cache" })).json(), c = await caches.open(name); let done = 0;
    const todo = [...files], work = async () => { for (let f; (f = todo.shift()) !== undefined;) { const r = await fetch(home + f, { cache: "no-cache", signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(f); await c.put(home + f, r); say(Math.round(++done / files.length * 100)); } };
    await Promise.all(Array.from({ length: 5 }, work)); if (await stamp() !== v) throw new Error("neue Fassung"); // mitten im Laden veroeffentlicht: nichts mischen
    for (const n of READS) if (n !== "badge_check" || !get(n)) await rpc(n); if (off) throw new Error();
    for (const k of await caches.keys()) if (k.startsWith(CACHE) && k !== name) await caches.delete(k);
    localStorage.setItem(READY, v); navigator.storage?.persist?.().catch(() => {});
  } catch (e) { await caches.delete(name).catch(() => {}); throw new Error(e.name === "QuotaExceededError" ? "Auf diesem Gerät ist zu wenig Platz." : "Das Laden hat nicht geklappt. Prüf deine Verbindung und versuch es noch einmal."); }
}
export async function unload() { localStorage.removeItem(READY); for (const k of await caches.keys()) if (k.startsWith(CACHE)) await caches.delete(k); }
// Einmal geladen, bleibt der Vorrat von selbst aktuell.
export async function keepLoaded() { try { if (!off && uid() && await ready() && await stamp() !== localStorage.getItem(READY)) await load(); } catch { /* naechstes Mal */ } }

const iphone = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) && !navigator.standalone;
export async function offlinePanel(box) { // Kasten in Einstellungen und Aufgaben
  if (!box) return; if (!canLoad()) { box.innerHTML = '<h2>Ohne Internet üben</h2><p class="small muted" style="margin:0">Dieser Browser kann das leider nicht.</p>'; return; }
  const have = await ready(), n = waiting().length;
  box.innerHTML = `<h2>Ohne Internet üben</h2><p class="small muted">${have ? "<b>Bereit für unterwegs.</b> Aufgaben, Endspiele, Eröffnungen und Übungspartien gegen Bots gehen jetzt ohne Netz. Öffne einfach die App. Sie bleibt von selbst aktuell." : "Lädt Aufgaben, Endspiele, Eröffnungen, Bots und den Schachcomputer auf dieses Gerät, etwa 5 MB. Deine Ergebnisse trage ich nach, sobald du wieder Netz hast."}${!have && iphone() ? " Auf dem iPhone: Mach das in der App vom Home-Bildschirm, nicht in Safari." : ""}</p>${n ? `<p class="small">${n === 1 ? "1 Ergebnis wartet" : `${n} Ergebnisse warten`} noch auf Internet.</p>` : ""}${off ? "" : have ? '<button data-off="weg">Vom Gerät löschen</button>' : '<button class="main" data-off="laden">Für unterwegs laden</button>'}<p class="small" role="status" style="margin:.6rem 0 0"></p>`;
  const b = box.querySelector("[data-off]"), out = box.querySelector("[role=status]"); if (!b) return;
  b.onclick = async (e) => { e.stopPropagation(); b.disabled = true;
    try { if (b.dataset.off === "weg") await unload(); else await load((p) => { out.textContent = `Lädt … ${p} %`; }); await offlinePanel(box); } catch (x) { b.disabled = false; out.textContent = x.message; } };
}
