// Nimmt Aufgaben aus der freien Lichess-Datenbank (CC0) dazu: node pack-lichess.mjs auswahl.json   (nach Thema sortierte Liste mit id, fen, moves, theme, r)
// Der erste Zug bei Lichess ist der des Gegners. Danach beginnt die Aufgabe. Eigene Aufgaben (ohne r) behalten ihre Kennung und bekommen eine geschaetzte Schwierigkeit.
import fs from "node:fs"; import crypto from "node:crypto"; import { Chess } from "chess.js";
const file = new URL("../site/tasks.json", import.meta.url), old = JSON.parse(fs.readFileSync(file)).filter((t) => !t.l), by = JSON.parse(fs.readFileSync(process.argv[2]));
const GUESS = { matt1: 700, frei: 750, gabel: 900, spiess: 950, fessel: 1000, abzug: 1000, matt2: 1050, kombi: 1100, matt3: 1300 }, EACH = 230, uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const seen = new Set(old.map((t) => t.fen)), out = old.map((t) => ({ ...t, r: t.r ?? GUESS[t.theme] })); let bad = 0;
for (const all of Object.values(by)) {
  const good = [];
  for (const p of all) {
    try {
      const c = new Chess(p.fen), first = c.move(uci(p.moves[0])), fen = c.fen(), moves = p.moves.slice(1); for (const m of moves) c.move(uci(m));
      if (moves.length % 2 === 0 || seen.has(fen) || (p.theme.startsWith("matt") && !c.isCheckmate())) { bad++; continue; }
      seen.add(fen); good.push({ id: "t-" + crypto.createHash("sha1").update(fen).digest("hex").slice(0, 8), fen, moves, theme: p.theme, from: first.from + first.to, r: p.r, l: 1 });
    } catch { bad++; }
  }
  good.sort((a, b) => a.r - b.r); for (let i = 0; i < Math.min(EACH, good.length); i++) out.push(good[Math.floor((i / EACH) ** 1.25 * good.length)]); // etwas mehr leichte
}
const ids = new Set(), list = out.filter((t) => t && !ids.has(t.id) && ids.add(t.id));
fs.writeFileSync(file, "[\n" + list.map((t) => JSON.stringify(t)).join(",\n") + "\n]\n"); console.log(list.length, "Aufgaben, verworfen:", bad, list.reduce((n, t) => ({ ...n, [t.theme]: (n[t.theme] ?? 0) + 1 }), {}));
