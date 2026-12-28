import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NAMES = { p: "Bauer", n: "Springer", b: "Läufer", r: "Turm", q: "Dame", k: "König" };
const REASONS = { checkmate: "Schachmatt", stalemate: "Patt", material: "zu wenig Material", repetition: "dreimal dieselbe Stellung", fifty: "50-Züge-Regel", resign: "Aufgabe", agreed: "Einigung", timeout: "Zeit abgelaufen", aborted: "abgebrochen" };
const timeText = (g) => g.base_ms ? `${g.base_ms / 60000}+${g.inc_ms / 1000}` : "ohne Zeitlimit";
const deltaHtml = (d) => d == null ? "" : ` <span class="${d < 0 ? "loss" : d ? "win" : "muted"}">${d < 0 ? "−" : d ? "+" : "±"}${Math.abs(d)}</span>`;
const kind = (g) => `${g.rated ? "Gewertet" : "Freundschaftsspiel"}, ${timeText(g)}`;

let sb, session = null, leave = () => {}, toastTimer;
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4500); };
async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new Error(error.code === "P0001" ? error.message : "Keine Verbindung zum Server. Bitte gleich noch einmal versuchen.");
  return data;
}
// Fuehrt eine Aktion aus, sperrt so lange den Knopf und zeigt Fehler an.
async function run(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message); } finally { if (btn) btn.disabled = false; }
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast("Kopiert."); } catch { prompt("Zum Kopieren:", text); } }
const link = (hash) => location.href.split("#")[0] + hash;

function nav() {
  const at = location.hash;
  $("#nav").innerHTML = `<a class="brand" href="#/"><img src="icon-192.png" alt="">Pam Schach</a>
    <nav aria-label="Hauptmenü">${session ? `<a href="#/" ${/^(#\/)?$/.test(at) ? 'aria-current="page"' : ""}>Spielen</a><a href="#/rangliste" ${at === "#/rangliste" ? 'aria-current="page"' : ""}>Rangliste</a>` : ""}</nav>
    <button id="theme">${document.documentElement.dataset.theme === "dark" ? "Hell" : "Dunkel"}</button>${session ? '<button id="out">Abmelden</button>' : ""}`;
  $("#theme").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; localStorage.setItem("pam-theme", t); nav(); };
  if (session) $("#out").onclick = () => sb.auth.signOut();
}

// ---------- Anmelden ----------
function authView(code) {
  const signup = code !== undefined;
  view.innerHTML = `<form class="panel auth"><h1>${signup ? "Konto erstellen" : "Anmelden"}</h1>
    ${signup ? `<label>Einladungscode<input name="code" required autocomplete="off" value="${esc(code)}"></label>
    <label>Spielername<input name="username" required minlength="3" maxlength="20" autocomplete="username"></label>` : ""}
    <label>E-Mail<input name="email" type="email" required autocomplete="email"></label>
    <label>Passwort${signup ? " (mindestens 8 Zeichen)" : ""}<input name="password" type="password" required minlength="${signup ? 8 : 1}" autocomplete="${signup ? "new" : "current"}-password"></label>
    <p class="loss" role="alert" id="err"></p><button class="main">${signup ? "Konto erstellen" : "Anmelden"}</button>
    <p class="small muted" style="margin:1rem 0 0">${signup ? '<a href="#/">Ich habe schon ein Konto</a>' : '<a href="#/start">Ich habe einen Einladungscode</a>'}</p></form>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), btn = $("form button"), err = $("#err");
    err.textContent = ""; btn.disabled = true;
    try {
      let res;
      if (signup) {
        const problem = await rpc("check_signup", { p_code: f.code, p_username: f.username });
        if (problem) throw new Error(problem);
        res = await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { username: f.username, invite: f.code } } });
        if (!res.error && !res.data.session) throw new Error("Fast fertig: Bestätige den Link in deiner E-Mail und melde dich dann an.");
      } else res = await sb.auth.signInWithPassword({ email: f.email, password: f.password });
      if (res.error) throw new Error({ invalid_credentials: "E-Mail oder Passwort stimmt nicht.", user_already_exists: "Für diese E-Mail gibt es schon ein Konto.", weak_password: "Das Passwort ist zu schwach.", email_not_confirmed: "Bitte bestätige zuerst den Link in deiner E-Mail." }[res.error.code] ?? "Das hat nicht geklappt. Bitte noch einmal versuchen.");
      if (signup) location.hash = "#/";
    } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
  };
}

// ---------- Startseite ----------
function homeView() {
  view.innerHTML = `<div class="home"><div>
    <form class="panel" id="new"><h2>Zum Spielen einladen</h2>
      <label>Spielername<input name="to" placeholder="leer lassen für einen Link" autocomplete="off" maxlength="20"></label>
      <label>Bedenkzeit<select name="time"><option value="5,0">5 Minuten</option><option value="10,0" selected>10 Minuten</option><option value="15,10">15 Minuten + 10 Sekunden pro Zug</option><option value="30,0">30 Minuten</option><option value="">Ohne Zeitlimit</option></select></label>
      <label>Deine Farbe<select name="color"><option value="r">Zufall</option><option value="w">Weiß</option><option value="b">Schwarz</option></select></label>
      <label class="check"><input type="checkbox" name="rated"> Gewertet (zählt für die Elo)</label>
      <button class="main">Einladen</button></form>
    <div class="panel"><h2>Neue Leute einladen</h2><p class="small muted">Ein Konto gibt es nur mit Code. Jeder Code gilt einmal.</p><div id="codes"></div><button id="code">Code erstellen</button></div>
    </div><div><h1 id="hello">&nbsp;</h1><div id="lists"><p class="muted">Wird geladen …</p></div></div></div>`;
  let alive = true, known = null, last = "", timer, ch;
  $("#new").onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target), [m, i] = f.get("time").split(",").map(Number);
    run($("#new button"), async () => {
      const id = await rpc("create_challenge", { p_to: f.get("to"), p_rated: f.has("rated"), p_color: f.get("color"), p_minutes: f.get("time") ? m : null, p_inc: i || 0 });
      if (f.get("to").trim()) toast("Einladung verschickt."); else await copy(link(`#/duell/${id}`));
      await load();
    }); };
  $("#code").onclick = (e) => run(e.target, async () => { await rpc("create_invite"); await load(); });
  async function load() {
    const d = await rpc("home");
    if (!alive) return;
    if (!d.me) { await sb.auth.signOut(); return; }
    // Wurde gerade eine eigene Einladung angenommen, direkt zur Partie springen.
    const active = d.games.filter((g) => g.status === "active");
    const fresh = known && active.find((g) => !known.has(g.id));
    known = new Set(d.games.map((g) => g.id));
    if (fresh) { location.hash = `#/partie/${fresh.id}`; return; }
    const key = JSON.stringify(d); if (key === last) return; last = key;
    $("#hello").innerHTML = `${esc(d.me.username)} <span class="muted">${d.me.elo} Elo</span>`;
    $("#codes").innerHTML = d.invites.map((c) => `<div class="row"><code class="grow">${esc(c)}</code><button data-copy="#/start/${esc(c)}">Link kopieren</button></div>`).join("");
    const done = d.games.filter((g) => g.status !== "active");
    const outcome = (g) => g.result === "*" ? ["Abgebrochen", ""] : g.result === "1/2-1/2" ? ["Remis", ""] : (g.result === "1-0") === (g.my_color === "w") ? ["Gewonnen", "win"] : ["Verloren", "loss"];
    $("#lists").innerHTML = `
      ${d.challenges.length ? `<section class="panel"><h2>Offene Einladungen</h2>${d.challenges.map((c) => `<div class="row"><div class="grow">${c.mine ? (c.to_name ? `Du hast ${esc(c.to_name)} eingeladen` : "Einladung per Link") : `<b>${esc(c.from_name)}</b> lädt dich ein`}<div class="small muted">${kind(c)}</div></div>${c.mine ? `${c.to_name ? "" : `<button data-copy="#/duell/${c.id}">Link kopieren</button>`}<button data-close="${c.id}">Zurückziehen</button>` : `<button class="main" data-accept="${c.id}">Annehmen</button><button data-close="${c.id}">Ablehnen</button>`}</div>`).join("")}</section>` : ""}
      <section class="panel"><h2>Laufende Partien</h2>${active.map((g) => `<div class="row"><div class="grow"><b>${esc(g.opponent)}</b><div class="small muted">${(g.ply % 2 === 0) === (g.my_color === "w") ? "Du bist am Zug" : "Gegner am Zug"}. ${kind(g)}</div></div><button class="main" data-open="${g.id}">Weiterspielen</button></div>`).join("") || '<p class="muted">Gerade läuft keine Partie. Lade links jemanden ein.</p>'}</section>
      <section class="panel"><h2>Letzte Partien</h2>${done.map((g) => { const [t, c] = outcome(g); return `<div class="row"><div class="grow"><b class="${c}">${t}</b> gegen ${esc(g.opponent)}${deltaHtml(g.delta)}<div class="small muted">${new Date(g.created_at).toLocaleDateString("de-DE")}, ${kind(g)}</div></div><button data-open="${g.id}">Nachspielen</button></div>`; }).join("") || '<p class="muted">Hier erscheinen deine beendeten Partien.</p>'}</section>`;
  }
  view.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.open) location.hash = `#/partie/${d.open}`;
    if (d.copy) copy(link(d.copy));
    if (d.close) run(b, async () => { await rpc("close_challenge", { p_id: d.close }); await load(); });
    if (d.accept) run(b, async () => { location.hash = `#/partie/${await rpc("accept_challenge", { p_id: d.accept })}`; }); };
  const quiet = () => load().catch((e) => { if (alive && !last) $("#lists").innerHTML = `<p class="loss">${esc(e.message)}</p>`; });
  quiet(); timer = setInterval(quiet, 5000);
  ch = sb.channel("home").on("postgres_changes", { event: "*", schema: "public", table: "challenges" }, quiet).on("postgres_changes", { event: "INSERT", schema: "public", table: "games" }, quiet).subscribe();
  leave = () => { alive = false; clearInterval(timer); view.onclick = null; sb.removeChannel(ch); };
}

async function duelView(id) {
  const c = await rpc("get_challenge", { p_id: id });
  if (c?.game_id) { location.replace(`#/partie/${c.game_id}`); return; }
  if (!c?.open) { view.innerHTML = '<div class="panel auth"><h1>Einladung abgelaufen</h1><p>Diese Einladung ist nicht mehr offen.</p><a href="#/">Zur Startseite</a></div>'; return; }
  if (c.mine) { view.innerHTML = '<div class="panel auth"><h1>Deine Einladung</h1><p>Schick diesen Link deinem Gegner. Die Partie öffnet sich auf der Startseite, sobald er angenommen wird.</p><a href="#/">Zur Startseite</a></div>'; return; }
  const color = { w: "Du spielst Schwarz.", b: "Du spielst Weiß.", r: "Die Farbe wird ausgelost." }[c.color];
  view.innerHTML = `<div class="panel auth"><h1>${esc(c.from)} lädt dich ein</h1><p>${kind(c)}. ${color} ${esc(c.from)} hat ${c.elo} Elo.</p><button class="main">Partie starten</button></div>`;
  $("button", view).onclick = (e) => run(e.target, async () => { location.hash = `#/partie/${await rpc("accept_challenge", { p_id: id })}`; });
}

async function rankView() {
  const [top, h2h] = await Promise.all([rpc("leaderboard"), rpc("head_to_head")]);
  view.innerHTML = `<h1>Rangliste</h1><div class="panel scroll"><table><thead><tr><th>Platz</th><th>Name</th><th>Elo</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${top.map((p, i) => `<tr class="${p.me ? "me" : ""}"><td>${p.rated_games ? i + 1 : "–"}</td><td>${esc(p.username)}</td><td>${p.elo}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td></tr>`).join("")}</tbody></table><p class="small muted" style="margin:.75rem 0 0">Hier zählen nur gewertete Partien. Einen Platz gibt es ab der ersten.</p></div>
    <h2>Deine Bilanz, alle Partien</h2><div class="panel scroll">${h2h.length ? `<table class="h2h"><thead><tr><th>Gegner</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${h2h.map((r) => `<tr><td>${esc(r.opponent)}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td></tr>`).join("")}</tbody></table>` : '<p class="muted" style="margin:0">Noch keine beendete Partie.</p>'}</div>`;
}

// ---------- Partie ----------
async function gameView(id) {
  let g = null, me, chess = new Chess(), positions = [], shown = 0, sel = null, flipped = false, pending = false, alive = true, offset = 0, boardKey = "", busy = false, flagAt = 0;
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2 id="info">&nbsp;</h2><div id="status" aria-live="polite"></div><div class="moves"></div>
    <div class="btns" style="margin-bottom:.75rem"><button data-go="start" aria-label="Zum Anfang">⏮</button><button data-go="-1" aria-label="Ein Zug zurück">◀</button><button data-go="1" aria-label="Ein Zug vor">▶</button><button data-go="end" aria-label="Zur aktuellen Stellung">⏭</button><button id="flip">Drehen</button></div><div class="btns" id="acts"></div></aside></div>`;
  const board = $(".board"), white = () => flipped ? me === "b" : me === "w";
  const turn = () => g.moves.length % 2 ? "b" : "w";
  const canMove = () => g.status === "active" && turn() === me && shown === g.moves.length && !pending;

  function accept(n) {
    const first = !g, was = g?.moves.length, over = g && g.status === "active" && n.status !== "active";
    offset = Date.parse(n.now) - Date.now(); g = n; me = session.user.id === g.white ? "w" : "b";
    if (first || was !== g.moves.length || chess.history().length !== g.moves.length) {
      const live = first || shown >= Math.min(was, g.moves.length) || pending;
      chess = new Chess(); positions = [{ fen: chess.fen() }];
      for (const m of g.moves) { const x = chess.move(m); positions.push({ fen: chess.fen(), from: x.from, to: x.to }); }
      if (live) shown = g.moves.length;
      sel = null; $(".promo")?.remove();
    }
    if (over) toast(resultText());
    draw();
  }
  function resultText() {
    if (g.result === "*") return "Partie abgebrochen";
    const r = REASONS[g.reason] ?? "";
    return g.result === "1/2-1/2" ? `Remis: ${r}` : `${(g.result === "1-0") === (me === "w") ? "Du hast gewonnen" : "Du hast verloren"}: ${r}`;
  }
  function draw() {
    const p = positions[shown], c = new Chess(p.fen), asWhite = white();
    const targets = new Map(sel ? c.moves({ square: sel, verbose: true }).map((m) => [m.to, m]) : []);
    const key = [p.fen, sel, asWhite, canMove(), shown].join("|");
    if (key !== boardKey) {
      boardKey = key;
      const focus = document.activeElement?.dataset?.sq;
      let html = "";
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const file = asWhite ? f : 7 - f, rank = asWhite ? 8 - r : r + 1, sq = "abcdefgh"[file] + rank, x = c.get(sq);
        const cls = ["sq", (file + rank) % 2 ? "d" : ""];
        if (sq === p.from || sq === p.to) cls.push("last");
        if (sq === sel) cls.push("sel");
        if (targets.has(sq)) cls.push("to", ...(targets.get(sq).captured ? ["cap"] : []));
        if (x?.type === "k" && x.color === c.turn() && c.inCheck()) cls.push("check");
        html += `<button class="${cls.join(" ")}" data-sq="${sq}" aria-label="${sq}${x ? `, ${NAMES[x.type]} ${x.color === "w" ? "weiß" : "schwarz"}` : ""}${targets.has(sq) ? ", Zug möglich" : ""}">${x ? piece(x.type, x.color) : ""}${f === 0 ? `<i class="co r">${rank}</i>` : ""}${r === 7 ? `<i class="co f">${"abcdefgh"[file]}</i>` : ""}</button>`;
      }
      const promo = $(".promo"); board.innerHTML = html; if (promo) board.append(promo);
      if (focus) $(`[data-sq=${focus}]`, board)?.focus({ preventScroll: true });
    }
    const who = (col) => { const n = col === "w" ? "white" : "black", delta = g[n + "_delta"]; return `<div class="name">${esc(g[n + "_name"])} <span class="muted">${g[n + "_now"] ?? ""}</span>${deltaHtml(delta)}</div>${g.base_ms ? `<div class="clock" data-c="${col}"></div>` : ""}`; };
    $("#top").innerHTML = who(asWhite ? "b" : "w"); $("#bottom").innerHTML = who(asWhite ? "w" : "b");
    $("#info").textContent = kind(g);
    const offer = g.draw_offer && g.draw_offer !== me;
    $("#status").innerHTML = g.status !== "active" ? `<p class="result">${resultText()}</p>` : `<p>${turn() === me ? "<b>Du bist am Zug.</b>" : "Dein Gegner ist am Zug."}${g.draw_offer === me ? " Remis angeboten." : ""}</p>${offer ? "<p>Dein Gegner bietet Remis an.</p>" : ""}`;
    const acts = g.status !== "active" ? '<button data-act="home">Zur Startseite</button>' : `${offer ? '<button class="main" data-act="accept_draw">Remis annehmen</button><button data-act="decline_draw">Ablehnen</button>' : `<button data-act="offer_draw" ${g.draw_offer === me ? "disabled" : ""}>Remis anbieten</button>`}<button data-act="resign">${g.moves.length < 2 ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    const list = g.moves.map((m, i) => `${i % 2 ? "" : `<span>${i / 2 + 1}.</span>`}<button data-ply="${i + 1}" class="${i + 1 === shown ? "cur" : ""}">${esc(m.replace(/[NBRQ]/g, (x) => ({ N: "S", B: "L", R: "T", Q: "D" }[x])))}</button>`).join("");
    const mv = $(".moves"); if (mv.dataset.k !== list) { mv.innerHTML = list; mv.dataset.k = list; const cur = $(".cur", mv); if (cur) mv.scrollTop = cur.offsetTop - mv.offsetTop - mv.clientHeight / 2; }
    tick();
  }
  function tick() {
    if (!g?.base_ms) return;
    for (const el of view.querySelectorAll(".clock")) {
      const c = el.dataset.c, on = g.status === "active" && turn() === c;
      let ms = c === "w" ? g.white_ms : g.black_ms;
      if (on && g.turn_started_at) ms -= Math.max(0, Date.now() + offset - Date.parse(g.turn_started_at));
      if (on && ms <= 0 && Date.now() > flagAt) { flagAt = Date.now() + 1500; act("check_time"); }
      ms = Math.max(0, ms);
      const s = Math.ceil(ms / 1000);
      el.textContent = ms > 0 && ms < 10000 ? (ms / 1000).toFixed(1).replace(".", ",") : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      el.classList.toggle("on", on); el.classList.toggle("low", ms < 20000);
    }
  }
  async function refresh() {
    if (busy || pending) return; busy = true;
    try { const n = await rpc("get_game", { p_game: id }); if (alive && !pending) { if (n) accept(n); else throw new Error("Diese Partie gibt es nicht."); } }
    catch (e) { if (alive && !g) view.innerHTML = `<div class="panel auth"><h1>Partie nicht verfügbar</h1><p>${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
    finally { busy = false; }
  }
  async function act(a) { try { await rpc("game_action", { p_game: id, p_action: a }); await refresh(); } catch (e) { toast(e.message); } }

  async function play(from, to, promotion) {
    const ply = g.moves.length, fen = positions[shown].fen;
    const move = new Chess(fen); let m;
    try { m = move.move({ from, to, promotion }); } catch { return; }
    pending = true; sel = null; positions.push({ fen: move.fen(), from, to }); shown = ply + 1; draw(); // sofort anzeigen, Server prueft
    try {
      const { data, error } = await sb.functions.invoke("move", { body: { game: id, ply, from, to, promotion } });
      if (error) throw new Error("Der Zug kam nicht an. Bitte noch einmal ziehen.");
      if (data.error) throw new Error(data.error);
    } catch (e) { toast(e.message); }
    chess = new Chess(); positions.length = ply + 1; shown = ply; pending = false; g.moves.length = ply;
    if (alive) { while (busy) await new Promise((r) => setTimeout(r, 30)); await refresh(); if (alive) draw(); }
  }
  function tryMove(from, to) {
    const ms = new Chess(positions[shown].fen).moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!ms.length) return false;
    if (!ms[0].promotion) { play(from, to); return true; }
    sel = null; draw();
    const box = document.createElement("div"); box.className = "promo";
    box.innerHTML = ["q", "r", "b", "n"].map((t) => `<button data-p="${t}" aria-label="${NAMES[t]}">${piece(t, me)}</button>`).join("");
    box.onclick = (e) => { e.stopPropagation(); const t = e.target.closest("button")?.dataset.p; box.remove(); if (t) play(from, to, t); };
    board.append(box); $("button", box).focus(); return true;
  }
  const own = (sq) => new Chess(positions[shown].fen).get(sq)?.color === me;
  function pick(sq) { // Klick oder Tastatur
    if (!canMove() || $(".promo")) return;
    if (sel && sel !== sq && tryMove(sel, sq)) return;
    sel = own(sq) && sel !== sq ? sq : null; draw();
  }
  let drag = null, skipClick = false;
  board.onclick = (e) => { if (skipClick) { skipClick = false; return; } const sq = e.target.closest(".sq")?.dataset.sq; if (sq && g) pick(sq); };
  board.onpointerdown = (e) => { skipClick = false; const el = e.target.closest(".sq"); if (e.button || !el || !g || !canMove() || $(".promo") || !own(el.dataset.sq)) return; drag = { from: el.dataset.sq, x: e.clientX, y: e.clientY }; };
  const move = (e) => {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      sel = drag.from; draw(); const el = $(`[data-sq=${sel}]`, board), s = el.clientWidth; el.classList.add("drag");
      drag.ghost = $("svg", el).cloneNode(true); drag.ghost.classList.add("ghost"); drag.ghost.style.width = drag.ghost.style.height = `${s}px`; drag.s = s; document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${e.clientX - drag.s / 2}px`; drag.ghost.style.top = `${e.clientY - drag.s / 2}px`;
  };
  const up = (e) => {
    if (!drag) return; const d = drag; drag = null; if (!d.ghost) return;
    d.ghost.remove(); skipClick = true; setTimeout(() => { skipClick = false; }, 0); boardKey = "";
    const to = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".sq")?.dataset.sq;
    if (e.type === "pointerup" && to && to !== d.from && canMove() && tryMove(d.from, to)) return;
    sel = null; draw();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  const go = (n) => { if (pending || !g) return; shown = Math.max(0, Math.min(g.moves.length, n)); sel = null; $(".promo")?.remove(); draw(); };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b || !g) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply) go(+d.ply);
    if (d.go) go(d.go === "start" ? 0 : d.go === "end" ? g.moves.length : shown + +d.go);
    if (d.act === "home") location.hash = "#/";
    else if (d.act && (d.act !== "resign" || g.moves.length < 2 || confirm("Partie wirklich aufgeben?"))) run(b, () => act(d.act)); };
  const t1 = setInterval(tick, 100), t2 = setInterval(() => { if (!g || g.status === "active") refresh(); }, 2000);
  const ch = sb.channel(`game-${id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${id}` }, refresh).subscribe();
  leave = () => { alive = false; clearInterval(t1); clearInterval(t2); sb.removeChannel(ch); drag?.ghost?.remove(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); removeEventListener("keydown", keys); };
  await refresh();
}

// ---------- Navigation ----------
async function route() {
  leave(); leave = () => {};
  const [, page = "", arg] = location.hash.split("/");
  nav();
  if (!session) return authView(page === "start" ? decodeURIComponent(arg ?? "") : undefined);
  try {
    if (page === "partie" && arg) await gameView(arg);
    else if (page === "duell" && arg) await duelView(arg);
    else if (page === "rangliste") await rankView();
    else homeView();
  } catch (e) { view.innerHTML = `<div class="panel auth"><p class="loss">${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
}
if (!SUPABASE_URL || !SUPABASE_KEY) {
  nav(); view.innerHTML = '<div class="panel auth"><h1>Noch nicht eingerichtet</h1><p>In <code>config.js</code> fehlen die Supabase-Adresse und der öffentliche Schlüssel.</p></div>';
} else {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((_e, s) => { const changed = s?.user.id !== session?.user.id; session = s; if (changed) setTimeout(route, 0); });
  addEventListener("hashchange", route);
  await route();
}
