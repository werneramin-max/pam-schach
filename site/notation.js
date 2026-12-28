// Zuege als deutsche Kurzform (Lb5+) oder in Worten (Läufer nach b5, Schach).
const N = { N: "Springer", B: "Läufer", R: "Turm", Q: "Dame", K: "König" }, G = { N: "S", B: "L", R: "T", Q: "D" }, BACK = { S: "N", L: "B", T: "R", D: "Q", K: "K" };
export const german = (san) => san.replace(/[NBRQ]/g, (x) => G[x]);
export function words(san) {
  const end = san.endsWith("#") ? ", Schachmatt" : san.endsWith("+") ? ", Schach" : "";
  if (san.startsWith("O-O-O")) return "lange Rochade" + end;
  if (san.startsWith("O-O")) return "kurze Rochade" + end;
  const m = san.match(/^([NBRQK]?)([a-h]?[1-8]?)(x?)([a-h][1-8])(?:=([NBRQ]))?[+#]?$/); if (!m) return german(san);
  const who = m[1] ? N[m[1]] + (m[2] ? ` von ${m[2].length === 1 && /\d/.test(m[2]) ? `Reihe ${m[2]}` : m[2]}` : "") : m[3] ? `${m[2]}-Bauer` : "Bauer";
  return `${who} ${m[3] ? "schlägt auf" : "nach"} ${m[4]}${m[5] ? ` und wird ${m[5] === "Q" ? "eine Dame" : `ein ${N[m[5]]}`}` : ""}${end}`;
}
export const wordy = () => localStorage.getItem("pam-words") !== "0";
export const setWordy = (on) => localStorage.setItem("pam-words", on ? "1" : "0");
export const fmt = (san) => wordy() ? words(san) : german(san);
// Ersetzt Kurzformen mit Figurenbuchstaben in einem deutschen Text. Reine Felder wie e4 bleiben stehen.
export const fmtText = (t) => !wordy() ? t : t.replace(/\b([KDTLS])([a-h]?[1-8]?)(x?)([a-h][1-8])([+#]?)(?![a-z0-9])/g, (_, p, o, x, sq, e) => words(BACK[p] + o + x + sq + e)).replace(/\b([a-h])x([a-h][1-8])\b/g, (_, f, sq) => `${f}-Bauer schlägt auf ${sq}`);
