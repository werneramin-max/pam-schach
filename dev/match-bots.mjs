// Misst Bots gegeneinander. Aufruf: node match-bots.mjs <Sekunden> <Name:Name> ...   Namen aus bots.js oder n<noise>/<slip>/<depth>, z. B. n100/0.05/5
import fs from "node:fs"; import { spawn } from "node:child_process"; import os from "node:os";
const data = (f) => "data:text/javascript;base64," + fs.readFileSync(new URL("../site/" + f, import.meta.url)).toString("base64"), { Chess } = await import(data("vendor/chess.js"));
const [secs, ...pairs] = process.argv.slice(2), end = Date.now() + secs * 1000;
const { BOTS, choose } = await import("data:text/javascript;base64," + Buffer.from(fs.readFileSync(new URL("../site/bots.js", import.meta.url), "utf8").replace(/^import .*$/m, "")).toString("base64"));
const spec = (s) => { const m = s.match(/^n([\d.]+)\/([\d.]+)\/(\d+)$/); return m ? { noise: +m[1], slip: +m[2], depth: +m[3] } : s[0] === "e" && +s.slice(1) ? { limit: +s.slice(1) } : BOTS.find((b) => b.name === s); };
function engine() {
  const p = spawn("node", [new URL("../site/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url).pathname]); let buf = "", on = () => {}; p.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { on(buf.slice(0, i)); buf = buf.slice(i + 1); } });
  p.stdin.write("uci\nsetoption name Hash value 16\n");
  const analyse = (fen, { depth, multipv = 1, elo }) => new Promise((ok) => { const lines = []; on = (l) => { const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).* pv (\S+)/); if (m) lines[m[1] - 1] = { move: m[4], cp: m[2] === "cp" ? +m[3] : null, mate: m[2] === "mate" ? +m[3] : null }; if (l.startsWith("bestmove")) ok({ best: l.split(" ")[1], lines: lines.filter(Boolean) }); };
    p.stdin.write(`setoption name MultiPV value ${multipv}\nsetoption name UCI_LimitStrength value ${!!elo}\n${elo ? `setoption name UCI_Elo value ${elo}\n` : ""}position fen ${fen}\ngo depth ${depth}\n`); });
  return { analyse, stop: () => p.kill() };
}
const tally = Object.fromEntries(pairs.map((p) => [p, [0, 0, 0]])); let turn = 0;
await Promise.all(Array.from({ length: os.cpus().length }, async () => {
  const e = engine();
  while (Date.now() < end) {
    const n = turn++, name = pairs[n % pairs.length], two = name.split(":").map(spec), flip = Math.floor(n / pairs.length) % 2, c = new Chess(); let win = null;
    for (let i = 0; i < 4; i++) { const m = c.moves(); c.move(m[Math.floor(Math.random() * m.length)]); }
    while (!c.isGameOver() && Date.now() < end + 8000) {
      // Mit UCI_Elo waehlt Stockfish den Zug schon auf geringer Tiefe, laengeres Rechnen aendert nichts. Darum reicht hier Tiefe 8.
      const w = c.turn() === "w", b = two[w !== !!flip ? 0 : 1], r = await e.analyse(c.fen(), b.limit ? { depth: 8, elo: b.limit } : { depth: b.depth, multipv: 60 }); c.move(b.limit ? r.best : choose(b, r.lines));
      if (c.history().length % 20 === 0 && !c.isGameOver()) { const x = (await e.analyse(c.fen(), { depth: 8 })).lines[0], v = x.mate != null ? Math.sign(x.mate) * 9999 : x.cp; if (Math.abs(v) > 1100 || c.history().length >= 160) { win = Math.abs(v) < 150 ? 0 : v > 0 === (c.turn() === "w") ? 1 : -1; break; } }
    }
    if (win === null) { if (!c.isGameOver()) break; win = c.isCheckmate() ? (c.turn() === "w" ? -1 : 1) : 0; }
    if (flip) win = -win; tally[name][win > 0 ? 0 : win ? 2 : 1]++;
  }
  e.stop();
}));
for (const [p, [w, d, l]] of Object.entries(tally)) { const n = w + d + l, s = Math.min(1 - .5 / n, Math.max(.5 / n, (w + d / 2) / n)); console.log(p.padEnd(34), `${w}/${d}/${l}`.padEnd(12), `Punkte ${(s * 100).toFixed(0)} %  Elo ${(-400 * Math.log10(1 / s - 1)).toFixed(0)} ±${(400 / Math.LN10 / Math.sqrt(n * s * (1 - s))).toFixed(0)}`); }
