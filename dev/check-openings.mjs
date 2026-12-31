// Prueft alle Varianten: erlaubte Zuege, je Stellung nur ein eigener Zug, und kein eigener Zug ist deutlich schlechter als der beste.
// Aufruf: node check-openings.mjs   (npm i stockfish noetig)
import { createRequire } from "node:module"; import fs from "node:fs";
const { Chess } = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../site/vendor/chess.js", import.meta.url)).toString("base64"));
const { OPENINGS } = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../site/openings.js", import.meta.url)).toString("base64"));
const { spawn } = await import("node:child_process"), engine = spawn("node", [new URL("../site/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url).pathname]);
let buf = "", wait; engine.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { wait?.(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const cache = new Map(), evalFen = (fen) => cache.get(fen) ?? new Promise((ok) => { let s, best; wait = (l) => { const m = l.match(/score (cp|mate) (-?\d+)/); if (m) s = m[1] === "cp" ? +m[2] : Math.sign(+m[2]) * 3000; if (l.startsWith("bestmove")) { best = l.split(" ")[1]; const r = { s, best }; cache.set(fen, r); ok(r); } }; engine.stdin.write(`position fen ${fen}\ngo depth 15\n`); });
engine.stdin.write("uci\n"); let bad = 0, n = 0; const ids = new Set();
const [part, parts] = (process.argv[2] ?? "0/1").split("/").map(Number); // z. B. 0/4 prueft das erste Viertel
for (const o of OPENINGS.filter((_, i) => i % parts === part)) { const book = new Map(); for (const l of o.lines) {
  if (ids.has(l.id)) { bad++; console.log("doppelte id", l.id); } ids.add(l.id);
  const c = new Chess(); let end;
  for (const [i, { san, text }] of l.moves.entries()) {
    const fen = c.fen(), key = fen.split(" ").slice(0, 4).join(" "), mine = c.turn() === o.color; let m;
    try { m = c.move(san); } catch { bad++; console.log("VERBOTEN", l.id, i, san); break; }
    if (m.san !== san) { bad++; console.log("Schreibweise", l.id, san, m.san); }
    const a = await evalFen(fen), b = await evalFen(c.fen()), loss = a.s + b.s; end = mine ? -b.s : b.s; n++;
    if (mine) { if (!text) { bad++; console.log("ohne Text", l.id, san); } if (book.has(key) && book.get(key) !== san) { bad++; console.log("WIDERSPRUCH", l.id, san, book.get(key)); } book.set(key, san); if (loss > 45) { bad++; console.log("SCHWACH", l.id, i, san, loss, "besser", a.best); } }
    else if (loss > 70) console.log("  Gegnerfehler", l.id, i, san, loss);
  }
  if (l.moves.length % 2 !== (o.color === "w" ? 1 : 0)) { bad++; console.log("endet nicht mit eigenem Zug", l.id); }
  if (end < -100) { bad++; console.log("SCHLECHTES ENDE", l.id); }
  console.log(l.id, "am Ende fuer dich:", (end / 100).toFixed(2));
} }
console.log(n, "Zuege,", bad, "Probleme"); engine.kill(); process.exit(bad ? 1 : 0);
