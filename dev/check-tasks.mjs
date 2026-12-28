// Rechnet Aufgaben tiefer nach und gibt nur eindeutige aus: node check-tasks.mjs <Teil> <Teile> <Ausgabe> a.jsonl b.jsonl ...
import fs from "node:fs"; import { spawn } from "node:child_process";
const { Chess } = await import("data:text/javascript;base64," + fs.readFileSync(new URL("../site/vendor/chess.js", import.meta.url)).toString("base64"));
const [part, parts, out, ...files] = process.argv.slice(2), e = spawn("node", [new URL("../site/vendor/stockfish/stockfish-19-lite-single.js", import.meta.url).pathname]);
let buf = "", on; e.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { on?.(buf.slice(0, i)); buf = buf.slice(i + 1); } });
const ask = (fen) => new Promise((ok) => { const L = []; on = (l) => { const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).* pv (\S+)/); if (m) L[m[1] - 1] = { move: m[4], mate: m[2] === "mate" ? +m[3] : 0, v: m[2] === "cp" ? +m[3] : m[3] > 0 ? 3000 : -3000 }; if (l.startsWith("bestmove")) ok(L); }; e.stdin.write(`setoption name MultiPV value 2\nposition fen ${fen}\ngo depth 18 movetime 1500\n`); });
const all = files.flatMap((f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean)).filter((_, i) => i % parts === +part); let good = 0; fs.writeFileSync(out, "");
for (const l of all) {
  const t = JSON.parse(l), c = new Chess(t.fen); let ok = true;
  for (const [i, m] of t.moves.entries()) {
    if (i % 2 === 0) { const L = await ask(c.fen()), end = new Chess(c.fen()); end.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      if (!end.isCheckmate() && (L[0]?.move !== m || L[0].v < 250 || (L[1] && (t.theme.startsWith("matt") ? L[1].mate > 0 : L[1].v > 160)))) { ok = false; break; } }
    c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  }
  if (t.theme.startsWith("matt") && !c.isCheckmate()) ok = false;
  if (ok) { good++; fs.appendFileSync(out, l + "\n"); }
}
console.log(good, "von", all.length); process.exit();
