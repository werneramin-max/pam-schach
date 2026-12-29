import { Chess } from "./vendor/chess.js";
import { analyseGame, standing, KINDS } from "./coach.js";
import { fmt } from "./notation.js";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (s, el) => el.querySelector(s);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Eigene Fehler werden zu Aufgaben, die schwersten zuerst. Verlorene Stellungen taugen dafuer nicht.
async function lessons(bad, foe) {
  return Promise.all(bad.filter((m) => m.grade !== "Ungenau" && m.was >= 25).sort((a, b) => b.loss - a.loss).slice(0, 12).map(async (m) => {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(m.fen))); return { id: `m-${[...h].slice(0, 6).map((x) => x.toString(16).padStart(2, "0")).join("")}`, fen: m.fen, best: m.bestLine[0], played: m.san, foe }; }));
}
// Zeigt die Fehler von "me" als Karten. show({fen,from,to,arrows}) stellt etwas aufs Brett.
export async function showAnalysis(el, moves, me, show, alive, { we = false, foe = "Gegner", save } = {}) { // save(Genauigkeit, Aufgaben) legt sie im Konto ab
  el.innerHTML = '<h2 style="margin-top:1rem">Der Coach sieht sich die Partie an</h2><progress max="1" value="0"></progress><p class="small muted">Deine Fehler prüft er zweimal, das dauert etwas.</p>';
  let all, sides, bright, kept = 0;
  try { all = await analyseGame(moves, me, (x) => { const p = $("progress", el); if (p) p.value = x; }, alive); }
  catch (e) { el.innerHTML = `<p class="loss">${esc(e.message)}</p>`; return; }
  if (!all) return; ({ out: all, sides, bright } = all);
  const bad = all.filter((m) => m.grade), n = (g) => bad.filter((m) => m.grade === g).length;
  let open = -1, timer, caption = "";
  const worst = bad.reduce((a, m) => (!a || m.loss > a.loss ? m : a), null);
  const no = (m) => `${Math.floor(m.ply / 2) + 1}. Zug`;
  const mine = sides[me], theirs = sides[me === "w" ? "b" : "w"], best = bright.filter((x) => (x.ply % 2 === 0) === (me === "w"));
  const sums = () => `<div class="acc"><div><b>${mine.acc ?? "–"} %</b>${we ? "Ihr" : "Du"}</div><div><b>${theirs.acc ?? "–"} %</b>${esc(foe)}</div></div><p class="small muted">So genau waren die Züge, verglichen mit dem Schachcomputer.</p><table class="kinds"><thead><tr><th>Züge</th><th>${we ? "Ihr" : "Du"}</th><th>${esc(foe)}</th></tr></thead><tbody>${KINDS.map((k) => `<tr><td>${k}</td><td>${mine.n[k] ?? 0}</td><td>${theirs.n[k] ?? 0}</td></tr>`).join("")}</tbody></table>
    ${best.map((x) => `<button class="gem" data-gem="${x.ply}"><b>Brillant!</b> ${no(x)}: ${esc(fmt(x.san))}</button>`).join("")}`;
  function draw() {
    el.innerHTML = `<h2 style="margin-top:1rem">So lief die Partie</h2>${sums()}<h2 style="margin-top:1rem">Das ${we ? "könnt ihr" : "kannst du"} verbessern</h2>
      <p class="small muted">Von ${we ? "euren" : "deinen"} ${all.length} Zügen waren ${all.length - bad.length} gut. Dazu ${n("Patzer")} Patzer (schwerer Fehler), ${n("Fehler")} Fehler und ${n("Ungenau")} Ungenauigkeiten.</p>
      ${bad.length ? "" : "<p>Keine nennenswerten Fehler. Stark gespielt!</p>"}${kept ? `<p class="small">${kept === 1 ? "Eine Stellung wartet" : `${kept} Stellungen warten`} jetzt unter <a href="#/aufgaben/eigene">Aufgaben aus deinen Fehlern</a>.</p>` : ""}
      ${bad.map((m, i) => `<div class="spot ${i === open ? "open" : ""}"><button data-i="${i}" aria-expanded="${i === open}"><b class="${m.grade === "Ungenau" ? "" : "loss"}">${m.grade}${m === worst && bad.length > 1 ? ", der wichtigste" : ""}</b><span>${no(m)}: ${esc(fmt(m.san))}</span></button>
        ${i !== open ? "" : `<div class="why"><p><b>Was ist passiert?</b><br>${esc(m.bad)}</p><p><b>Besser: ${esc(fmt(m.best))}</b><br>${esc(m.good)}</p><p class="small muted">${standing(m.was)}, nach deinem Zug: ${standing(m.now).replace(/^(Du|Es) /, (x) => x.toLowerCase())}.</p>
          <div class="btns"><button data-play="bad">Fehler vorspielen</button><button class="main" data-play="best">Besseren Zug vorspielen</button></div><p class="small" id="cap" aria-live="polite">${esc(caption) || '<span class="muted">Roter Pfeil: dein Zug. Grüner Pfeil: der bessere Zug.</span>'}</p></div>`}</div>`).join("")}`;
  }
  const still = (m) => show({ fen: m.fen, arrows: [{ from: m.arrows.played[0], to: m.arrows.played[1], c: "r" }, { from: m.arrows.best[0], to: m.arrows.best[1], c: "g" }] });
  function play(m, which) {
    clearTimeout(timer); const c = new Chess(m.fen), line = m[`${which}Line`]; let i = 0; show({ fen: m.fen });
    const step = () => {
      if (!alive() || bad[open] !== m || !el.isConnected) return;
      if (i === line.length) { caption = "Das war die Folge. Du kannst sie noch einmal abspielen."; draw(); return; }
      const u = line[i], x = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      caption = `${i + 1}. ${i % 2 ? "Gegner" : "Du"}: ${cap(fmt(x.san))}`; i++;
      show({ fen: c.fen(), from: x.from, to: x.to, arrows: [{ from: x.from, to: x.to, c: which === "bad" ? "r" : "g" }] }); $("#cap", el).textContent = caption;
      timer = setTimeout(step, 1700);
    };
    timer = setTimeout(step, 600);
  }
  el.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); const d = b.dataset; caption = "";
    if (d.i !== undefined) { clearTimeout(timer); open = +d.i === open ? -1 : +d.i; draw(); if (open >= 0) { still(bad[open]); $(".spot.open", el).scrollIntoView({ block: "nearest" }); } else show(null); }
    if (d.gem) { clearTimeout(timer); open = -1; draw(); const x = best.find((y) => y.ply === +d.gem); show({ fen: x.fen, from: x.from, to: x.to, arrows: [{ from: x.from, to: x.to, c: "g" }] }); }
    if (d.play) play(bad[open], d.play);
  };
  draw();
  if (save && mine.acc !== null) try { kept = await save(mine.acc, await lessons(bad, foe)); if (kept && el.isConnected && open < 0) draw(); } catch { /* die Analyse steht trotzdem */ }
}
