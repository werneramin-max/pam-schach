import { Chess } from "./vendor/chess.js";
import { analyse } from "./engine.js";
import { value } from "./bots.js";
import { fmt } from "./notation.js";
import { reasons } from "./plan.js";
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NOUN = { p: ["Bauer", "Bauern"], n: ["Springer", "Springer"], b: ["Läufer", "Läufer"], r: ["Turm", "Turm"], q: ["Dame", "Dame"], k: ["König", "König"] };
const dein = (t) => `${t === "q" ? "Deine" : "Dein"} ${NOUN[t][0]}`, deinen = (t) => `${t === "q" ? "deine" : "deinen"} ${NOUN[t][1]}`, den = (t) => `${t === "q" ? "die" : "den"} ${NOUN[t][1]}`;
const ihn = (t) => (t === "q" ? "sie" : "ihn"), mit = (t) => `mit ${t === "q" ? "der" : "dem"} ${NOUN[t][1]}`, list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} und ${a.at(-1)}`;
const uci = (c, m) => c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
const other = (c) => (c === "w" ? "b" : "w");
// Gewinnchance 0 bis 100 fuer die Seite am Zug
export const chance = (l) => 100 / (1 + Math.exp(-0.004 * Math.max(-1500, Math.min(1500, value(l)))));
export const standing = (p) => p > 93 ? "Du stehst auf Gewinn" : p > 72 ? "Du stehst deutlich besser" : p > 58 ? "Du stehst etwas besser" : p >= 42 ? "Es ist ausgeglichen" : p >= 28 ? "Du stehst etwas schlechter" : p >= 7 ? "Du stehst deutlich schlechter" : "Du stehst auf Verlust";

function material(c, color) { let s = 0; for (const row of c.board()) for (const x of row) if (x && x.type !== "k") s += (x.color === color ? 1 : -1) * WORTH[x.type]; return s; }
// Materialgewinn der ziehenden Seite, gezaehlt bis der Schlagabtausch vorbei ist
export function gain(fen, pv) {
  const c = new Chess(fen), me = c.turn(), before = material(c, me);
  for (const [i, m] of pv.entries()) { const x = uci(c, m); if (i >= 5 && !x.captured) { c.undo(); break; } if (i > 10) break; }
  return material(c, me) - before;
}
// Welche wertvollen Figuren greift die Figur auf sq an?
function hits(c, sq) {
  const x = c.get(sq), foe = other(x.color);
  return c.board().flat().filter((y) => y && y.color === foe && y.type !== "p" && c.attackers(y.square, x.color).includes(sq) && (WORTH[y.type] > WORTH[x.type] || !c.attackers(y.square, foe).length));
}
const worthText = (g) => g >= 8 ? "etwa so viel wie eine Dame" : g >= 5 ? "etwa so viel wie einen Turm" : g >= 3 ? "etwa so viel wie einen Springer oder Läufer" : g === 2 ? "so viel wie zwei Bauern" : "einen Bauern";
const follow = (fen, pv) => { const c = new Chess(fen), out = []; for (const m of pv.slice(0, 3)) out.push(fmt(uci(c, m).san)); return out.slice(1); };

// Was macht dieser Zug gut? Nur Aussagen, die aus der Stellung folgen.
export function whyGood(fen, line) {
  const c0 = new Chess(fen), me = c0.turn(), foe = other(me), c = new Chess(fen), m = uci(c, line.move);
  if (c.isCheckmate()) return "Das ist Schachmatt.";
  if (line.mate > 0) return `Damit setzt du spätestens in ${line.mate} Zügen matt.`;
  const g = gain(fen, line.pv), two = hits(c, m.to), safe = !c.attackers(m.to, foe).length;
  if (m.captured && g > 0) return !c0.attackers(m.to, foe).length ? `Du schlägst ${den(m.captured)} auf ${m.to}. Niemand deckt ${ihn(m.captured)}, also ist das umsonst.` : `Du schlägst ${den(m.captured)} auf ${m.to}. Auch wenn der Gegner zurückschlägt, gewinnst du dabei ${worthText(g)}.`;
  if (two.length > 1 && g >= 2) return `Das ist eine Gabel: Du greifst gleichzeitig ${list(two.map((x) => den(x.type)))} an. Der Gegner kann nicht alles retten.`;
  if (m.isKingsideCastle() || m.isQueensideCastle()) return "Der König kommt in Sicherheit, und der Turm kommt ins Spiel.";
  if (m.promotion) return "Dein Bauer kommt durch und wird eine neue Figur.";
  const att = c0.attackers(m.from, foe).map((s) => c0.get(s));
  if (m.piece !== "k" && !m.captured && att.length && (att.some((x) => WORTH[x.type] < WORTH[m.piece]) || !c0.attackers(m.from, me).length) && safe) return `${dein(m.piece)} auf ${m.from} war angegriffen. Auf ${m.to} ist ${m.piece === "q" ? "sie" : "er"} sicher.`;
  if (g >= 2) return `Damit gewinnst du in den nächsten Zügen ${worthText(g)}. Danach folgt zum Beispiel: ${follow(fen, line.pv).join(", dann ")}.`;
  for (const x of c0.board().flat()) if (x && x.color === me && x.type !== "k" && x.square !== m.from && c0.attackers(x.square, foe).length && !c0.attackers(x.square, me).length && c.attackers(x.square, me).length) return `${dein(x.type)} auf ${x.square} war angegriffen und ungedeckt. Jetzt ist ${x.type === "q" ? "sie" : "er"} gedeckt.`;
  if (c0.inCheck()) return "Du musst auf das Schach reagieren, und so geht es am besten.";
  if (m.captured) return `Du schlägst ${den(m.captured)}. Der Tausch ist gut für dich.`;
  if (two.length && safe) return `Du greifst ${den(two[0].type)} auf ${two[0].square} an, und der Gegner muss reagieren.`;
  if (m.san.includes("+")) return "Du gibst Schach, und der Gegner muss sofort reagieren.";
  const no = +fen.split(" ")[5];
  if ("nb".includes(m.piece) && m.from[1] === (me === "w" ? "1" : "8") && no < 9) return `${dein(m.piece)} stand noch auf dem Startfeld. Bring erst alle Figuren ins Spiel, dann greifst du an.`;
  if (m.piece === "p" && /^[c-f][45]$/.test(m.to) && no < 9) return "Der Bauer kämpft um die Mitte des Bretts. Wer die Mitte hat, hat mehr Platz für seine Figuren.";
  const why = reasons(fen, line.move); if (why.length) return why.slice(0, 2).map((x) => x.text).join(" ");
  const f = follow(fen, line.pv);
  return `Das ist ein ruhiger Zug. Einen einzelnen klaren Grund sehe ich nicht.${f.length ? ` Der Computer erwartet danach: ${f.join(", dann ")}.` : ""}`;
}
// Was ist am gespielten Zug schlecht? m = Zug, fen = davor, c = Stellung danach
function whyBad(fen, m, c, reply, best) {
  const me = m.color, foe = other(me), c0 = new Chess(fen);
  if (reply.mate > 0) return reply.mate === 1 ? "Der Gegner kann dich jetzt sofort mattsetzen." : `Der Gegner kann dich jetzt in ${reply.mate} Zügen mattsetzen.`;
  const d = new Chess(c.fen()), r = uci(d, reply.move), g = gain(c.fen(), reply.pv), cost = g > 0 ? ` Unterm Strich verlierst du ${worthText(g)}.` : "";
  if (r.captured && g > 0) {
    const guards = c.attackers(r.to, me), moved = r.to === m.to, lost = !moved && c0.attackers(r.to, me).includes(m.from);
    const why = !guards.length ? `steht ${moved ? "dort" : `auf ${r.to}`} ungedeckt` : WORTH[r.piece] < WORTH[r.captured] ? `ist mehr wert als der Angreifer auf ${r.from}` : `ist auf ${r.to} zu schwach gedeckt`;
    return `${dein(r.captured)} ${why}.${lost ? ` Vorher hat ${dein(m.piece).toLowerCase().replace(/ (.)/, (x) => x.toUpperCase())} ${ihn(r.captured)} gedeckt.` : ""} Der Gegner schlägt ${ihn(r.captured)} ${mit(r.piece)}.${Math.abs(g - WORTH[r.captured]) > 1 ? cost : ""}`;
  }
  const two = hits(d, r.to);
  if (two.length > 1 && g >= 2) return `Der Gegner zieht ${NOUN[r.piece][0]} nach ${r.to} und greift gleichzeitig ${list(two.map((x) => deinen(x.type)))} an. Das nennt man Gabel, du kannst nicht beides retten.${cost}`;
  if (best.mate > 0) return `Du konntest in ${best.mate} ${best.mate === 1 ? "Zug" : "Zügen"} mattsetzen und hast es verpasst.`;
  if (g >= 2) return `Der Gegner antwortet mit ${fmt(r.san)} und gewinnt in den nächsten Zügen Material.${cost}`;
  if (gain(fen, best.pv) >= 2) return "Der Zug selbst verliert nichts, aber du hast eine große Chance liegen lassen.";
  return `Der Gegner antwortet am besten mit ${fmt(r.san)}. Du verlierst nichts sofort, aber deine Stellung wird schwieriger.`;
}
// Bewertet einen Zug. before = Analyse vor dem Zug, after = Analyse der Stellung danach.
export function judge(fen, san, before, after) {
  const c = new Chess(fen), m = c.move(san), best = before.lines[0], reply = after?.lines[0], over = c.isGameOver();
  const was = chance(best), now = c.isCheckmate() ? 100 : over || !reply ? 50 : 100 - chance(reply);
  const played = m.from + m.to + (m.promotion ?? ""), loss = played === best.move ? 0 : Math.max(0, was - now);
  const grade = loss >= 25 ? "Patzer" : loss >= 14 ? "Fehler" : loss >= 7 ? "Ungenau" : null;
  if (!grade) return { loss, grade, san: m.san };
  const b = uci(new Chess(fen), best.move);
  return { loss, grade, fen, san: m.san, best: b.san, was, now, arrows: { played: [m.from, m.to], best: [b.from, b.to], reply: reply && !over ? [reply.move.slice(0, 2), reply.move.slice(2, 4)] : null },
    bad: over ? "Damit ist die Partie sofort remis." : whyBad(fen, m, c, reply, best), good: whyGood(fen, best),
    badLine: [played, ...(over ? [] : reply.pv.slice(0, 4))], bestLine: best.pv.slice(0, 5) };
}
// Wird die gezogene Figur absichtlich hergegeben? Dann ist ein bester Zug "brillant".
function daring(fen, san) {
  const c = new Chess(fen), m = c.move(san), got = m.captured ? WORTH[m.captured] : 0; if (m.promotion || "kp".includes(m.piece)) return false;
  return c.moves({ verbose: true }).some((r) => { if (r.to !== m.to || !r.captured) return false; const d = new Chess(c.fen()); d.move(r.san); return WORTH[m.piece] - got - (d.moves({ verbose: true }).some((x) => x.to === m.to) ? WORTH[r.piece] : 0) >= 2; });
}
// Genauigkeit eines Zuges in Prozent aus der verlorenen Gewinnchance, gleiche Formel wie bei Lichess
const exact = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
export const KINDS = ["Brillant", "Bester Zug", "Gut", "Ungenau", "Fehler", "Patzer"];
// Ganze Partie: erst alle Zuege, dann die eigenen Fehler noch einmal gruendlicher
export async function analyseGame(moves, me, progress, alive) {
  const c = new Chess(), fens = [c.fen()]; for (const m of moves) { c.move(m); fens.push(c.fen()); }
  const look = (f, o) => new Chess(f).isGameOver() ? { lines: [] } : analyse(f, { ...o, alive }), evals = [], out = [];
  for (const [i, f] of fens.entries()) { evals.push(await look(f, { depth: 13, movetime: 700 })); if (!alive()) return null; progress((i + 1) / fens.length * 0.7); }
  const mine = moves.map((san, ply) => ({ san, ply })).filter((x) => (x.ply % 2 === 0) === (me === "w"));
  for (const [n, x] of mine.entries()) {
    let j = judge(fens[x.ply], x.san, evals[x.ply], evals[x.ply + 1]);
    if (j.grade) { const deep = { depth: 18, movetime: 1800 }, a = await look(fens[x.ply], deep), b = await look(fens[x.ply + 1], deep); if (!alive()) return null; j = judge(fens[x.ply], x.san, a, b); }
    out.push({ ply: x.ply, ...j }); progress(0.7 + (n + 1) / mine.length * 0.3);
  }
  // Ueberblick fuer beide Seiten. Fuer die eigenen Zuege gilt die gruendliche Pruefung.
  const sides = { w: { n: {}, sum: 0, all: 0 }, b: { n: {}, sum: 0, all: 0 } }, bright = [];
  for (const [ply, san] of moves.entries()) {
    const l = evals[ply].lines[0]; if (!l) continue; const j = out.find((x) => x.ply === ply) ?? judge(fens[ply], san, evals[ply], evals[ply + 1]), s = sides[ply % 2 ? "b" : "w"], m = new Chess(fens[ply]).move(san), was = chance(l);
    const top = l.move === m.from + m.to + (m.promotion ?? "") || m.san.includes("#"), kind = j.grade ?? (ply > 7 && j.loss < 2 && was > 45 && was < 95 && daring(fens[ply], san) ? "Brillant" : top ? "Bester Zug" : "Gut");
    if (kind === "Brillant") bright.push({ ply, san, fen: fens[ply + 1], from: m.from, to: m.to }); s.n[kind] = (s.n[kind] ?? 0) + 1; s.sum += exact(j.loss); s.all++;
  }
  for (const s of Object.values(sides)) s.acc = s.all ? Math.round(s.sum / s.all) : null;
  return { out, sides, bright };
}
