// Erzeugt Taktikaufgaben aus Partien schwacher Bots. Aufruf: node make-tasks.mjs <Sekunden> <Ausgabedatei> [motive]
// Mit "motive" entstehen stattdessen uebersichtliche Zufallsstellungen mit Gabel oder Spiess.
import fs from "node:fs"; import crypto from "node:crypto"; import { spawn } from "node:child_process";
const { Chess } = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../site/vendor/chess.js", import.meta.url)).toString("base64"));
const engine = spawn("node", [new URL("../site/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url).pathname]);
let buf = "", on; engine.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { on?.(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const ask = (fen, depth, n) => new Promise((ok) => { const L = []; on = (l) => { const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).* pv (.+)/); if (m) L[m[1] - 1] = { move: m[4].split(" ")[0], pv: m[4].trim().split(" "), mate: m[2] === "mate" ? +m[3] : null, v: m[2] === "cp" ? +m[3] : +m[3] > 0 ? 3000 - m[3] : -3000 - m[3] }; if (l.startsWith("bestmove")) ok(L.filter(Boolean)); }; engine.stdin.write(`setoption name MultiPV value ${n}\nposition fen ${fen}\ngo depth ${depth}\n`); });
const ch = (l) => 100 / (1 + Math.exp(-0.004 * Math.max(-1500, Math.min(1500, l.v))));
const W = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const mat = (c, me) => c.board().flat().reduce((s, x) => s + (x ? (x.color === me ? 1 : -1) * W[x.type] : 0), 0);
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
// Spiess: Linienfigur greift eine wertvollere Figur an, dahinter steht auf derselben Linie noch eine
function skewer(c, m) {
  if (!"brq".includes(m.piece) || m.captured) return false; const foe = m.color === "w" ? "b" : "w", [x, y] = [m.to.charCodeAt(0) - 97, +m.to[1] - 1];
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
    if ((!dx && !dy) || (m.piece === "b" && !(dx && dy)) || (m.piece === "r" && dx && dy)) continue;
    const seen = []; for (let a = x + dx, b = y + dy; a >= 0 && a < 8 && b >= 0 && b < 8 && seen.length < 2; a += dx, b += dy) { const p = c.get("abcdefgh"[a] + (b + 1)); if (p) seen.push(p); }
    if (seen.length === 2 && seen.every((p) => p.color === foe && p.type !== "p") && (seen[0].type === "k" || W[seen[0].type] > Math.max(W[m.piece], W[seen[1].type]))) return true;
  }
  return false;
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
function motif() { // Zufallsstellung mit wenigen Figuren, in der ein ruhiger Zug zwei Figuren trifft
  for (;;) {
    const c = new Chess(); c.clear(); const me = pick(["w", "b"]), foe = me === "w" ? "b" : "w", used = new Set();
    const put = (type, color, ranks) => { for (;;) { const sq = pick([..."abcdefgh"]) + pick(ranks); if (!used.has(sq)) { used.add(sq); return c.put({ type, color }, sq); } } };
    const home = (k) => k === "w" ? [1, 1, 2] : [8, 8, 7], any = [1, 2, 3, 4, 5, 6, 7, 8];
    put("k", me, home(me)); put("k", foe, [...home(foe), 5, 4]); put(pick(["n", "n", "b", "r", "q"]), me, [2, 3, 4, 5, 6]);
    for (const t of pick([["r"], ["q"], ["r", "b"], ["r", "n"], ["q", "r"], ["b", "n"]])) put(t, foe, any);
    if (Math.random() < 0.5) put(pick(["r", "b", "n"]), me, any);
    for (let i = 0; i < 3; i++) { put("p", "w", [2, 2, 3, 4]); put("p", "b", [7, 7, 6, 5]); }
    const f = c.fen().split(" "); f[1] = foe; if (new Chess(f.join(" ")).inCheck()) continue; f[1] = me; const fen = f.join(" "), d = new Chess(fen); if (d.inCheck()) continue;
    if (d.moves({ verbose: true }).some((m) => { if (m.captured || m.promotion) return false; const e = new Chess(fen); e.move(m.san); if (e.attackers(m.to, foe).some((s) => e.get(s).type !== "k" || !e.attackers(m.to, me).length)) return false; return skewer(e, m) || e.board().flat().filter((x) => x && x.color === foe && x.type !== "p" && e.attackers(x.square, me).includes(m.to) && (x.type === "k" || W[x.type] > W[m.piece] || !e.attackers(x.square, foe).length)).length > 1; })) return fen;
  }
}
function theme(fen, moves) {
  const c = new Chess(fen), me = c.turn(), foe = me === "w" ? "b" : "w", n = (moves.length + 1) / 2, m = c.move(uci(moves[0])), free = m.captured && !c.attackers(m.to, foe).length;
  const end = new Chess(fen); for (const x of moves) end.move(uci(x)); if (end.isCheckmate()) return "matt" + n;
  const hit = c.board().flat().filter((x) => x && x.color === foe && x.type !== "p" && c.attackers(x.square, me).includes(m.to) && (x.type === "k" || W[x.type] > W[m.piece] || !c.attackers(x.square, foe).length));
  if (n === 1) return free ? "frei" : hit.length >= 2 ? "gabel" : skewer(c, m) ? "spiess" : "kombi";
  const last = uci(moves[2]);
  if (hit.length >= 2 && last.from === m.to && hit.some((x) => x.square === last.to)) return "gabel";
  const r = uci(moves[1]);
  if ("brq".includes(m.piece) && !m.captured && last.from === m.to && hit.some((x) => x.square === r.from)) { const s = (a, b) => [Math.sign(b.charCodeAt(0) - a.charCodeAt(0)), Math.sign(b[1] - a[1])].join(); if (s(m.to, r.from) === s(m.to, last.to)) return "spiess"; }
  return "kombi";
}
async function solve(fen) {
  const c = new Chess(fen), me = c.turn(), start = mat(c, me), moves = []; let keep = 0;
  for (let i = 0; i < 4; i++) {
    const L = await ask(c.fen(), 14, 2); if (!L[0] || L.length < 2) break;
    const mateNow = L[0].mate === 1; const only = L[0].mate > 0 && L[0].mate <= 3 && !(L[1].mate > 0);
    if (!only && (ch(L[0]) < 82 || (!mateNow && ch(L[1]) > 62) || (i === 0 && mateNow))) break;
    c.move(uci(L[0].move)); moves.push(L[0].move); if (c.isGameOver()) { keep = c.isCheckmate() ? moves.length : 0; break; }
    const R = await ask(c.fen(), 12, 1), after = new Chess(c.fen()); for (const x of R[0].pv.slice(0, 3)) after.move(uci(x));
    if (L[0].mate == null && mat(after, me) - start >= 2) keep = moves.length;
    c.move(uci(R[0].move)); moves.push(R[0].move);
    if (keep && L[0].mate == null && i >= 1) break;
  }
  return keep ? moves.slice(0, keep) : null;
}
const end = Date.now() + process.argv[2] * 1000, seen = new Set(), out = process.argv[3]; engine.stdin.write("uci\n");
while (process.argv[4] && Date.now() < end) {
  const fen = motif(), L = await ask(fen, 8, 2); if (L.length < 2 || ch(L[0]) < 80 || ch(L[1]) > 66 || L[0].mate) continue;
  const mv = await solve(fen), t = mv && theme(fen, mv); if (t === "gabel" || t === "spiess") fs.appendFileSync(out, JSON.stringify({ id: "t-" + crypto.createHash("sha1").update(fen).digest("hex").slice(0, 8), fen, moves: mv, theme: t }) + "\n");
}
while (Date.now() < end) {
  const c = new Chess(); let found = 0, last = -9;
  const noise = 90 + Math.random() * 160;
  while (!c.isGameOver() && c.history().length < 120 && Date.now() < end) {
    const L = await ask(c.fen(), 4, 14), ply = c.history().length, prev = c.history({ verbose: true }).at(-1);
    if (ply > 9 && ply - last > 5 && found < 3 && L.length > 5 && ((ch(L[0]) > 80 && ch(L[1]) < 66) || (L[0].mate > 0 && !(L[1].mate > 0))) && !(prev?.captured && L[0].move.slice(2, 4) === prev.to)) {
      const fen = c.fen(), mv = await solve(fen);
      if (mv && !seen.has(fen) && !(mv.length === 1 && theme(fen, mv) === "kombi" && !new Chess(fen).move(uci(mv[0])).captured)) { seen.add(fen); found++; last = ply; fs.appendFileSync(out, JSON.stringify({ id: "t-" + crypto.createHash("sha1").update(fen).digest("hex").slice(0, 8), fen, moves: mv, theme: theme(fen, mv), from: prev && prev.from + prev.to }) + "\n"); }
    }
    let best, top = -1e9; for (const l of L) { const v = Math.max(-1500, Math.min(1500, l.v)) + gauss() * noise; if (v > top) { top = v; best = l.move; } } c.move(uci(best));
  }
}
engine.kill(); process.exit();
