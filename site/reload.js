// Neu laden: Browser heben Dateien bis zu zehn Minuten auf. Darum erst alle eigenen Dateien frisch vom Server holen, dann neu starten.
const stamp = () => new Date(document.lastModified).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
export const reloadBar = () => { const done = sessionStorage.getItem("pam-frisch"); sessionStorage.removeItem("pam-frisch"); return `<div class="fresh small muted"><span role="status">${done ? "Neu geladen. " : ""}Fassung vom ${stamp()} Uhr</span><button id="reload">App neu laden</button></div>`; };
const home = new URL("./", location.href).href, own = () => performance.getEntriesByType("resource").filter((r) => r.name.startsWith(home) && !r.name.includes("/stockfish/"));
async function fetchAll() {
  const files = new Set([location.href.split("#")[0], ...own().map((r) => r.name), ...[...document.querySelectorAll("link[href]")].map((l) => l.href)]);
  for (const r of await Promise.all([...files].map((u) => fetch(u, { cache: "reload", signal: AbortSignal.timeout(15000) })))) if (!r.ok && r.status !== 404) throw new Error(r.url); // 404: Datei gibt es in der neuen Fassung nicht mehr
}
const online = async () => (await fetch(home, { method: "HEAD", cache: "no-store" })).headers.get("last-modified"); // Zeitpunkt der letzten Veroeffentlichung
export async function reloadApp(bar) {
  const button = bar.querySelector("button"), say = bar.querySelector("span"); button.disabled = true; say.textContent = "Lädt neu …";
  try { const v = await online(); await fetchAll(); if (v) localStorage.setItem("pam-fassung", v); }
  catch { button.disabled = false; say.textContent = "Das hat nicht geklappt. Prüf deine Verbindung und versuch es noch einmal."; return; }
  sessionStorage.setItem("pam-frisch", "1"); location.reload();
}
// Von selbst aktuell bleiben: beim Start und wenn man zur App zurueckkommt. Nie mitten in einer Partie, einer Aufgabe oder beim Tippen.
let busy = false;
async function keepFresh(start) {
  const at = location.hash; // beim Start darf es ueberall neu laden, aber nicht, wenn man inzwischen weitergegangen ist
  const wait = () => /access_token|neues-passwort/.test(location.hash) || [...document.querySelectorAll("input:not([type=radio],[type=checkbox],[type=color],[type=range])")].some((i) => i.value) || (!(start && location.hash === at) && !/^(#\/(freunde|laeuft|rangliste|einstellungen)?)?$/.test(location.hash));
  if (busy || wait()) return; busy = true;
  try {
    const v = await online(); if (!v || v === localStorage.getItem("pam-fassung")) return;
    const cached = !start || own().some((r) => !r.transferSize); // alles frisch aus dem Netz: nur merken
    if (cached) { await fetchAll(); if (wait()) return; }
    localStorage.setItem("pam-fassung", v); if (cached) location.reload();
  } catch { /* offline: naechstes Mal */ } finally { busy = false; }
}
if (document.readyState === "complete") keepFresh(true); else addEventListener("load", () => keepFresh(true));
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepFresh(false); });
