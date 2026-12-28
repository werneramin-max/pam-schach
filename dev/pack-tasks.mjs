// Fasst die Rohdaten von make-tasks.mjs zusammen: node pack-tasks.mjs a.jsonl b.jsonl ...   (hoechstens 60 je Thema)
import fs from "node:fs"; const seen = new Set(), by = {};
for (const f of process.argv.slice(2)) for (const l of fs.readFileSync(f, "utf8").split("\n").filter(Boolean)) { const t = JSON.parse(l); if (seen.has(t.id)) continue; seen.add(t.id); if (/^matt[4-9]/.test(t.theme)) t.theme = "matt3"; (by[t.theme] ??= []).push(t); }
const all = Object.values(by).flatMap((a) => a.sort((x, y) => x.moves.length - y.moves.length || (x.id < y.id ? -1 : 1)).slice(0, 60));
fs.writeFileSync(new URL("../site/tasks.json", import.meta.url), "[\n" + all.map((t) => JSON.stringify(t)).join(",\n") + "\n]\n"); console.log(all.length, Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length])));
