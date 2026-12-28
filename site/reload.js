// Neu laden: Browser heben Dateien bis zu zehn Minuten auf. Darum erst alle eigenen Dateien frisch vom Server holen, dann neu starten.
const stamp = () => new Date(document.lastModified).toLocaleString("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
export const reloadBar = () => { const done = sessionStorage.getItem("pam-frisch"); sessionStorage.removeItem("pam-frisch"); return `<div class="fresh small muted"><span role="status">${done ? "Neu geladen. " : ""}Fassung vom ${stamp()} Uhr</span><button id="reload">App neu laden</button></div>`; };
export async function reloadApp(bar) {
  const button = bar.querySelector("button"), say = bar.querySelector("span"); button.disabled = true; say.textContent = "Lädt neu …";
  const files = new Set([location.href.split("#")[0], ...performance.getEntriesByType("resource").map((r) => r.name)].filter((u) => u.startsWith(new URL("./", location.href).href) && !u.includes("/stockfish/")));
  try { for (const r of await Promise.all([...files].map((u) => fetch(u, { cache: "reload", signal: AbortSignal.timeout(15000) })))) if (!r.ok) throw new Error(r.url); }
  catch { button.disabled = false; say.textContent = "Das hat nicht geklappt. Prüf deine Verbindung und versuch es noch einmal."; return; }
  sessionStorage.setItem("pam-frisch", "1"); location.reload();
}
