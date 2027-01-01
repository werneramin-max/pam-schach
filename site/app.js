import * as config from "./config.js";
const { SUPABASE_URL, SUPABASE_KEY } = config;
import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
import { style } from "./skin.js";
import { homeView } from "./home.js";
import { createBoard, NAMES } from "./board.js";
import { analyse } from "./engine.js";
import { BOTS, LADDER, BOT_PIECE, botMove } from "./bots.js";
import { OPENINGS } from "./openings.js";
import { judge, whyGood } from "./coach.js";
import { words, wordy, german, fmt, fmtText } from "./notation.js";
import { after, takenHtml, leadBar } from "./lead.js";
import { showAnalysis } from "./analysis.js";
import { talkPanel } from "./talk.js";
import { settingsView } from "./settings.js";
import { sayHtml, saying, sayClick } from "./say.js";
import { startPush, pushOff, tell } from "./push.js";
import { teamView } from "./team.js";
import { crown } from "./crown.js";
import { plan, moreButton } from "./plans.js";
import { statsView } from "./stats.js";
import { rpc, offline, startSession, savedSession, keepLoaded } from "./offline.js";
import { tasksView, taskView, endgameView } from "./tasks.js";

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const REASONS = { checkmate: "Schachmatt", stalemate: "Patt", material: "zu wenig Material", repetition: "dreimal dieselbe Stellung", fifty: "50-Züge-Regel", resign: "Aufgabe", agreed: "Einigung", timeout: "Zeit abgelaufen", aborted: "abgebrochen" };
const timeText = (g) => g.base_ms ? `${g.base_ms / 60000}+${g.inc_ms / 1000}` : "ohne Zeitlimit";
const deltaHtml = (d) => d == null ? "" : ` <span class="${d < 0 ? "loss" : d ? "win" : "muted"}">${d < 0 ? "−" : d ? "+" : "±"}${Math.abs(d)}</span>`;
const BOT_KIND = { rated: "Gewertet gegen einen Bot", placement: "Einstufung", practice: "Übungspartie" };
const kind = (g) => `${g.rated ? "Gewertet" : "Freundschaftsspiel"}, ${timeText(g)}`;

let sb, session = null, leave = () => {}, toastTimer, visit = 0;
// Laedt Daten fuer eine Seite. Ist man inzwischen woanders, bricht die alte Seite ab, statt die neue zu ueberschreiben.
const review = (id) => (acc, list) => rpc("review_save", { p_game: id, p_acc: acc, p_tasks: list }); // Genauigkeit und eigene Fehler im Konto ablegen
const STALE = new Error("verlassen");
const forPage = async (data) => { const n = visit, d = await data.catch((e) => { throw n === visit ? e : STALE; }); if (n !== visit) throw STALE; return d; };
const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 4500); };
// Fuehrt eine Aktion aus, sperrt so lange den Knopf und zeigt Fehler an.
async function run(btn, fn) {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message); } finally { if (btn) btn.disabled = false; }
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast("Kopiert."); } catch { prompt("Zum Kopieren:", text); } }
const link = (hash) => location.href.split("#")[0] + hash;

let me = null; // Name und Elo in der Leiste
const setMe = (p) => { me = { id: session?.user.id, name: p.username, elo: p.elo }; const el = $("#me"); if (el) el.innerHTML = meHtml(); };
const meHtml = () => { const own = me?.id === session.user.id; return `<b>${esc(own ? me.name : session.user.user_metadata?.username ?? "")}</b>${own ? `<span>${me.elo} Elo</span>` : ""}`; };
// Farbe der Leiste am Handy oben. Als installierte App auf dem iPhone deckt #strip den Rand, sonst legt iOS dort einen weissen Schleier darueber.
function tint() { const c = getComputedStyle($("#nav")).backgroundColor; $("meta[name=theme-color]").content = c; if (navigator.standalone) { document.documentElement.classList.add("ios"); document.documentElement.style.background = $("#strip").style.background = c; } }
function nav() {
  const at = location.hash, cafe = style() === "cafe", item = (href, name, icon, re) => `<a href="${href}" ${re.test(at) ? 'aria-current="page"' : ""}><i aria-hidden="true">${piece(icon, "w")}</i>${name}</a>`;
  document.body.classList.toggle("in", !!session); tint();
  const pages = [item("#/", "Spielen", "p", cafe ? /^(#\/)?$|^#\/(bot|team|partie|zuschauen|einladen|duell)/ : /^(#\/)?$|^#\/(bot|team|partie|zuschauen|einladen|duell|laeuft|freunde)/), cafe ? item("#/freunde", "Freunde", "n", /^#\/(freunde|laeuft)/) : "",
    item("#/aufgaben", "Aufgaben", "b", /^#\/(aufgaben|coach|training)/), item("#/lernen", "Eröffnungen", "r", /^#\/lernen/), item("#/rangliste", "Rangliste", "k", /^#\/(rangliste|statistik)/)];
  $("#nav").innerHTML = `<a class="brand" href="#/"><img src="logo-192.png" alt="" width="40" height="40">Pam Schach</a><nav aria-label="Hauptmenü">${session ? pages.join("") : ""}</nav>
    <div class="tools">${session ? `<a id="me" href="#/statistik" title="Deine Statistik">${meHtml()}</a>` : ""}<button id="theme">${document.documentElement.dataset.theme === "dark" ? "Hell" : "Dunkel"}</button>${session ? `<button id="set" ${at === "#/einstellungen" ? 'aria-current="page"' : ""}>Einstellungen</button>` : ""}</div>`;
  $("#theme").onclick = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = t; localStorage.setItem("pam-theme", t); nav(); };
  if (session) $("#set").onclick = () => { location.hash = "#/einstellungen"; };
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
    <p class="small muted" style="margin:1rem 0 0">${signup ? '<a href="#/">Ich habe schon ein Konto</a>' : '<a href="#/start">Ich habe einen Einladungscode</a><br><a href="#/passwort">Passwort vergessen?</a>'}</p></form>`;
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

// Schritt 1: Link per E-Mail anfordern. Die Antwort verraet nicht, ob es das Konto gibt.
function forgotView(problem = "") {
  view.innerHTML = `<form class="panel auth"><h1>Passwort vergessen</h1><p>Wir schicken dir einen Link, mit dem du ein neues Passwort festlegst.</p>
    <label>E-Mail<input name="email" type="email" required autocomplete="email"></label>
    <p class="loss" role="alert" id="err">${esc(problem)}</p><button class="main">Link schicken</button><p class="small muted" style="margin:1rem 0 0"><a href="#/">Zurück zur Anmeldung</a></p></form>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault(); const btn = $("form button"), err = $("#err"), email = new FormData(e.target).get("email"); err.textContent = ""; btn.disabled = true;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    btn.disabled = false; if (!err.isConnected) return;
    if (error) { err.textContent = { over_email_send_rate_limit: "Gerade wurden zu viele E-Mails verschickt. Versuch es später noch einmal.", email_address_not_authorized: "Der E-Mail-Versand ist noch nicht eingerichtet. Sag dem Betreiber der App Bescheid." }[error.code] ?? "Das hat nicht geklappt. Bitte später noch einmal versuchen."; return; }
    view.innerHTML = `<div class="panel auth" role="status"><h1>Schau in dein Postfach</h1><p>Wenn es ein Konto mit <b>${esc(email)}</b> gibt, ist der Link unterwegs. Sieh auch im Spam-Ordner nach.</p><a href="#/">Zurück zur Anmeldung</a></div>`;
  };
}
// Schritt 2: Der Link aus der E-Mail hat angemeldet, jetzt fehlt nur das neue Passwort.
function newPasswordView() {
  view.innerHTML = `<form class="panel auth"><h1>Neues Passwort</h1><input type="email" autocomplete="username" value="${esc(session.user.email)}" hidden readonly>
    <label>Neues Passwort (mindestens 8 Zeichen)<input name="a" type="password" required minlength="8" autocomplete="new-password"></label>
    <label>Noch einmal<input name="b" type="password" required minlength="8" autocomplete="new-password"></label>
    <p class="loss" role="alert" id="err"></p><button class="main">Passwort speichern</button></form>`;
  $("form").onsubmit = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), btn = $("form button"), err = $("#err");
    if (f.a !== f.b) { err.textContent = "Die beiden Passwörter sind verschieden."; return; }
    err.textContent = ""; btn.disabled = true; const { error } = await sb.auth.updateUser({ password: f.a }); btn.disabled = false;
    if (error) { err.textContent = { same_password: "Das ist dein altes Passwort. Nimm ein anderes.", weak_password: "Das Passwort ist zu schwach." }[error.code] ?? "Das hat nicht geklappt. Fordere bitte einen neuen Link an."; return; }
    await sb.auth.signOut({ scope: "others" }).catch(() => {}); // andere Geraete muessen sich neu anmelden
    toast("Dein neues Passwort ist gespeichert."); location.hash = "#/";
  };
}

// ---------- Startseite ----------
// Laeuft in home.js. passed meldet Aenderungen an Einladungen, Freunden und Partien.
const showHome = (tab, wish) => { leave = homeView({ view, rpc, run, toast, copy, link, esc, kind, deltaHtml, RANKS, BOT_KIND, gain, loadBot, setMe, signOut: () => sb.auth.signOut(),
  startBot: async (level, color, coach, rated) => { if (!rated) return beginBot(level, color, coach, false); await rpc("start_rated_bot", { p_level: level, p_color: color }); location.hash = "#/bot/gewertet"; },
  passed: (fn) => { const on = (event, table) => [`postgres_changes`, { event, schema: "public", table }, fn], ch = sb.channel("home").on(...on("*", "challenges")).on(...on("*", "friends")).on(...on("INSERT", "games")).subscribe(); return () => sb.removeChannel(ch); } }, tab, wish); };

// ---------- Raenge ----------
const RANKS = [["Bauer", "p", "Spielen, lernen und Freunde hinzufügen"], ["Springer", "n", "Darf auch neue Leute einladen"], ["Dame", "q", "Darf auch Ränge verteilen: Bauer und Springer"], ["König", "k", "Darf alle anderen Ränge verteilen"]];
async function ranksView() {
  async function draw() {
    const all = await forPage(rpc("member_list")), mine = all.find((m) => m.me).rank;
    view.innerHTML = `<h1>Ränge</h1><section class="panel"><h2>Wer darf was?</h2>${RANKS.map(([n, p, t]) => `<div class="row"><div class="face" style="--h:330" aria-hidden="true">${piece(p, "w")}</div><div class="grow"><b>${n}</b><div class="small muted">${t}</div></div></div>`).join("")}</section>
      <section class="panel"><h2>Spieler</h2><p class="small muted">Neue Spieler fangen als Bauer an. Wird jemand zum Bauern, verfallen seine offenen Einladungscodes.</p>${all.map((m) => `<div class="row"><div class="grow"><b>${esc(m.username)}</b>${m.me ? " (du)" : ""}<div class="small muted">${m.elo} Elo, dabei seit ${new Date(m.joined).toLocaleDateString("de-DE")}${m.invited_by ? `, eingeladen von ${esc(m.invited_by)}` : ""}</div></div>${m.rank >= mine ? `<b>${RANKS[m.rank][0]}</b>` : `<select data-name="${esc(m.username)}" aria-label="Rang von ${esc(m.username)}">${RANKS.slice(0, mine).map(([n], i) => `<option value="${i}" ${i === m.rank ? "selected" : ""}>${n}</option>`).join("")}</select>`}</div>`).join("")}</section>`;
  }
  view.onchange = async (e) => { const n = e.target.dataset.name, v = +e.target.value; if (!n) return; e.target.disabled = true;
    try { await rpc("set_rank", { p_name: n, p_rank: v }); toast(`${n} ist jetzt ${RANKS[v][0]}.`); } catch (x) { toast(x.message); }
    if (location.hash === "#/raenge") await draw().catch((x) => { if (x !== STALE) toast(x.message); }); };
  leave = () => { view.onchange = null; };
  await draw();
}

async function duelView(id) {
  const c = await forPage(rpc("get_challenge", { p_id: id }));
  if (c?.game_id) { location.replace(`#/partie/${c.game_id}`); return; }
  if (!c?.open) { view.innerHTML = '<div class="panel auth"><h1>Einladung abgelaufen</h1><p>Diese Einladung ist nicht mehr offen.</p><a href="#/">Zur Startseite</a></div>'; return; }
  if (c.mine) { view.innerHTML = '<div class="panel auth"><h1>Deine Einladung</h1><p>Schick diesen Link deinem Gegner. Die Partie öffnet sich auf der Startseite, sobald er angenommen wird.</p><a href="#/">Zur Startseite</a></div>'; return; }
  const color = { w: "Du spielst Schwarz.", b: "Du spielst Weiß.", r: "Die Farbe wird ausgelost." }[c.color];
  view.innerHTML = `<div class="panel auth"><h1>${esc(c.from)} lädt dich ein</h1><p>${kind(c)}. ${color} ${esc(c.from)} hat ${c.elo} Elo.</p><button class="main">Partie starten</button></div>`;
  $("button", view).onclick = (e) => run(e.target, async () => { location.hash = `#/partie/${await rpc("accept_challenge", { p_id: id })}`; });
}

async function rankView() {
  const [top, h2h] = await forPage(Promise.all([rpc("leaderboard"), rpc("head_to_head")]));
  const known = new Map(top.map((p) => [p.username, p.me])), who = (n) => known.has(n) ? `<a href="#/statistik${known.get(n) ? "" : `/${encodeURIComponent(n)}`}">${esc(n)}</a>` : esc(n);
  view.innerHTML = `<h1>Rangliste</h1><p><a class="btn main" href="#/statistik">Deine Statistik und Abzeichen</a></p><div class="panel scroll"><table><thead><tr><th>Platz</th><th>Name</th><th>Elo</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${top.map((p, i) => `<tr class="${p.me ? "me" : ""}"><td>${p.rated_games ? i + 1 : "–"}</td><td>${who(p.username)}</td><td>${p.elo}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td></tr>`).join("")}</tbody></table><p class="small muted" style="margin:.75rem 0 0">Hier zählen nur gewertete Partien, auch die gegen Bots. Einen Platz gibt es ab der ersten. Tipp auf jemanden, um die Statistik zu sehen.</p></div>
    <h2>Deine Bilanz, alle Partien</h2><div class="panel scroll">${h2h.length ? `<table class="h2h"><thead><tr><th>Gegner</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${h2h.map((r) => `<tr><td>${who(r.opponent)}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td></tr>`).join("")}</tbody></table>` : '<p class="muted" style="margin:0">Noch keine beendete Partie.</p>'}</div>`;
  for (const b of view.querySelectorAll("tbody")) b.onclick = (e) => { const a = e.target.closest("tr")?.querySelector("a"); if (a && !e.target.closest("a")) location.hash = a.getAttribute("href"); }; // die ganze Zeile zaehlt
}

// ---------- Gemeinsames fuer alle Partien ----------
const CONTROLS = `<div class="btns" style="margin-bottom:.75rem"><button data-go="start" aria-label="Zum Anfang">⏮</button><button data-go="-1" aria-label="Ein Zug zurück">◀</button><button data-go="1" aria-label="Ein Zug vor">▶</button><button data-go="end" aria-label="Zur aktuellen Stellung">⏭</button><button id="flip">Drehen</button></div>`;
// In der Zugliste steht statt des Buchstabens die Figur selbst, wenn "Züge in Worten" an ist.
function short(san, i) {
  if (!wordy()) return esc(german(san));
  if (san.startsWith("O-O")) return `Rochade${san.startsWith("O-O-O") ? " lang" : ""}`;
  const end = san.endsWith("#") ? " Matt" : san.endsWith("+") ? " Schach" : "", core = san.replace(/[+#]/, ""), fig = /^[NBRQK]/.test(core) ? core[0].toLowerCase() : "", up = core.split("=")[1];
  return `${fig ? piece(fig, i % 2 ? "b" : "w") : ""}${esc((fig ? core.slice(1) : core).replace(/=.*/, "").replace("x", " × "))}${up ? ` = ${piece(up.toLowerCase(), i % 2 ? "b" : "w")}` : ""}${end ? `<small>${end}</small>` : ""}`;
}
function drawMoves(moves, shown, off = 0, first = 1) { // off = 1: Schwarz zieht zuerst, first = Nummer des ersten Zuges
  const list = moves.map((m, i) => `${(i + off) % 2 ? (i ? "" : `<span>${first}.</span><span>…</span>`) : `<span>${(i + off) / 2 + first}.</span>`}<button data-ply="${i + 1}" class="${i + 1 === shown ? "cur" : ""}" aria-label="${esc(words(m))}" title="${esc(words(m))}">${short(m, i + off)}</button>`).join("");
  const mv = $(".moves"); const k = `${shown}|${off}|${first}|${moves}`; if (mv.dataset.k === k) return;
  mv.innerHTML = list; mv.dataset.k = k; const cur = $(".cur", mv); if (cur) mv.scrollTop = cur.offsetTop - mv.offsetTop - mv.clientHeight / 2;
}
const replay = (moves) => { const c = new Chess(), out = [{ fen: c.fen(), taken: "" }]; for (const m of moves) { const x = c.move(m); out.push(after(out.at(-1), x, c.fen())); } return out; };
const toTraining = (moves, ply) => { location.hash = `#/training/link//${encodeURIComponent(moves.join("_"))}/${ply}`; };
const goTo = (d, shown, len) => d.ply ? +d.ply : d.go === "start" ? 0 : d.go === "end" ? len : shown + +d.go;

// ---------- Bots ----------
const botKey = () => `pam-bot-${session.user.id}`;
const loadBot = () => { try { return JSON.parse(localStorage.getItem(botKey())); } catch { return null; } };
// Wer selbst noch keine zwei Zuege gemacht hat, bricht nur ab: Die Partie zaehlt nicht und wird nirgends gespeichert.
const early = (g, color) => (g.moves.length + (color === "w" ? 1 : 0)) >> 1 < 2;
const storeBot = (g) => g ? localStorage.setItem(botKey(), JSON.stringify(g)) : localStorage.removeItem(botKey());
// Gleiche Rechnung wie finish_bot in der Datenbank, nur zur Anzeige. d = bot_status
const gain = (d, b, s) => Math.max(100 - d.elo, Math.round((d.rated_games < 10 ? 40 : 20) * (s - 1 / (1 + 10 ** ((b.elo - d.elo) / 400)))));
function beginBot(level, color, coach, placement) {
  const open = loadBot(); if (open && !open.over && open.moves.length && !confirm("Die offene Partie wird verworfen. Neue Partie starten?")) return;
  storeBot({ id: crypto.randomUUID(), level, color: color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color, coach, placement, moves: [] }); location.hash = "#/bot";
}
async function botsView() {
  const d = await forPage(rpc("bot_status")), open = loadBot(), done = d.games.filter((g) => g.placement).length;
  view.innerHTML = `<h1>Gegen Bots spielen</h1>
    ${d.live ? `<section class="panel"><div class="row"><div class="grow"><b>Offene gewertete Partie gegen ${BOTS[d.live.level - 1].name}</b><div class="small muted">Beende sie, bevor du eine neue gewertete Partie startest.</div></div><button class="main" data-live>Weiterspielen</button></div></section>` : ""}
    ${open && !open.over ? `<section class="panel"><div class="row"><div class="grow"><b>Offene Partie gegen ${BOTS[open.level - 1].name}</b><div class="small muted">${open.placement ? "Einstufung. " : ""}Eine neue Partie ersetzt sie.</div></div><button class="main" data-resume>Weiterspielen</button></div></section>` : ""}
    ${d.placed ? "" : `<section class="panel"><h2>Einstufung, Partie ${done + 1} von 2</h2><p>Zwei Partien ohne Coach und Zurücknehmen, danach schätze ich deine Start-Elo. Das ist eine grobe Schätzung, sie kann gut 200 Punkte danebenliegen. ${done ? "Die zweite Partie richtet sich nach deiner ersten." : ""}</p><button class="main" data-place ${open?.placement && !open.over ? "disabled" : ""}>Einstufung starten</button></section>`}
    <section class="panel"><h2>Neue Partie</h2><fieldset class="mode"><legend class="small muted">Art der Partie</legend><label class="check"><input type="radio" name="mode" value="" checked> <span><b>Übungspartie</b><br><span class="small muted">Coach und Zurücknehmen erlaubt, ohne Elo</span></span></label><label class="check"><input type="radio" name="mode" value="rated"> <span><b>Gewertet</b><br><span class="small muted">Zählt für deine Elo, ohne Coach und ohne Zurücknehmen</span></span></label></fieldset><div class="two"><label>Deine Farbe<select id="color"><option value="w">Weiß</option><option value="b">Schwarz</option><option value="r">Zufall</option></select></label><label class="check" id="coachbox"><input type="checkbox" id="coach" checked> Coach einschalten</label></div>
      ${LADDER.map(([b, i]) => `<div class="row"><div class="face" style="--h:${i * 47 + 330}" aria-hidden="true">${piece(BOT_PIECE[i], "w")}</div><div class="grow"><b>${b.name}</b> <span class="muted">etwa ${b.elo}</span><div class="small muted">${b.text}</div><div class="small gain" hidden>Sieg${deltaHtml(gain(d, b, 1))}, Remis${deltaHtml(gain(d, b, 0.5))}, Niederlage${deltaHtml(gain(d, b, 0))}</div></div><button data-level="${i + 1}" aria-label="Gegen ${b.name} spielen">Spielen</button></div>`).join("")}</section>
    <section class="panel"><h2>Letzte Bot-Partien</h2>${d.games.map((g, i) => `<div class="row"><div class="grow"><b class="${g.score === 1 ? "win" : g.score ? "" : "loss"}">${g.score === 1 ? "Gewonnen" : g.score ? "Remis" : "Verloren"}</b> gegen ${BOTS[g.level - 1].name}${deltaHtml(g.delta)}<div class="small muted">${new Date(g.created_at).toLocaleDateString("de-DE")}${g.placement ? ", Einstufung" : g.rated ? ", gewertet" : ""}</div></div><button data-old="${i}">Ansehen</button></div>`).join("") || '<p class="muted">Noch keine Partie.</p>'}</section>`;
  view.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const x = b.dataset;
    if ("live" in x) location.hash = "#/bot/gewertet";
    if (x.level && $("[name=mode]:checked").value) run(b, async () => { await rpc("start_rated_bot", { p_level: +x.level, p_color: $("#color").value }); location.hash = "#/bot/gewertet"; });
    else if (x.level) beginBot(+x.level, $("#color").value, $("#coach").checked, false);
    if ("place" in x) beginBot(d.next, done ? "b" : "w", false, true);
    if ("resume" in x) location.hash = "#/bot";
    if (x.old) { const g = d.games[x.old]; botView({ ...g, over: true, saved: true, text: g.score === 1 ? "Du hast gewonnen" : g.score ? "Remis" : "Du hast verloren" }); } };
  view.onchange = (e) => { if (e.target.name !== "mode") return; const on = !!e.target.value;
    $("#coachbox").hidden = on; for (const el of view.querySelectorAll(".gain")) el.hidden = !on; };
  leave = () => { view.onclick = view.onchange = null; };
}

// Coach neben dem Brett. get() = { moves, positions, shown, me, over, info }
const gameTalk = (key, get) => talkPanel($("#ask"), { sb, key, chips: get().over ? ["Was war mein größter Fehler?", "Was soll ich als Nächstes üben?"] : ["Was droht gerade?", "Was ist ein guter Plan?", "War mein letzter Zug gut?"], context: () => {
  const { moves, positions, shown, me, over, info } = get(); let i = shown - 1; if (i >= 0 && (i % 2 === 0) !== (me === "w")) i--;
  return { place: over ? "ende" : "bot", fen: positions[shown].fen, me, moves, shown, info, last: i >= 0 ? { fen: positions[i].fen, san: moves[i] } : null, over: new Chess(positions[shown].fen).isGameOver() }; } });
// g.rated: Die Partie liegt auf dem Server und jeder Zug geht dorthin. Sonst liegt sie nur in diesem Browser.
function botView(g = loadBot()) {
  leave();
  if (!g) { location.hash = "#/bots"; return; }
  const bot = BOTS[g.level - 1], me = g.color, own = !g.saved && !g.rated;
  let queue = Promise.resolve(), epoch = 0, syncing = false;
  let positions = replay(g.moves), shown = g.moves.length, flipped = false, alive = true, hint = null, turnId = 0, before = null, saving = false, waiting = false, over = null, arrows = null, asked = "", hush = () => {};
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2>${g.placement ? "Einstufung" : g.rated ? "Gewertete Partie" : "Übungspartie"}</h2><div id="status" aria-live="polite"></div><div id="talk" aria-live="polite"></div><div class="moves"></div>${CONTROLS}<div class="btns" id="acts"></div><div id="ask"></div><div id="analysis"></div></aside></div>`;
  const board = createBoard($(".board"), mine);
  const lead = leadBar($(".lead"), () => alive);
  const king = crown({ view, rpc, toast, esc, alive: () => alive, redraw: () => draw(), get: () => ({ fen: positions[shown].fen, me, on: !g.over && !g.rated && !g.placement && !over && shown === g.moves.length }) });
  const last = () => positions.at(-1).fen, turn = () => (g.moves.length % 2 ? "b" : "w");
  const talk = (html) => { waiting = false; arrows = null; $("#talk").innerHTML = html ? `<div class="talk">${html}</div>` : ""; };
  const save = () => { if (own) { storeBot(g); share(); } };
  // Uebungs- und Einstufungspartien fuer zuschauende Freunde melden, immer nur den neuesten Stand. Fehler stoeren die Partie nicht.
  let sharing = false, again = false;
  async function share() {
    if (sharing) { again = true; return; } sharing = true;
    do { again = false; await rpc("share_bot", { p_id: g.id, p_level: g.level, p_color: g.color, p_moves: g.moves, p_placement: !!g.placement, p_score: g.over ? g.score : null }).catch(() => {}); } while (again);
    sharing = false;
  }
  function draw() {
    const white = (me === "w") !== flipped, names = { [me]: "Du", [me === "w" ? "b" : "w"]: `${bot.name} <span class="muted">etwa ${bot.elo}</span>` };
    board.set(over ? { ...over, white, me } : { ...positions[shown], white, me, hint, arrows: arrows ?? king.arrows(), movable: !g.over && !syncing && turn() === me && shown === g.moves.length, premove: !g.over && turn() !== me && shown === g.moves.length });
    const row = (c) => `<div class="name">${names[c]}${takenHtml(over ?? positions[shown], c)}</div>`; $("#top").innerHTML = row(white ? "b" : "w"); $("#bottom").innerHTML = row(white ? "w" : "b");
    lead((over ?? positions[shown]).fen, { [me]: "Du", [me === "w" ? "b" : "w"]: bot.name }, g.over || (!g.rated && !g.placement)); // keine Hilfe, solange es um Elo geht
    $("#status").innerHTML = g.over ? `<p class="result">${esc(g.text)}</p>${g.note ? `<p>${esc(g.note)}</p>` : ""}` : `<p>${turn() === me && !syncing ? "<b>Du bist am Zug.</b>" : syncing ? "Verbindung wird geprüft …" : waiting ? "Du entscheidest: zurücknehmen oder weiter?" : `${bot.name} überlegt …`}</p>`;
    king.update();
    const acts = g.over ? `<button class="main" data-act="analyse">Partie analysieren</button>${g.moves.length ? '<button data-act="train">Aufs Trainingsbrett</button>' : ""}${g.placement ? "" : '<button data-act="again">Revanche</button>'}${own && !g.saved ? '<button data-act="save">Ergebnis speichern</button>' : ""}<button data-act="bots">Zu den Bots</button>`
      : `${g.placement || g.rated ? "" : `${g.coach ? '<button class="main" data-act="tip">Tipp</button><button data-act="plan">Plan</button>' : ""}<button data-act="back" ${g.moves.length > (me === "w" ? 0 : 1) ? "" : "disabled"}>Zurücknehmen</button><button data-act="coach">Coach ${g.coach ? "aus" : "an"}</button>`}<button data-act="resign">${early(g, me) ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(g.moves, shown);
    const open = g.over ? "ende" : g.coach && !g.rated && !g.placement ? "partie" : ""; // nie, solange es um Elo geht
    if (open !== asked) { asked = open; hush(); hush = () => {}; if (open) hush = gameTalk(g.id, () => ({ moves: g.moves, positions, shown, me, over: g.over, info: `Gegner: ${bot.name}, etwa ${bot.elo} Elo. ${g.over ? g.text : ""}` })); else $("#ask").innerHTML = ""; }
  }
  function push(m) { // m = {from,to,promotion}; true, wenn die Partie weitergeht
    const c = new Chess(); for (const x of g.moves) c.move(x);
    const x = c.move(m); g.moves.push(x.san); positions.push(after(positions.at(-1), x, c.fen())); shown = g.moves.length; hint = null; save(); if (g.rated) send(m);
    if (!c.isGameOver()) { draw(); return true; }
    const won = c.isCheckmate(), why = won ? "Schachmatt" : c.isStalemate() ? "Patt" : c.isInsufficientMaterial() ? "zu wenig Material" : c.isThreefoldRepetition() ? "dreimal dieselbe Stellung" : "50-Züge-Regel";
    finish(won ? (x.color === me ? 1 : 0) : 0.5, why); return false;
  }
  async function finish(score, why) {
    g.over = true; g.score = score; g.text = `${score === 1 ? "Du hast gewonnen" : score ? "Remis" : "Du hast verloren"}: ${why}`; turnId++; hint = null; talk(""); save(); if (g.rated && !g.note) g.note = "Deine neue Elo wird berechnet …"; draw(); await upload();
  }
  const newElo = (r) => { g.note = `Deine Elo: ${r.elo} (${r.delta < 0 ? "−" : r.delta ? "+" : "±"}${Math.abs(r.delta)})`; if (alive) draw(); };
  // Zuege gehen nacheinander an den Server. Klappt einer nicht, gilt der Stand des Servers.
  function send({ from, to, promotion }) {
    const ply = g.moves.length - 1, mark = epoch;
    queue = queue.then(async () => {
      if (mark !== epoch) return;
      try {
        const { data, error } = await sb.functions.invoke("move", { body: { bot: g.id, ply, from, to, promotion } });
        if (error) throw new Error("Der Zug kam nicht an. Die Partie geht vom letzten gespeicherten Stand weiter.");
        if (data.error) throw new Error(data.error);
        if (data.over) newElo(data);
      } catch (e) { epoch++; if (alive) { toast(e.message); await resync(); } }
    });
  }
  async function resync() {
    syncing = true; turnId++; draw(); let s;
    while (alive && !s) { try { s = await rpc("bot_status"); } catch { await new Promise((r) => setTimeout(r, 2000)); } }
    if (!alive) return; syncing = false;
    if (s.live?.id === g.id) { g.moves = s.live.moves; g.over = false; g.note = ""; positions = replay(g.moves); shown = g.moves.length; hint = null; draw(); think(); return; }
    const x = s.games.find((y) => y.rated && String(y.moves) === String(g.moves)); // Ergebnis war doch angekommen
    if (x && g.over) newElo({ elo: s.elo, delta: x.delta }); else { toast("Diese Partie ist schon beendet."); location.hash = "#/bots"; }
  }
  async function giveUp() {
    if (!early(g, me) && !confirm("Partie wirklich aufgeben? Das zählt als Niederlage und kostet Elo.")) return;
    turnId++; await queue; if (!alive || g.over) return;
    try { const r = await rpc("resign_bot", { p_id: g.id }); if (!alive) return; if (r.aborted) { toast("Abgebrochen. Die Partie zählt nicht."); location.hash = "#/bots"; } else { finish(0, "Aufgabe"); newElo(r); } }
    catch (e) { if (alive) { toast(e.message); await resync(); } }
  }
  async function upload() {
    if (saving || g.rated || g.saved || !g.moves.length) return; saving = true;
    try {
      const r = await rpc("save_bot_game", { p_id: g.id, p_level: g.level, p_color: g.color, p_moves: g.moves, p_score: g.score, p_placement: !!g.placement });
      g.saved = true; if (g.placement) g.note = r.placed ? `Einstufung fertig: Du startest mit etwa ${r.elo} Elo.` : "Eine Partie fehlt noch, dann steht deine Start-Elo.";
      save();
    } catch (e) { toast(e.message); }
    saving = false; if (alive) draw();
  }
  // Coach und Bot nutzen dieselbe Engine nacheinander. turnId verwirft veraltete Antworten.
  async function think() {
    const id = ++turnId, ok = () => alive && id === turnId;
    try {
      if (turn() === me) { before = null; if (g.coach) { const r = await analyse(last(), { depth: 12, movetime: 800, alive: ok }); if (ok()) before = r; } return; }
      const t = Date.now(), m = await botMove(g.level, last(), ok); if (!ok() || !m) return;
      await new Promise((r) => setTimeout(r, Math.max(0, 600 - (Date.now() - t)))); if (g.rated) await queue; // erst antworten, wenn dein Zug gespeichert ist: Neuladen nimmt nichts zurueck
      if (!ok()) return;
      if (push({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })) think();
    } catch (e) { if (ok()) { toast(e.message); $("#status").innerHTML = `<p class="loss">${esc(e.message)}</p>`; } }
  }
  async function mine(from, to, promotion) {
    const fen = last(), old = before; talk("");
    if (!push({ from, to, promotion })) return;
    if (!g.coach) return think();
    const id = ++turnId, ok = () => alive && id === turnId;
    try { // Erst den eigenen Zug pruefen. Bei einem Patzer wartet der Bot, damit man zuruecknehmen kann.
      const b = old ?? await analyse(fen, { depth: 12, movetime: 800, alive: ok }), a = ok() && await analyse(last(), { depth: 12, movetime: 800, alive: ok });
      if (!ok()) return;
      const j = judge(fen, g.moves.at(-1), b, a);
      if (j.loss >= 14) { talk(`<b>Coach: Schau noch einmal hin.</b><p>${esc(j.bad)}</p><div class="btns"><button class="main" data-act="back">Zurücknehmen</button><button data-act="go">Trotzdem weiter</button></div>`); waiting = true; if (j.arrows.reply) arrows = [{ from: j.arrows.reply[0], to: j.arrows.reply[1], c: "r" }]; draw(); return; }
      if (j.grade) talk(`<b>Coach:</b> ${esc(fmt(j.best))} war etwas genauer. ${esc(j.good)}`);
    } catch (e) { if (ok()) toast(e.message); }
    if (ok()) think();
  }
  async function tip() { // Erst die Figur, beim zweiten Klick der Zug
    if (turn() !== me || g.over) return;
    const id = turnId, r = before ?? await analyse(last(), { depth: 12, movetime: 800, alive: () => alive && id === turnId });
    if (!r || id !== turnId) return; before = r; shown = g.moves.length;
    const l = r.lines[0], from = l.move.slice(0, 2), to = l.move.slice(2, 4);
    if (!hint) { hint = [from]; talk(`<b>Coach:</b> Schau dir die markierte Figur auf ${from} an. Noch ein Klick auf „Tipp“ zeigt den Zug.`); }
    else { hint = [from, to]; const c = new Chess(last()); talk(`<b>Coach:</b> ${esc(fmt(c.move({ from, to, promotion: l.move[4] }).san))}. ${esc(whyGood(last(), l))}`); }
    draw();
  }
  let more = null;
  async function idea() { // Plan fuer ruhige Stellungen: erst die Idee, auf Wunsch die Zuege
    if (turn() !== me || g.over) return; const id = turnId, f = last(); shown = g.moves.length; talk('<span class="muted">Ich sehe mir die Stellung an …</span>'); draw();
    const r = await plan(f, () => alive && id === turnId); if (!alive || id !== turnId) return; if (!r) return talk(""); more = r.more; talk(`${r.html}${more ? moreButton : ""}`); draw();
  }
  function back() { do g.moves.pop(); while (g.moves.length && turn() !== me); positions = positions.slice(0, g.moves.length + 1); shown = g.moves.length; hint = null; talk(""); save(); draw(); think(); }
  const go = (n) => { over = null; shown = Math.max(0, Math.min(g.moves.length, n)); draw(); };
  view.onclick = null;
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, g.moves.length));
    if (d.act === "train") toTraining(g.moves, shown);
    if (d.act === "tip") run(b, tip);
    if (d.act === "plan") run(b, idea);
    if (d.act === "more" && more) { talk(more.html); arrows = more.arrows; more = null; draw(); }
    if (d.act === "back") back();
    if (d.act === "go") { talk(""); draw(); think(); }
    if (d.act === "coach") { g.coach = !g.coach; talk(""); hint = null; save(); draw(); think(); }
    if (d.act === "save") run(b, upload);
    if (d.act === "again") { const color = me === "w" ? "b" : "w", go = () => /^#\/bot(\/gewertet)?$/.test(location.hash) ? route() : 0;
      if (g.rated) run(b, async () => { await queue; await rpc("start_rated_bot", { p_level: g.level, p_color: color }); if (!alive) return; if (location.hash === "#/bot/gewertet") go(); else location.hash = "#/bot/gewertet"; });
      else { const at = location.hash; beginBot(g.level, color, !!g.coach, false); if (at === location.hash) go(); } }
    if (d.act === "bots") location.hash === "#/bots" ? route() : (location.hash = "#/bots");
    if (d.act === "analyse") { b.disabled = true; showAnalysis($("#analysis"), g.moves, me, (x) => { over = x; draw(); }, () => alive, { foe: bot.name, save: review(g.id) }); }
    if (d.act === "resign" && g.rated) run(b, giveUp);
    else if (d.act === "resign") { if (early(g, me)) { g.over = true; turnId++; storeBot(null); if (g.moves.length) rpc("save_bot_game", { p_id: g.id, p_level: g.level, p_color: g.color, p_moves: g.moves, p_score: 0, p_placement: !!g.placement }).catch(() => {}); toast("Abgebrochen. Die Partie zählt nicht."); location.hash = "#/bots"; } else if (confirm("Partie wirklich aufgeben?")) finish(0, "Aufgabe"); } };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  leave = () => { alive = false; hush(); board.destroy(); removeEventListener("keydown", keys); };
  draw(); if (own && !g.over && g.moves.length) share(); if (!g.over) think(); else if (own && !g.saved) upload();
}

// ---------- Lernen ----------
const findLine = (id) => { for (const o of OPENINGS) { const line = o.lines.find((l) => l.id === id); if (line) return { o, line }; } };
let lastOpening = ""; // die zuletzt geuebte Eroeffnung bleibt aufgeklappt
async function learnView() {
  const st = await forPage(rpc("learn_status")), all = OPENINGS.flatMap((o) => o.lines), due = all.filter((l) => st[l.id]?.due);
  const label = (s) => !s ? "Neu" : s.box === 0 ? "Noch einmal üben" : s.due ? "Heute wiederholen" : `Sitzt, wieder am ${new Date(s.at).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" })}`;
  view.innerHTML = `<h1>Eröffnungen lernen</h1>
    <section class="panel"><p>Lerne eine Variante erst mit Erklärungen, dann aus dem Kopf. Was sitzt, kommt nach 1, 3, 7, 14 und 30 Tagen wieder dran. ${OPENINGS.length} Eröffnungen, ${all.length} Varianten. Zum Aufklappen antippen.</p>
      ${due.length ? `<button class="main" data-to="#/lernen/${due[0].id}/ueben">${due.length === 1 ? "1 Variante" : `${due.length} Varianten`} wiederholen</button>` : '<p class="muted" style="margin:0">Gerade ist nichts zu wiederholen. Such dir etwas Neues aus.</p>'}</section>
    <section class="panel"><div class="row" style="padding:0;border:0"><div class="grow"><b>Trainingsbrett</b><div class="small muted">Spiel beide Seiten, starte in jeder Eröffnung oder bau dir eine Stellung.</div></div><button data-to="#/training">Öffnen</button></div></section>
    ${[["w", "Du spielst Weiß"], ["b", "Du spielst Schwarz"]].map(([c, title]) => `<h2 class="side">${title}</h2><div class="lines">${OPENINGS.filter((o) => o.color === c).map((o) => { const sit = o.lines.filter((l) => st[l.id]?.box > 0).length, now = o.lines.filter((l) => st[l.id]?.due).length;
      return `<details class="panel opening" data-opening="${o.id}" ${o.id === lastOpening ? "open" : ""}><summary><span class="face" style="--h:${c === "w" ? 330 : 205}" aria-hidden="true">${piece(o.icon, c)}</span><span class="grow"><b>${o.name}</b><span class="small muted">${o.level ? o.level + ", " : ""}${o.start}</span><span class="small ${sit === o.lines.length ? "win" : "muted"}">${sit} von ${o.lines.length} sitzen${now ? `, ${now} heute dran` : ""}</span></span></summary><p>${o.text}</p>
      ${o.lines.map((l) => `<div class="row"><div class="grow"><b>${fmtText(l.name)}</b><div class="small muted">${fmtText(l.text)}</div><div class="small ${st[l.id]?.box > 0 && !st[l.id].due ? "win" : ""}">${label(st[l.id])}</div></div><button data-to="#/lernen/${l.id}" aria-label="${l.name} lernen">Lernen</button><button data-to="#/lernen/${l.id}/ueben" aria-label="${l.name} üben">Üben</button></div>`).join("")}</details>`; }).join("")}</div>`).join("")}`;
  view.onclick = (e) => { const t = e.target.closest("[data-to]")?.dataset.to; if (t) location.hash = t; };
  leave = () => { view.onclick = null; };
}

// Eine Variante durchspielen. drill = aus dem Kopf, sonst mit Erklaerung vor jedem Zug.
function lessonView(id, drill) {
  const found = findLine(id); if (!found) { location.hash = "#/lernen"; return; }
  lastOpening = found.o.id; const { o, line } = found, sans = line.moves.map((m) => m.san), positions = replay(sans), me = o.color;
  let at = 0, shown = 0, wrong = 0, tries = 0, alive = true, flipped = false, note = "", timer, saved = "";
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2>${o.name}: ${fmtText(line.name)}</h2><p class="small muted">${drill ? "Aus dem Kopf" : "Mit Erklärung"}</p><div id="talk" aria-live="polite"></div><div class="moves"></div>${CONTROLS}<div class="btns" id="acts"></div></aside></div>`;
  const mineNow = () => at < sans.length && (at % 2 === 0) === (me === "w"), over = () => at === sans.length;
  const mv = (i) => new Chess(positions[i].fen).move(sans[i]), say = (i) => `<b>${Math.floor(i / 2) + 1}${i % 2 ? "…" : "."} ${esc(fmt(sans[i]))}</b> ${fmtText(line.moves[i].text)}`;
  const board = createBoard($(".board"), (from, to, promotion) => {
    const m = mv(at), x = new Chess(positions[at].fen).move({ from, to, promotion });
    if (x.san !== m.san) {
      wrong++; tries++;
      note = drill ? `<b>Nicht ${esc(fmt(x.san))}.</b> ${tries > 1 ? `Hier kommt ${esc(fmt(m.san))}. ${fmtText(line.moves[at].text)}` : `Versuch es noch einmal. Tipp: Es zieht ${m.piece === "q" ? "die" : "der"} ${NAMES[m.piece]}.`}` : `<b>In dieser Variante kommt ${esc(fmt(m.san))}.</b> ${fmtText(line.moves[at].text)}`;
      draw(); return;
    }
    note = drill ? "" : say(at); step();
  });
  function step() {
    at++; shown = at; tries = 0; draw();
    if (over()) return done();
    if (!mineNow()) timer = setTimeout(() => { note = drill ? "" : `${note ? `${note}<br><br>` : ""}${say(at)}`; step(); }, 750);
  }
  async function done() {
    if (!drill) return;
    try { await rpc("learn_result", { p_line: id, p_ok: wrong === 0 }); saved = wrong ? "" : "Die nächste Wiederholung ist eingeplant."; } catch (e) { saved = "Der Fortschritt konnte nicht gespeichert werden."; }
    if (alive) draw();
  }
  function draw() {
    const white = (me === "w") !== flipped, live = shown === at, m = live && mineNow() ? mv(at) : null;
    board.set({ ...positions[shown], white, me, movable: !!m, hint: m && (!drill || tries > 1) ? [m.from, m.to] : null });
    const names = { [me]: "Du", [me === "w" ? "b" : "w"]: "Gegner" };
    $("#top").innerHTML = `<div class="name">${names[white ? "b" : "w"]}</div>`; $("#bottom").innerHTML = `<div class="name">${names[white ? "w" : "b"]}</div>`;
    const ask = m ? (drill ? "<b>Welcher Zug kommt hier?</b>" : `<b>Spiel jetzt ${esc(fmt(m.san))}.</b> ${fmtText(line.moves[at].text)}`) : "";
    const end = over() ? `<p class="result">${!drill ? "Geschafft!" : wrong ? `${wrong} Fehler. Probier es gleich noch einmal.` : "Fehlerfrei!"}</p>${saved ? `<p>${saved}</p>` : ""}` : "";
    const past = !live && shown > 0 ? say(shown - 1) : "", before = tries || (!drill && note) ? note : "";
    $("#talk").innerHTML = `<div class="talk">${past || [before, tries && !drill ? "" : ask, end].filter(Boolean).join('<div style="height:.6rem"></div>')}</div>`;
    const acts = over() ? `${drill ? `<button class="${wrong ? "main" : ""}" data-act="again">Noch einmal</button>` : '<button class="main" data-act="drill">Jetzt aus dem Kopf</button>'}${drill && !wrong ? '<button class="main" data-act="next">Weiter</button>' : ""}<button data-act="bot">Gegen Bot weiterspielen</button><button data-act="train">Aufs Trainingsbrett</button><button data-act="list">Zur Übersicht</button>` : `${drill ? '<button data-act="learn">Erklärung ansehen</button>' : ""}<button data-act="list">Zur Übersicht</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(sans.slice(0, at), shown);
  }
  const go = (n) => { shown = Math.max(0, Math.min(at, n)); draw(); };
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, at));
    if (d.act === "again") route();
    if (d.act === "drill") location.hash = `#/lernen/${id}/ueben`;
    if (d.act === "train") location.hash = `#/training/${id}/${shown}`;
    if (d.act === "learn") location.hash = `#/lernen/${id}`;
    if (d.act === "list") location.hash = "#/lernen";
    if (d.act === "next") run(b, async () => { const st = await rpc("learn_status"), all = OPENINGS.flatMap((x) => x.lines), n = all.find((l) => st[l.id]?.due); location.hash = n ? `#/lernen/${n.id}/ueben` : "#/lernen"; });
    if (d.act === "bot") {
      const open = loadBot(); if (open && !open.over && open.moves.length && !confirm("Deine offene Bot-Partie wird verworfen. Trotzdem weiterspielen?")) return;
      storeBot({ id: crypto.randomUUID(), level: 3, color: me, coach: true, placement: false, moves: sans }); location.hash = "#/bot";
    } };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  leave = () => { alive = false; clearTimeout(timer); board.destroy(); removeEventListener("keydown", keys); };
  draw(); if (!mineNow()) timer = setTimeout(() => { note = drill ? "" : say(0); step(); }, 750);
}

// ---------- Partie ----------
async function gameView(id) {
  let g = null, me, chess = new Chess(), positions = [], shown = 0, flipped = false, pending = false, alive = true, offset = 0, busy = false, flagAt = 0, over = null, hush = null, known = 0;
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2 id="info">&nbsp;</h2><div id="status" aria-live="polite"></div><div class="moves"></div>
    ${CONTROLS}${sayHtml}<div class="btns" id="acts"></div><div id="ask"></div><div id="analysis"></div></aside></div>`;
  const board = createBoard($(".board"), (f, t, p) => play(f, t, p)), white = () => flipped ? me === "b" : me === "w";
  const lead = leadBar($(".lead"), () => alive);
  const turn = () => g.moves.length % 2 ? "b" : "w";
  const king = crown({ view, rpc, toast, esc, alive: () => alive, redraw: () => draw(), get: () => g && { fen: positions[shown].fen, me, on: g.status === "active" && !g.rated && !pending && shown === g.moves.length } });
  const canMove = () => g.status === "active" && turn() === me && shown === g.moves.length && !pending;

  function accept(n) {
    if (g && !g.rematch?.game_id && n.rematch?.game_id) { location.hash = `#/partie/${n.rematch.game_id}`; return; } // Revanche angenommen
    const first = !g, was = g?.moves.length, ended = g && g.status === "active" && n.status !== "active";
    offset = Date.parse(n.now) - Date.now(); g = n; me = session.user.id === g.white ? "w" : "b";
    if (first || was !== g.moves.length || chess.history().length !== g.moves.length) {
      const live = first || shown >= Math.min(was, g.moves.length) || pending;
      chess = new Chess(); positions = [{ fen: chess.fen(), taken: "" }];
      for (const m of g.moves) { const x = chess.move(m); positions.push(after(positions.at(-1), x, chess.fen())); }
      if (live) shown = g.moves.length;
    }
    if (ended) toast(resultText());
    draw();
  }
  function resultText() {
    if (g.result === "*") return "Partie abgebrochen";
    const r = REASONS[g.reason] ?? "";
    return g.result === "1/2-1/2" ? `Remis: ${r}` : `${(g.result === "1-0") === (me === "w") ? "Du hast gewonnen" : "Du hast verloren"}: ${r}`;
  }
  function draw() {
    const p = positions[shown], asWhite = white();
    board.set(over ? { ...over, white: asWhite, me } : { ...p, white: asWhite, me, arrows: king.arrows(), movable: canMove(), premove: g.status === "active" && !canMove() && shown === positions.length - 1 });
    const who = (col) => { const n = col === "w" ? "white" : "black", delta = g[n + "_delta"]; return `<div class="name">${esc(g[n + "_name"])} <span class="muted">${g[n + "_now"] ?? ""}</span>${deltaHtml(delta)}${saying(g.says, col === me)}${takenHtml(over ?? p, col)}</div>${g.base_ms ? `<div class="clock" data-c="${col}"></div>` : ""}`; };
    $("#top").innerHTML = who(asWhite ? "b" : "w"); $("#bottom").innerHTML = who(asWhite ? "w" : "b");
    lead((over ?? p).fen, { w: me === "w" ? "Du" : g.white_name, b: me === "b" ? "Du" : g.black_name }, g.status !== "active"); // keine Hilfe waehrend der Partie
    $("#info").textContent = kind(g); king.update();
    const offer = g.draw_offer && g.draw_offer !== me;
    $("#status").innerHTML = g.status !== "active" ? `<p class="result">${resultText()}</p>${g.rematch && !g.rematch.mine && !g.rematch.game_id ? `<p><b>${esc(g[me === "w" ? "black_name" : "white_name"])}</b> möchte Revanche.</p>` : ""}` : `<p>${turn() === me ? "<b>Du bist am Zug.</b>" : "Dein Gegner ist am Zug."}${g.draw_offer === me ? " Remis angeboten." : ""}</p>${offer ? "<p>Dein Gegner bietet Remis an.</p>" : ""}`;
    const back = !g.white || !g.black ? "" : g.rematch?.game_id ? "Zur Revanche" : g.rematch?.mine ? "Revanche angefragt …" : g.rematch ? "Revanche annehmen" : "Revanche";
    const acts = g.status !== "active" ? `${back ? `<button data-act="rematch" class="${g.rematch && !g.rematch.mine ? "main" : ""}" ${g.rematch?.mine && !g.rematch.game_id ? "disabled" : ""}>${back}</button>` : ""}${g.moves.length > 1 ? '<button class="main" data-act="analyse">Partie analysieren</button><button data-act="train">Aufs Trainingsbrett</button>' : ""}<button data-act="home">Zur Startseite</button>` : `${offer ? '<button class="main" data-act="accept_draw">Remis annehmen</button><button data-act="decline_draw">Ablehnen</button>' : `<button data-act="offer_draw" ${g.draw_offer === me ? "disabled" : ""}>Remis anbieten</button>`}<button data-act="resign">${early(g, me) ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(g.moves, shown);
    if (!hush && g.status !== "active" && g.moves.length > 1) hush = gameTalk(id, () => ({ moves: g.moves, positions, shown, me, over: true, info: `Gegner: ${g[me === "w" ? "black_name" : "white_name"]}. ${resultText()}` })); // erst nach dem Ende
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
    try { const n = await rpc("get_game", { p_game: id }); if (alive && !pending) { if (n) { if (n.moves.length >= known) accept(n); } else throw new Error("Diese Partie gibt es nicht."); } }
    catch (e) { if (alive && !g) view.innerHTML = `<div class="panel auth"><h1>Partie nicht verfügbar</h1><p>${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
    finally { busy = false; }
  }
  async function act(a) { try { await rpc("game_action", { p_game: id, p_action: a }); if (a !== "check_time" && a !== "decline_draw") tell("game", id); await refresh(); } catch (e) { toast(e.message); } }

  async function play(from, to, promotion) {
    const ply = g.moves.length, fen = positions[shown].fen;
    const move = new Chess(fen); let m;
    try { m = move.move({ from, to, promotion }); } catch { return; }
    pending = true; positions.push(after(positions[ply], m, move.fen())); shown = ply + 1; draw(); // sofort anzeigen, Server prueft
    try {
      const { data, error } = await sb.functions.invoke("move", { body: { game: id, ply, from, to, promotion } });
      if (error) throw new Error("Der Zug kam nicht an. Bitte noch einmal ziehen.");
      if (data.error) throw new Error(data.error);
      known = ply + 1; // aeltere Antworten nicht mehr anzeigen
    } catch (e) { toast(e.message); }
    chess = new Chess(); positions.length = ply + 1; shown = ply; pending = false; g.moves.length = ply;
    if (alive) { while (busy) await new Promise((r) => setTimeout(r, 30)); await refresh(); if (alive) draw(); }
  }
  const go = (n) => { if (pending || !g) return; shown = Math.max(0, Math.min(g.moves.length, n)); over = null; draw(); };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  const again = async () => { const r = await rpc("rematch", { p_game: id }); if (r.game_id) { location.hash = `#/partie/${r.game_id}`; return; } tell("challenge", r.challenge_id); await refresh(); };
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b || !g) return; const d = b.dataset;
    if (sayClick(b, (n) => run(null, async () => { await rpc("say", { p_game: id, p_n: n }); await refresh(); }))) return;
    if (d.act === "rematch") { b.disabled = true; again().catch((x) => { b.disabled = false; toast(x.message); }); return; }
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, g.moves.length));
    if (d.act === "home") location.hash = "#/";
    else if (d.act === "train") toTraining(g.moves, shown);
    else if (d.act === "analyse") { b.disabled = true; showAnalysis($("#analysis"), g.moves, me, (x) => { over = x; draw(); }, () => alive, { foe: g[me === "w" ? "black_name" : "white_name"], save: review(id) }); }
    else if (d.act && (d.act !== "resign" || early(g, me) || confirm("Partie wirklich aufgeben?"))) run(b, () => act(d.act)); };
  const t1 = setInterval(tick, 100), t2 = setInterval(() => { if (!g || g.status === "active" || (!document.hidden && Date.now() + offset - Date.parse(g.finished_at) < 9e5)) refresh(); }, 2000); // danach noch 15 Minuten fuer Revanche und Reaktionen
  const ch = sb.channel(`game-${id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${id}` }, refresh).subscribe();
  leave = () => { alive = false; hush?.(); clearInterval(t1); clearInterval(t2); sb.removeChannel(ch); board.destroy(); removeEventListener("keydown", keys); };
  await refresh();
}

// ---------- Zuschauen ----------
async function watchView(id) {
  let g = null, positions = replay([]), shown = 0, flipped = false, alive = true, busy = false, offset = 0, note = "", timer;
  view.innerHTML = '<p class="muted">Wird geladen …</p>';
  const gone = () => { view.innerHTML = '<div class="panel auth"><h1>Partie nicht verfügbar</h1><p>Die Partie ist vorbei, oder du darfst hier nicht zuschauen.</p><a href="#/">Zur Startseite</a></div>'; };
  const first = await forPage(rpc("watch_game", { p_id: id })); if (!first) return gone();
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2>Du schaust zu</h2><p class="small muted" id="info"></p><div id="status" aria-live="polite"></div><div class="moves"></div>${CONTROLS}<div class="btns"><button data-act="home">Zur Startseite</button></div></aside></div>`;
  const lead = leadBar($(".lead"), () => alive), board = createBoard($(".board"), () => {}), turn = () => (g.moves.length % 2 ? "b" : "w"), duel = () => g.kind === "duel";
  const name = (c) => duel() ? g[c === "w" ? "white_name" : "black_name"] : c === g.friend ? g.name : BOTS[g.level - 1].name;
  const elo = (c) => duel() ? g[c === "w" ? "white_elo" : "black_elo"] : c === g.friend ? g.elo : `etwa ${BOTS[g.level - 1].elo}`;
  function ending() {
    const win = duel() ? { "1-0": "w", "0-1": "b" }[g.result] : g.score === 0.5 ? null : g.score ? g.friend : g.friend === "w" ? "b" : "w", why = duel() ? `: ${REASONS[g.reason] ?? ""}` : "";
    return duel() && g.result === "*" ? "Partie abgebrochen" : win ? `${name(win)} hat gewonnen${why}` : `Remis${why}`;
  }
  function accept(n) {
    const live = !g || shown === g.moves.length, same = g && String(g.moves) === String(n.moves);
    const next = same ? positions : replay(n.moves); g = n; positions = next; if (n.now) offset = Date.parse(n.now) - Date.now();
    shown = live ? g.moves.length : Math.min(shown, g.moves.length); draw();
  }
  function draw() {
    const white = (g.friend === "w") !== flipped, who = (c) => `<div class="name">${esc(name(c))} <span class="muted">${elo(c)}</span>${takenHtml(positions[shown], c)}</div>${g.base_ms ? `<div class="clock" data-c="${c}"></div>` : ""}`;
    board.set({ ...positions[shown], white, me: null, movable: false });
    $("#top").innerHTML = who(white ? "b" : "w"); $("#bottom").innerHTML = who(white ? "w" : "b");
    lead(positions[shown].fen, { w: name("w"), b: name("b") }, true);
    $("#info").textContent = duel() ? kind(g) : BOT_KIND[g.kind];
    const text = note ? `<p>${note}</p>` : g.over ? `<p class="result">${esc(ending())}</p>` : `<p><b>${esc(name(turn()))}</b> ist am Zug.</p>`; if ($("#status").innerHTML !== text) $("#status").innerHTML = text;
    drawMoves(g.moves, shown); tick();
  }
  function tick() {
    for (const el of g.base_ms ? view.querySelectorAll(".clock") : []) {
      const c = el.dataset.c, on = !g.over && turn() === c; let ms = c === "w" ? g.white_ms : g.black_ms;
      if (on && g.turn_started_at) ms -= Math.max(0, Date.now() + offset - Date.parse(g.turn_started_at));
      const s = Math.ceil(Math.max(0, ms) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; el.classList.toggle("on", on); el.classList.toggle("low", ms < 20000);
    }
  }
  async function refresh() {
    if (busy || g.over || note || document.hidden) return; busy = true;
    try { const n = await rpc("watch_game", { p_id: id }); if (alive) { if (n) accept(n); else { note = "Hier geht es nicht weiter. Vielleicht läuft schon eine neue Partie, dann findest du sie auf der Startseite."; draw(); } } } catch { /* naechster Versuch gleich */ }
    busy = false;
  }
  const go = (n) => { shown = Math.max(0, Math.min(g.moves.length, n)); draw(); };
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, g.moves.length));
    if (d.act === "home") location.hash = "#/"; };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys); timer = setInterval(refresh, 1500); const clock = setInterval(tick, 250);
  leave = () => { alive = false; clearInterval(timer); clearInterval(clock); board.destroy(); removeEventListener("keydown", keys); };
  accept(first);
}

// ---------- Navigation ----------
async function route() {
  const n = ++visit; leave(); leave = () => {};
  const [, page = "", arg, mode, ...rest] = location.hash.split("/");
  nav();
  if (!session && page === "passwort") return forgotView(arg === "abgelaufen" ? "Der Link ist abgelaufen oder wurde schon benutzt. Fordere einen neuen an." : "");
  if (!session) return authView(page === "start" ? decodeURIComponent(arg ?? "") : undefined);
  if (offline() && (/^(partie|zuschauen|duell|team|raenge|coach|neues-passwort)$/.test(page) || (page === "statistik" && arg) || (page === "bot" && arg === "gewertet"))) {
    view.innerHTML = '<div class="panel auth" id="nonet"><h1>Dafür brauchst du Internet</h1><p>Sobald wieder Netz da ist, geht es hier von selbst weiter. Bis dahin kannst du üben:</p><div class="btns"><a class="btn main" href="#/aufgaben">Aufgaben und Endspiele</a><a class="btn" href="#/lernen">Eröffnungen</a><a class="btn" href="#/bots">Bots</a><a class="btn" href="#/training">Trainingsbrett</a></div></div>'; return;
  }
  try {
    if (page === "partie" && arg) await gameView(arg);
    else if (page === "zuschauen" && arg) await watchView(arg);
    else if (page === "duell" && arg) await duelView(arg);
    else if ((page === "team" && arg) || page === "statistik") {
      view.innerHTML = '<p class="muted">Wird geladen …</p>'; const ctx = { view, rpc, sb, toast, run, esc, piece, REASONS, CONTROLS, drawMoves, replay, goTo, here: () => n === visit };
      const end = await (page === "team" ? teamView(ctx, arg) : statsView(ctx, arg && decodeURIComponent(arg))); if (n === visit) leave = end; else end();
    }
    else if (page === "raenge") await ranksView();
    else if (page === "neues-passwort") newPasswordView();
    else if (page === "rangliste") await rankView();
    else if (page === "coach") { view.innerHTML = '<div class="panel" id="ask"></div>'; leave = talkPanel($("#ask"), { sb, key: "frei", note: config.COACH_CHAT ? "Er kennt Eröffnungen, Taktik und Endspiele. In Partien gegen Freunde und in gewerteten Partien hilft er nicht. Deine Fragen beantwortet die KI Claude von Anthropic, schreib also nichts Privates hinein." : "In Übungspartien, Aufgaben und nach jeder Partie findest du das Feld auch neben dem Brett, dann ist die Stellung gleich dabei.", chips: ["Wie fange ich eine Partie gut an?", "Wie höre ich auf, Figuren einzustellen?", "Was soll ich als Anfänger üben?"] }); }
    else if (page === "training") {
      view.innerHTML = '<p class="muted">Wird geladen …</p>'; const { trainingView } = await import("./training.js"); if (n !== visit) return;
      const end = await trainingView({ view, rpc, toast, run, copy, link, esc, CONTROLS, drawMoves, goTo, uid: session.user.id, here: () => n === visit }, [arg, mode, ...rest]); if (n === visit) leave = end; else end();
    }
    else if (page === "bots") await botsView();
    else if (page === "bot" && arg === "gewertet") botView((await forPage(rpc("bot_status"))).live);
    else if (page === "bot") botView();
    else if (page === "lernen" && arg) lessonView(arg, mode === "ueben");
    else if (page === "lernen") await learnView();
    else if (page === "einstellungen") leave = settingsView(view, async () => { if (offline()) { toast("Abmelden geht nur mit Internet."); return; } await pushOff().catch(() => {}); await sb.auth.signOut(); }, nav);
    else if (page === "aufgaben") {
      const ctx = { view, rpc, toast, piece, sb, esc, here: () => n === visit };
      view.innerHTML = '<p class="muted">Wird geladen …</p>';
      const end = await (!arg ? tasksView(ctx) : arg.startsWith("e-") ? endgameView(ctx, arg) : taskView(ctx, arg));
      if (n === visit) leave = end; else end();
    }
    else if (page === "einladen") showHome("neu", decodeURIComponent(arg ?? ""));
    else showHome(["laeuft", "freunde"].includes(page) ? page : "neu");
  } catch (e) { if (n === visit) view.innerHTML = `<div class="panel auth"><p class="loss">${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
}
if (!SUPABASE_URL || !SUPABASE_KEY) {
  nav(); view.innerHTML = '<div class="panel auth"><h1>Noch nicht eingerichtet</h1><p>In <code>config.js</code> fehlen die Supabase-Adresse und der öffentliche Schlüssel.</p></div>';
} else {
  const back = new URLSearchParams(location.hash.slice(1)); // Rueckkehr aus der E-Mail
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  session = await startSession(sb, config, () => session ?? savedSession(), (off, sent) => { // Netz weg oder wieder da
    if (!session && !savedSession()) return; toast(off ? "Kein Internet. Üben geht trotzdem, Ergebnisse trage ich später nach." : sent ? `Wieder online. ${sent === 1 ? "1 Ergebnis" : `${sent} Ergebnisse`} nachgetragen.` : "Wieder online.");
    if (!off && $("#nonet")) route(); if (!off) setTimeout(keepLoaded, 3000);
  });
  sb.auth.onAuthStateChange((_e, s) => { if (!s && savedSession()) return; /* nur kein Netz zum Erneuern */ const changed = s?.user.id !== session?.user.id; session = s; if (changed) setTimeout(route, 0); });
  if (back.get("type") === "recovery" && session) history.replaceState(null, "", "#/neues-passwort");
  else if (back.has("error") || back.get("type") === "recovery") history.replaceState(null, "", session ? "#/" : "#/passwort/abgelaufen");
  addEventListener("hashchange", route);
  startPush(sb, rpc, () => session, config); setTimeout(keepLoaded, 6000);
  await route();
}
