import { Chess } from "./vendor/chess.js";
// Liest ruhige Stellungen: Was bringt ein Zug, wenn es nichts zu schlagen gibt? Jede Aussage wird auf dem Brett nachgeprueft, nichts ist geraten.
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, NAME = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" }, FILES = "abcdefgh";
const dein = (t) => `${t === "q" ? "Deine" : "Dein"} ${NAME[t]}`, deinen = (t) => t === "q" ? "deine Dame" : `deinen ${t === "p" ? "Bauern" : NAME[t]}`, er = (t) => t === "q" ? "sie" : "er";
const other = (c) => c === "w" ? "b" : "w", all = (c) => c.board().flat().filter(Boolean), file = (s) => FILES.indexOf(s[0]), rank = (s, color) => color === "w" ? +s[1] : 9 - s[1];
const at = (f, r, color) => f < 0 || f > 7 || r < 1 || r > 8 ? null : FILES[f] + (color === "w" ? r : 9 - r); // r aus Sicht von color gezaehlt
const SQUARES = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => f + r)), HOME = { w: { n: ["b1", "g1"], b: ["c1", "f1"] }, b: { n: ["b8", "g8"], b: ["c8", "f8"] } };
const on = (c, s) => { const x = c.get(s); return x && { ...x, square: s }; };
const uci = (m) => ({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
// Name der Idee und die Regel dahinter
export const IDEAS = {
  king: ["König in Sicherheit bringen", "Solange dein König in der Mitte steht, kann jede Linie, die aufgeht, gefährlich werden. Rochiere, bevor du angreifst."],
  develop: ["Figur ins Spiel bringen", "Figuren auf ihrem Startfeld tun nichts. Hol erst alle heraus, dann spielst du mit allen statt nur mit zweien."],
  active: ["Schlecht stehende Figur verbessern", "Findest du keinen Plan, such die Figur, die am wenigsten tut, und gib ihr ein besseres Feld. Das ist fast immer ein guter Zug."],
  file: ["Turm auf eine offene Linie stellen", "Türme brauchen Linien ohne eigene Bauern. Dort schauen sie weit ins gegnerische Lager."],
  outpost: ["Springer auf ein festes Feld setzen", "Ein Springer steht stark auf einem Feld, das dein Bauer deckt und das kein gegnerischer Bauer mehr angreifen kann."],
  weak: ["Schwachen Bauern angreifen", "Ein Bauer, den kein anderer Bauer decken kann, bindet die Figuren des Gegners. Greif ihn mehrfach an."],
  attack: ["Figuren auf den König richten", "Ein Angriff braucht mehrere Figuren. Bring sie erst in Richtung König, bevor du etwas opferst."],
  lever: ["Mit einem Bauern Linien öffnen", "Stell deinen Bauern neben einen gegnerischen, sodass sie sich schlagen können. So gehen Linien für deine Figuren auf."],
  space: ["In der Mitte Raum gewinnen", "Bauern in der Mitte nehmen dem Gegner Felder weg. Deine Figuren haben mehr Platz, seine weniger."],
  chase: ["Figur des Gegners vertreiben", "Greifst du mit einem Bauern eine Figur an, muss sie weg. Du kommst voran, der Gegner verliert einen Zug."],
  passed: ["Freibauern nach vorn schieben", "Kein gegnerischer Bauer kann diesen Bauern noch aufhalten. Je weiter er läuft, desto mehr Figuren muss der Gegner abstellen."],
  block: ["Freibauern des Gegners stoppen", "Stell eine Figur direkt vor den Freibauern. Am besten einen Springer, der dabei weiter mitspielt."],
  luft: ["Dem König ein Fluchtfeld geben", "Hinter den eigenen Bauern kann der König auf der Grundreihe matt gesetzt werden. Ein kleiner Bauernzug verhindert das."],
  stop: ["Dem Gegner ein gutes Feld nehmen", "Frag dich, wohin der Gegner gern möchte. Manchmal ist der beste Zug, ihm genau das zu verbieten."],
  walk: ["König im Endspiel nach vorn", "Sind die großen Figuren weg, ist der König selbst eine starke Figur. Bring ihn in die Mitte."],
  trade: ["Figuren tauschen, wenn du vorn liegst", "Hast du mehr Material, zählt jeder Tausch für dich: Dein Vorsprung wird größer, je weniger auf dem Brett ist."],
};
const pawns = (c, color) => all(c).filter((x) => x.type === "p" && x.color === color).map((x) => x.square);
const light = (c) => all(c).reduce((n, x) => n + (x.type === "p" ? 0 : WORTH[x.type]), 0) <= 20 && !(all(c).filter((x) => x.type === "q").length > 1); // Endspiel
const passed = (c, s, color) => !pawns(c, other(color)).some((p) => Math.abs(file(p) - file(s)) < 2 && rank(p, color) > rank(s, color));
// Schwach: Kein eigener Bauer kann ihn je decken, und er kommt nicht einfach davon
const weak = (c, s, color) => { const near = pawns(c, color).filter((p) => Math.abs(file(p) - file(s)) === 1); if (near.some((p) => rank(p, color) <= rank(s, color))) return false; if (passed(c, s, color)) return false; const front = at(file(s), rank(s, color) + 1, color); return !near.length || c.attackers(front, other(color)).some((a) => c.get(a).type === "p"); };
const openFor = (c, f, color) => !pawns(c, color).some((p) => file(p) === f), openFile = (c, f) => openFor(c, f, "w") && openFor(c, f, "b");
const aims = (c, s) => { const x = c.get(s); return x ? SQUARES.filter((t) => c.attackers(t, x.color).includes(s)) : []; };
const room = (c, s) => { const x = c.get(s); return aims(c, s).filter((t) => c.get(t)?.color !== x.color && !c.attackers(t, other(x.color)).some((a) => c.get(a).type === "p")); }; // brauchbare Felder
const kingOf = (c, color) => all(c).find((x) => x.type === "k" && x.color === color).square;
const zone = (c, color) => { const k = kingOf(c, color); return SQUARES.filter((s) => Math.abs(file(s) - file(k)) < 2 && Math.abs(s[1] - k[1]) < 2); };
const balance = (c, me) => all(c).reduce((n, x) => n + WORTH[x.type] * (x.color === me ? 1 : -1), 0);

// Was macht dieser Zug besser? Liefert [{ k, text }], das Wichtigste zuerst.
export function reasons(fen, move) {
  const c0 = new Chess(fen), c = new Chess(fen), m = c.move(uci(move)), me = m.color, foe = other(me), out = [], add = (k, text) => out.push({ k, text }), end = light(c), r = rank(m.to, me), f = file(m.to), P = m.piece;
  const theirs = pawns(c, foe), safe = !c.attackers(m.to, foe).some((a) => WORTH[c.get(a).type] < WORTH[P] && c.get(a).type !== "k");
  if (m.isKingsideCastle() || m.isQueensideCastle()) return [{ k: "king", text: "Der König kommt in Sicherheit, und der Turm kommt ins Spiel." }];
  if (HOME[me][P]?.includes(m.from) && safe) add("develop", `${dein(P)} stand noch auf dem Startfeld und spielt jetzt mit.`);
  if (P === "n" && r > 3 && r < 7 && safe) { const held = pawns(c, me).find((p) => Math.abs(file(p) - f) === 1 && rank(p, me) === r - 1);
    if (held && !theirs.some((p) => Math.abs(file(p) - f) === 1 && rank(p, me) > r)) add("outpost", `Dein Springer steht auf ${m.to} sehr fest: Der Bauer auf ${held} deckt ihn, und kein gegnerischer Bauer kann ihn vertreiben.`); }
  if (P === "r" && safe) { const was = file(m.from), pair = all(c).find((x) => x.color === me && x.type === "r" && x.square !== m.to && x.square[0] === m.to[0] && c.attackers(x.square, me).includes(m.to));
    const first = [1, 2, 3, 4, 5, 6, 7].map((d) => at(f, r + d, me)).filter(Boolean).map((s) => on(c, s)).find(Boolean), line = `${m.to[0]}-Linie`; // was steht als Erstes vor dem Turm?
    if (was !== f && openFor(c, f, me) && !openFor(c, was, me)) add("file", first?.color === me && first.type !== "r" ? `Auf der ${line} steht kein eigener Bauer mehr im Weg. Sobald ${deinen(first.type).replace("deinen", "dein")} auf ${first.square} zur Seite geht, wirkt dein Turm dort.` : openFile(c, f) ? `Die ${line} ist offen, dort steht kein Bauer mehr im Weg. Dein Turm übernimmt sie.` : first?.type === "p" ? `Auf der ${line} steht kein eigener Bauer im Weg. Dein Turm drückt jetzt auf den Bauern auf ${first.square}.` : `Auf der ${line} steht kein eigener Bauer im Weg. Dort hat dein Turm mehr zu tun als hinter deinen Bauern.`);
    else if (pair && was !== f && openFor(c, f, me)) add("file", `Jetzt stehen beide Türme auf der ${m.to[0]}-Linie und unterstützen sich.`);
    else if (r === 7 && rank(m.from, me) < 7) add("file", "Dein Turm steht jetzt auf der Reihe, auf der die Bauern des Gegners starten. Dort greift er sie von der Seite an und engt den König ein."); }
  if (P === "p") {
    if (passed(c, m.to, me) && r > 3) add("passed", `Der Bauer auf ${m.to} ist ein Freibauer: Kein gegnerischer Bauer kann ihn noch aufhalten. Er ist jetzt ${8 - r === 1 ? "ein Feld" : `${8 - r} Felder`} vom Ziel entfernt.`);
    const hit = [at(f - 1, r + 1, me), at(f + 1, r + 1, me)].filter(Boolean).map((s) => on(c, s)).filter((x) => x?.color === foe), man = hit.find((x) => "nbrq".includes(x.type)), pawn = hit.find((x) => x.type === "p");
    if (man) add("chase", `Dein Bauer greift ${man.type === "q" ? "die Dame" : `den ${NAME[man.type]}`} auf ${man.square} an. ${man.type === "q" ? "Sie" : "Er"} muss weichen, und du gewinnst Zeit.`);
    else if (pawn) add("lever", `Dein Bauer greift den Bauern auf ${pawn.square} an. Wird geschlagen, gehen Linien für deine Figuren auf.`);
    const k = kingOf(c, me), castled = rank(k, me) === 1 && !"de".includes(k[0]), esc = (x) => [-1, 0, 1].some((d) => { const s = at(file(k) + d, 2, me); return s && !x.get(s) && !x.attackers(s, foe).length; });
    if (castled && !end && "abgh".includes(m.to[0]) && r < 5 && Math.abs(file(k) - f) < 2 && !esc(c0) && esc(c)) add("luft", "Dein König bekommt ein Fluchtfeld. So kann ihn ein Turm auf der Grundreihe nicht mehr plötzlich mattsetzen.");
    const mine = [at(f - 1, r + 1, me), at(f + 1, r + 1, me)].filter((s) => s && !c.get(s) && "bcfg".includes(s[0]) && r < 5 && !c0.attackers(s, me).some((a) => c0.get(a).type === "p"));
    for (const s of mine) { const guest = c.attackers(s, foe).map((a) => on(c, a)).find((x) => "nb".includes(x.type) && Math.max(Math.abs(file(x.square) - file(s)), Math.abs(x.square[1] - s[1])) > 1); if (guest) { add("stop", `Der ${NAME[guest.type]} auf ${guest.square} kann jetzt nicht mehr gut nach ${s}. Dort würde dein Bauer ihn schlagen.`); break; } }
    const freed = all(c).filter((x) => x.color === me && x.type === "b").find((x) => room(c, x.square).length - room(c0, x.square).length > 2);
    if (freed) add("active", `Der Bauer macht Platz für ${deinen(freed.type)} auf ${freed.square}. ${er(freed.type) === "sie" ? "Sie" : "Er"} hat jetzt ${room(c, freed.square).length} Felder statt ${room(c0, freed.square).length}.`);
    if (!end && "cde".includes(m.to[0]) && (r === 4 || r === 5) && !pawn && !man && !m.captured) add("space", "Dein Bauer nimmt dem Gegner in der Mitte Felder weg. Deine Figuren haben dadurch mehr Platz.");
  } else if (P !== "k" && safe) {
    const now = aims(c, m.to), old = aims(c0, m.from), soft = theirs.find((p) => now.includes(p) && !old.includes(p) && weak(c, p, foe));
    if (soft) add("weak", `${dein(P)} greift den Bauern auf ${soft} an. Den kann kein anderer Bauer mehr decken, also müssen Figuren auf ihn aufpassen.`);
    const z = zone(c, foe), n = now.filter((s) => z.includes(s)).length, team = all(c).filter((x) => x.color === me && "nbrq".includes(x.type) && aims(c, x.square).some((s) => z.includes(s))).length;
    if (!end && n > 1 && n - old.filter((s) => zone(c0, foe).includes(s)).length > 1 && team > 1) add("attack", `${dein(P)} zielt jetzt auf Felder direkt neben dem König. Zusammen schauen schon ${team} deiner Figuren dorthin.`);
    const a = room(c0, m.from).length, b = room(c, m.to).length; if (b - a > 2 && !out.some((x) => x.k === "develop")) add("active", `${dein(P)} hatte auf ${m.from} ${a && a < 5 ? "nur " : ""}${a === 0 ? "kein gutes Feld" : a === 1 ? "ein gutes Feld" : `${a} gute Felder`}, auf ${m.to} sind es ${b}.`);
    const mate = all(c).find((x) => x.color === foe && x.type === P && now.includes(x.square) && !old.includes(x.square)); if (mate && balance(c, me) > 1) add("trade", `Du bietest einen Tausch an. Du hast mehr Material, also hilft dir jeder Tausch.`);
  }
  if (P !== "p") { const s = at(f, r + 1, me), q = s && on(c, s); if (q?.type === "p" && q.color === foe && passed(c, q.square, foe) && rank(q.square, foe) > 3) add("block", `${dein(P)} steht jetzt direkt vor dem Freibauern auf ${q.square} und hält ihn auf.`); }
  if (P === "k" && end) { const far = (s) => Math.max(Math.abs(file(s) - 3.5), Math.abs(s[1] - 4.5)); if (far(m.to) < far(m.from)) add("walk", "Es sind nur noch wenige Figuren da. Dein König geht in die Mitte und hilft mit."); }
  const order = ["king", "develop", "outpost", "file", "chase", "passed", "block", "weak", "attack", "lever", "active", "walk", "trade", "space", "stop", "luft"];
  return out.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)).filter((x, i, l) => l.findIndex((y) => y.k === x.k) === i);
}
// Was faellt an der Stellung auf? Beobachtungen fuer color, ohne einen Zug zu verraten.
export function observe(fen, me) {
  const c = new Chess(fen), foe = other(me), men = all(c).filter((x) => x.color === me), end = light(c), out = [], add = (k, text, square) => out.push({ k, text, square });
  const k = kingOf(c, me), rights = c.getCastlingRights(me), home = men.filter((x) => HOME[me][x.type]?.includes(x.square)), rooks = men.filter((x) => x.type === "r");
  if (!end && (rights.k || rights.q)) add("king", "Dein König steht noch in der Mitte.", k);
  if (home.length) add("develop", home.length === 1 ? `${dein(home[0].type)} auf ${home[0].square} steht noch auf dem Startfeld.` : `${home.length} Figuren stehen noch auf dem Startfeld: ${home.map((x) => x.square).join(", ")}.`, home[0].square);
  const poor = men.filter((x) => (home.length ? "nb" : "nbr").includes(x.type) && !home.includes(x) && !(x.type === "b" && /^[bg][27]$/.test(x.square))).map((x) => ({ ...x, n: room(c, x.square).length, part: room(c, x.square).length / { n: 6, b: 9, r: 10 }[x.type] })).sort((a, b) => a.part - b.part)[0];
  if (poor && poor.part < 0.4) add("active", `${dein(poor.type)} auf ${poor.square} tut gerade wenig. ${poor.n === 0 ? "Er hat kein gutes Feld." : `Er hat nur ${poor.n === 1 ? "ein gutes Feld" : `${poor.n} gute Felder`}.`}`, poor.square);
  const soft = pawns(c, foe).find((p) => weak(c, p, foe) && openFor(c, file(p), me)); if (soft) add("weak", `Der gegnerische Bauer auf ${soft} ist schwach: Kein anderer Bauer kann ihn decken.`, soft);
  if (rooks.length && !rooks.some((x) => openFor(c, file(x.square), me))) { const f = [...FILES].find((_, i) => openFile(c, i)); if (f) add("file", `Die ${f}-Linie ist offen, aber keiner deiner Türme steht dort.`); }
  const free = pawns(c, me).filter((p) => passed(c, p, me) && rank(p, me) > 3).sort((a, b) => rank(b, me) - rank(a, me))[0], run = pawns(c, foe).filter((p) => passed(c, p, foe) && rank(p, foe) > 3)[0];
  if (free) add("passed", `Du hast einen Freibauern auf ${free}.`, free); if (run) add("block", `Der Gegner hat einen Freibauern auf ${run}.`, run);
  if (end && rank(k, me) < 3) add("walk", "Es sind wenige Figuren auf dem Brett, aber dein König steht noch hinten.", k);
  if (balance(c, me) > 1) add("trade", "Du hast mehr Material als der Gegner.");
  return out;
}
