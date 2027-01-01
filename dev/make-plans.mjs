// Erzeugt ruhige Mittelspiel-Stellungen fuer "Pläne finden". Aufruf: node make-plans.mjs <Sekunden> <Ausgabedatei>
// Die Partien beginnen mit den Eroeffnungen der App. Behalten wird nur, was ruhig ist und einen nachpruefbaren Grund hat.
import fs from "node:fs"; import crypto from "node:crypto"; import { spawn } from "node:child_process";
import { Chess } from "../site/vendor/chess.js"; import { OPENINGS } from "../site/openings.js"; import { reasons } from "../site/plan.js";
const engine = spawn("node", [new URL("../site/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url).pathname]);
let buf = "", on; engine.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { on?.(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const ask = (fen, depth, n) => new Promise((ok) => { const L = []; on = (l) => { const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).* pv (.+)/); if (m) L[m[1] - 1] = { move: m[4].split(" ")[0], pv: m[4].trim().split(" "), v: m[2] === "cp" ? +m[3] : Math.sign(+m[3]) * 2000 }; if (l.startsWith("bestmove")) ok(L.filter(Boolean)); }; engine.stdin.write(`setoption name MultiPV value ${n}\nposition fen ${fen}\ngo depth ${depth}\n`); });
const ch = (v) => 100 / (1 + Math.exp(-0.004 * v)), W = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const mat = (c, me) => c.board().flat().reduce((s, x) => s + (x ? (x.color === me ? 1 : -1) * W[x.type] : 0), 0);
const loud = (fen, pv) => { const c = new Chess(fen), me = c.turn(), a = mat(c, me); for (const [i, m] of pv.entries()) { const x = c.move(uci(m)); if (i > 4 && !x.captured) { c.undo(); break; } if (i > 9) break; } return Math.abs(mat(c, me) - a) > 1; };
engine.stdin.write("uci\nsetoption name Hash value 32\n"); const stop = Date.now() + process.argv[2] * 1000, out = [], seen = new Set(), lines = OPENINGS.flatMap((o) => o.lines);
while (Date.now() < stop) {
  const c = new Chess(); for (const { san } of lines[Math.floor(Math.random() * lines.length)].moves) c.move(san);
  let last = null, kept = 0;
  while (!c.isGameOver() && c.history().length < 64 && Date.now() < stop) {
    const fen = c.fen(), top = await ask(fen, 9, 5), ply = c.history().length;
    if (ply >= 16 && ply - kept > 7 && Math.abs(top[0].v) < 160 && top.length === 5 && !c.inCheck() && top.slice(0, 3).every((l) => { const m = new Chess(fen).move(uci(l.move)); return !m.captured && !m.san.includes("+"); })) {
      const deep = await ask(fen, 17, 3), best = deep[0], m = new Chess(fen).move(uci(best.move)), why = reasons(fen, best.move);
      if (Math.abs(best.v) < 170 && !m.captured && !m.san.includes("+") && why.length && !loud(fen, best.pv)) {
        const all = await ask(fen, 13, 60), ref = Math.max(best.v, all[0].v), good = new Map(deep.map((l) => [l.move, l.v])); for (const l of all) if (!good.has(l.move)) good.set(l.move, l.v);
        const loss = (v) => ch(ref) - ch(v), ok = [...good].filter(([, v]) => loss(v) < 4).map(([x]) => x), poor = all.filter((l) => loss(l.v) >= 7).length, ideas = new Set(ok.flatMap((x) => reasons(fen, x).map((r) => r.k)));
        const moves = c.moves({ verbose: true }).map((x) => x.from + x.to + (x.promotion ?? "")), tried = {}; for (const x of moves) for (const r of reasons(fen, x)) if (!ideas.has(r.k)) { const v = good.get(x) ?? -2000; if (!(tried[r.k]?.v > v)) tried[r.k] = { x, v }; }
        const f = fen.split(" "); f[1] = f[1] === "w" ? "b" : "w"; f[3] = "-"; const pass = f.join(" "), threat = (await ask(pass, 12, 1))[0]; // droht etwas, ist die Stellung nicht ruhig
        if (ok.length > 1 && threat && threat.v < 400 && !loud(pass, threat.pv) && ok.length <= 9 && poor >= 8 && !seen.has(fen.split(" ")[0])) { seen.add(fen.split(" ")[0]); kept = ply;
          out.push({ id: "p-" + crypto.createHash("sha1").update(fen).digest("hex").slice(0, 8), fen, from: last && last.from + last.to, best: best.move, pv: best.pv.slice(0, 5), good: ok, idea: why[0].k, not: Object.fromEntries(Object.entries(tried).map(([k, t]) => [k, t.x])) }); fs.writeFileSync(process.argv[3], JSON.stringify(out)); }
      }
    }
    const near = top.filter((l) => top[0].v - l.v < 70), w = near.map((l) => Math.exp((l.v - top[0].v) / 35)); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0) i++; last = c.move(uci(near[Math.min(i, near.length - 1)].move));
  }
}
const n = {}; for (const x of out) n[x.idea] = (n[x.idea] ?? 0) + 1; console.log(out.length, JSON.stringify(n)); process.exit(0);
