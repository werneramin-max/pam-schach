// Prueft und mischt Stellungen aus make-plans.mjs. Aufruf: node pack-plans.mjs <Hoechstzahl je Idee> <Dateien...>   schreibt site/plans.json
import fs from "node:fs"; import { Chess } from "../site/vendor/chess.js"; import { reasons, IDEAS } from "../site/plan.js";
const max = +process.argv[2], all = process.argv.slice(3).flatMap((f) => JSON.parse(fs.readFileSync(f))), seen = new Set(), n = {}, out = [];
for (const t of all) {
  const c = new Chess(t.fen), why = reasons(t.fen, t.best), key = t.fen.split(" ")[0]; if (!why.length || seen.has(key) || !t.good.includes(t.best)) continue;
  const idea = why[0].k, ideas = new Set(t.good.flatMap((m) => reasons(t.fen, m).map((r) => r.k))); if ((n[idea] ?? 0) >= max) continue;
  const not = {}; for (const m of Object.values(t.not)) for (const r of reasons(t.fen, m)) if (!ideas.has(r.k) && !not[r.k]) not[r.k] = m;
  for (const m of [...t.good, ...Object.values(not)]) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }) && c.undo();
  seen.add(key); n[idea] = (n[idea] ?? 0) + 1; out.push({ ...t, idea, not });
}
out.sort((a, b) => a.id < b.id ? -1 : 1); fs.writeFileSync(new URL("../site/plans.json", import.meta.url), `[\n${out.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`);
console.log(out.length, Object.entries(n).map(([k, v]) => `${IDEAS[k][0]}: ${v}`).join(", "));
