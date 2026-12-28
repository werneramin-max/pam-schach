import { Chess } from "./vendor/chess.js";
import { analyse } from "./engine.js";
import { value } from "./bots.js";
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NOUN = { p: ["der Bauer", "den Bauern", "einen Bauern"], n: ["der Springer", "den Springer", "einen Springer"], b: ["der Läufer", "den Läufer", "einen Läufer"], r: ["der Turm", "den Turm", "einen Turm"], q: ["die Dame", "die Dame", "die Dame"], k: ["der König", "den König", "den König"] };
export const german = (san) => san.replace(/[NBRQ]/g, (x) => ({ N: "S", B: "L", R: "T", Q: "D" }[x]));
const uci = (c, m) => c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
// Gewinnchance 0 bis 100 fuer die Seite am Zug
export const chance = (l) => 100 / (1 + Math.exp(-0.004 * Math.max(-1500, Math.min(1500, value(l)))));

function material(c, color) { let s = 0; for (const row of c.board()) for (const x of row) if (x) s += (x.color === color ? 1 : -1) * WORTH[x.type]; return s; }
// Materialgewinn der ziehenden Seite nach den ersten Zuegen der Hauptvariante
function gain(fen, pv, plies = 5) {
  const c = new Chess(fen), me = c.turn(), before = material(c, me);
  for (const m of pv.slice(0, plies)) uci(c, m);
  return material(c, me) - before;
}
// Was macht dieser Zug gut? Ein Satz, nur aus Fakten der Stellung.
export function whyGood(fen, line) {
  const c = new Chess(fen), m = uci(c, line.move);
  if (c.isCheckmate()) return "Das ist Schachmatt.";
  if (line.mate > 0) return `Das führt in ${line.mate} Zügen zum Matt.`;
  const g = gain(fen, line.pv);
  if (m.captured && g > 0) return `Er schlägt ${NOUN[m.captured][1]} und gewinnt Material.`;
  if (g >= 2) return "Er gewinnt in den nächsten Zügen Material.";
  if (m.isKingsideCastle() || m.isQueensideCastle()) return "Die Rochade bringt den König in Sicherheit und den Turm ins Spiel.";
  if (m.promotion) return "Der Bauer wird umgewandelt.";
  const threat = new Chess(fen), before = threat.attackers(m.from, threat.turn() === "w" ? "b" : "w").length;
  if (before && WORTH[m.piece] >= 3 && !c.attackers(m.to, c.turn()).length) return `Er bringt ${NOUN[m.piece][1]} aus der Gefahr.`;
  if (m.captured) return `Er schlägt ${NOUN[m.captured][1]}.`;
  if (m.san.includes("+")) return "Er gibt Schach und hält den Gegner beschäftigt.";
  if ("nb".includes(m.piece) && /[18]$/.test(m.from) && c.history().length + +fen.split(" ")[5] < 15) return "Er entwickelt eine Figur, die noch nicht im Spiel war.";
  if (m.piece === "p" && /^[de][45]$/.test(m.to)) return "Er greift nach dem Zentrum.";
  return "Er verbessert die Stellung am meisten.";
}
// Was ist am gespielten Zug schlecht?
function whyBad(fenAfter, reply, bestLine) {
  if (bestLine.mate > 0 && !(reply.mate < 0)) return `Du hattest Matt in ${bestLine.mate}.`;
  if (reply.mate > 0) return `Danach kann der Gegner in ${reply.mate} ${reply.mate === 1 ? "Zug" : "Zügen"} mattsetzen.`;
  const c = new Chess(fenAfter), m = uci(c, reply.move), g = gain(fenAfter, reply.pv);
  if (m.captured && g >= 1) return `Danach schlägt der Gegner mit ${german(m.san)} ${NOUN[m.captured][1]} auf ${m.to}.`;
  if (g >= 2) return `Nach ${german(m.san)} verlierst du Material.`;
  return `Der Gegner antwortet stark mit ${german(m.san)}.`;
}
// Bewertet einen Zug. before = Analyse vor dem Zug, after = Analyse der Stellung danach.
export function judge(fen, san, before, after) {
  const c = new Chess(fen), m = c.move(san), best = before.lines[0];
  const reply = after?.lines[0], now = c.isCheckmate() ? 100 : c.isGameOver() || !reply ? 50 : 100 - chance(reply);
  const played = m.from + m.to + (m.promotion ?? ""), loss = played === best.move ? 0 : Math.max(0, chance(best) - now);
  const grade = loss >= 25 ? "Patzer" : loss >= 14 ? "Fehler" : loss >= 7 ? "Ungenau" : null;
  if (!grade) return { loss, grade };
  const b = uci(new Chess(fen), best.move);
  return { loss, grade, san: m.san, best: b.san, squares: [b.from, b.to],
    text: `${reply && !c.isGameOver() ? whyBad(c.fen(), reply, best) : "Damit ist die Partie remis."} Besser war ${german(b.san)}. ${whyGood(fen, best)}` };
}
// Ganze Partie: liefert je Zug eine Bewertung
export async function analyseGame(moves, progress, alive) {
  const c = new Chess(), fens = [c.fen()]; for (const m of moves) { c.move(m); fens.push(c.fen()); }
  const evals = [];
  for (const [i, f] of fens.entries()) {
    evals.push(new Chess(f).isGameOver() ? { lines: [] } : await analyse(f, { depth: 12, movetime: 700, alive }));
    if (!alive()) return null;
    progress((i + 1) / fens.length);
  }
  return moves.map((m, i) => ({ ply: i, ...judge(fens[i], m, evals[i], evals[i + 1]) }));
}
