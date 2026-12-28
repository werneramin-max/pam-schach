// Stockfish (GPL-3.0) in einem eigenen Worker. Anfragen laufen nacheinander.
let worker, queue = Promise.resolve(), onLine = () => {};
const url = new URL("./vendor/stockfish/stockfish-19-lite-single.js", import.meta.url);
const send = (s) => worker.postMessage(s);
function until(test, ms = 30000) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => { worker?.terminate(); worker = null; no(new Error("Der Schachcomputer antwortet nicht. Bitte lade die Seite neu.")); }, ms);
    onLine = (l) => { if (test(l)) { clearTimeout(t); ok(l); } };
  });
}
async function start() {
  worker = new Worker(url);
  worker.onmessage = (e) => onLine(String(e.data));
  const w = until((l) => l.startsWith("uciok")); send("uci"); await w;
  const r = until((l) => l.startsWith("readyok")); send("setoption name Hash value 16"); send("isready"); await r;
}
// Liefert { best, lines: [{ move, cp, mate, pv }] } aus Sicht der Seite am Zug. alive() = false verwirft Wartendes.
export function analyse(fen, { depth = 12, movetime, multipv = 1, elo, alive = () => true } = {}) {
  const job = queue.then(async () => {
    if (!alive()) return null;
    if (!worker) await start();
    send(`setoption name MultiPV value ${multipv}`);
    send(`setoption name UCI_LimitStrength value ${!!elo}`); if (elo) send(`setoption name UCI_Elo value ${elo}`);
    send(`position fen ${fen}`);
    const lines = [];
    const done = until((l) => {
      const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+)\b(?! (?:upper|lower)bound).* pv (.+)/);
      if (m) lines[m[1] - 1] = { move: m[4].split(" ")[0], pv: m[4].trim().split(" "), cp: m[2] === "cp" ? +m[3] : null, mate: m[2] === "mate" ? +m[3] : null };
      return l.startsWith("bestmove");
    });
    send(`go ${movetime ? `movetime ${movetime}` : ""} depth ${depth}`);
    return { best: (await done).split(" ")[1], lines: lines.filter(Boolean) };
  });
  queue = job.catch(() => {});
  return job;
}
