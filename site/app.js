import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
import { createBoard, NAMES } from "./board.js";
import { analyse } from "./engine.js";
import { BOTS, botMove } from "./bots.js";
import { OPENINGS } from "./openings.js";
import { judge, whyGood } from "./coach.js";
import { words, wordy, german, fmt, fmtText } from "./notation.js";
import { after, takenHtml, leadBar } from "./lead.js";
import { showAnalysis } from "./analysis.js";
import { settingsView } from "./settings.js";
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
const STALE = new Error("verlassen");
const forPage = async (data) => { const n = visit, d = await data.catch((e) => { throw n === visit ? e : STALE; }); if (n !== visit) throw STALE; return d; };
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
    <nav aria-label="Hauptmenü">${session ? `<a href="#/" ${/^(#\/)?$/.test(at) ? 'aria-current="page"' : ""}>Spielen</a><a href="#/bots" ${/^#\/bot/.test(at) ? 'aria-current="page"' : ""}>Bots</a><a href="#/lernen" ${/^#\/lernen/.test(at) ? 'aria-current="page"' : ""}>Lernen</a><a href="#/aufgaben" ${/^#\/aufgaben/.test(at) ? 'aria-current="page"' : ""}>Aufgaben</a><a href="#/rangliste" ${at === "#/rangliste" ? 'aria-current="page"' : ""}>Rangliste</a>` : ""}</nav>
    <button id="theme">${document.documentElement.dataset.theme === "dark" ? "Hell" : "Dunkel"}</button>${session ? '<button id="set">Einstellungen</button>' : ""}`;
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
function homeView() {
  view.innerHTML = `<div class="home"><div>
    <div class="panel"><h2>Freunde</h2><div id="friends"></div><form id="add"><label>Spieler hinzufügen<input name="name" required minlength="3" maxlength="20" autocomplete="off" placeholder="Spielername"></label><button>Anfrage schicken</button></form><label class="check" style="margin:1rem 0 0"><input type="checkbox" id="watchable" checked> Freunde dürfen mir beim Spielen zuschauen</label></div>
    <form class="panel" id="new"><h2>Zum Spielen einladen</h2>
      <div id="pick" role="group" aria-label="Gegen wen?"></div>
      <label>Spielername<input name="to" placeholder="leer lassen für einen Link" autocomplete="off" maxlength="20" list="names"></label><datalist id="names"></datalist>
      <label>Bedenkzeit<select name="time"><option value="5,0">5 Minuten</option><option value="10,0" selected>10 Minuten</option><option value="15,10">15 Minuten + 10 Sekunden pro Zug</option><option value="30,0">30 Minuten</option><option value="">Ohne Zeitlimit</option></select></label>
      <label>Deine Farbe<select name="color"><option value="r">Zufall</option><option value="w">Weiß</option><option value="b">Schwarz</option></select></label>
      <label class="check"><input type="checkbox" name="rated"> Gewertet (zählt für die Elo)</label>
      <button class="main">Einladen</button></form>
    <div class="panel" id="newbies" hidden><h2>Neue Leute einladen</h2><p class="small muted">Ein Konto gibt es nur mit Code. Jeder Code gilt einmal.</p><div id="codes"></div><button id="code">Code erstellen</button></div><div class="panel" id="ranks" hidden><h2>Ränge</h2><p class="small muted">Lege fest, wer neue Leute einladen darf.</p><button data-nav="#/raenge">Ränge verteilen</button></div>
    </div><div><h1 id="hello">&nbsp;</h1><div id="lists"><p class="muted">Wird geladen …</p></div></div></div>`;
  let alive = true, known = null, last = "", timer, ch, pals = [], touched = false;
  const to = $("[name=to]");
  $("#watchable").onchange = async (e) => { const on = e.target.checked; e.target.disabled = true; try { await rpc("set_watchable", { p_on: on }); toast(on ? "Freunde können dir jetzt zuschauen." : "Niemand kann dir jetzt zuschauen."); } catch (x) { e.target.checked = !on; toast(x.message); } e.target.disabled = false; };
  // Freunde als Knoepfe ueber dem Namensfeld, der zuletzt gespielte ist vorausgewaehlt
  const drawPick = () => { const v = to.value.trim().toLowerCase();
    $("#pick").innerHTML = pals.length ? `<p class="small muted">Gegen wen?</p><div class="btns">${pals.map((f) => `<button type="button" data-to="${esc(f.username)}" aria-pressed="${f.username.toLowerCase() === v}">${esc(f.username)}</button>`).join("")}<button type="button" data-to="" aria-pressed="${!v}">Per Link</button></div>` : ""; };
  to.oninput = () => { touched = true; drawPick(); };
  const addFriend = async (name) => { toast(await rpc("friend_add", { p_name: name }) === "friend" ? `Du bist jetzt mit ${name} befreundet.` : "Anfrage verschickt."); await load(); };
  $("#add").onsubmit = (e) => { e.preventDefault(); run($("#add button"), async () => { await addFriend(new FormData(e.target).get("name").trim()); e.target.reset(); }); };
  $("#new").onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target), [m, i] = f.get("time").split(",").map(Number);
    run($("#new .main"), async () => {
      const id = await rpc("create_challenge", { p_to: f.get("to"), p_rated: f.has("rated"), p_color: f.get("color"), p_minutes: f.get("time") ? m : null, p_inc: i || 0 });
      if (f.get("to").trim()) toast("Einladung verschickt."); else await copy(link(`#/duell/${id}`));
      await load();
    }); };
  $("#code").onclick = (e) => run(e.target, async () => { await rpc("create_invite"); await load(); });
  async function load() {
    const [d, all, live] = await Promise.all([rpc("home"), rpc("friend_list"), rpc("friends_live")]);
    if (!alive) return;
    if (!d.me) { await sb.auth.signOut(); return; }
    // Wurde gerade eine eigene Einladung angenommen, direkt zur Partie springen.
    const active = d.games.filter((g) => g.status === "active");
    const fresh = known && active.find((g) => !known.has(g.id));
    known = new Set(d.games.map((g) => g.id));
    if (fresh) { location.hash = `#/partie/${fresh.id}`; return; }
    const key = JSON.stringify([d, all, live]); if (key === last) return; last = key;
    if (!$("#watchable").disabled) $("#watchable").checked = live.watchable;
    pals = all.filter((f) => f.state === "friend"); if (!touched && pals.length) { to.value = pals[0].username; touched = true; }
    drawPick(); $("#names").innerHTML = pals.map((f) => `<option value="${esc(f.username)}">`).join("");
    const asks = all.filter((f) => f.state === "asks"), names = new Set([d.me.username, ...all.map((f) => f.username)]);
    const met = [...new Set(d.games.map((g) => g.opponent))].filter((n) => /^[A-Za-z0-9_-]{3,20}$/.test(n ?? "") && !names.has(n)).slice(0, 3);
    $("#friends").innerHTML = (all.filter((f) => f.state !== "asks").map((f) => `<div class="row"><div class="grow"><b>${esc(f.username)}</b><div class="small muted">${f.state === "sent" ? "Anfrage verschickt" : `${f.elo} Elo`}</div></div><button data-unfriend="${esc(f.username)}" data-state="${f.state}" aria-label="${f.state === "sent" ? "Anfrage an" : "Freundschaft mit"} ${esc(f.username)} ${f.state === "sent" ? "zurückziehen" : "beenden"}">${f.state === "sent" ? "Zurückziehen" : "Entfernen"}</button></div>`).join("") || '<p class="small muted">Noch keine Freunde. Mit Freunden spielst du, ohne den Namen einzutippen.</p>')
      + met.map((n) => `<div class="row"><div class="grow"><b>${esc(n)}</b><div class="small muted">Gegen dich gespielt</div></div><button data-friend="${esc(n)}" aria-label="${esc(n)} als Freund hinzufügen">Hinzufügen</button></div>`).join("");
    $("#hello").innerHTML = `${esc(d.me.username)} <span class="muted">${d.me.elo} Elo</span><span class="rank" title="${RANKS[d.me.rank][2]}">${piece(RANKS[d.me.rank][1], "w")}${RANKS[d.me.rank][0]}</span>`;
    $("#newbies").hidden = d.me.rank < 1; $("#ranks").hidden = d.me.rank < 2;
    $("#codes").innerHTML = d.invites.map((c) => `<div class="row"><code class="grow">${esc(c)}</code><button data-copy="#/start/${esc(c)}">Link kopieren</button></div>`).join("");
    const done = d.games.filter((g) => g.status !== "active");
    const outcome = (g) => g.result === "*" ? ["Abgebrochen", ""] : g.result === "1/2-1/2" ? ["Remis", ""] : (g.result === "1-0") === (g.my_color === "w") ? ["Gewonnen", "win"] : ["Verloren", "loss"];
    $("#lists").innerHTML = `
      ${asks.length ? `<section class="panel"><h2>Freundschaftsanfragen</h2>${asks.map((f) => `<div class="row"><div class="grow"><b>${esc(f.username)}</b> möchte mit dir befreundet sein<div class="small muted">${f.elo} Elo</div></div><button class="main" data-friend="${esc(f.username)}">Annehmen</button><button data-unfriend="${esc(f.username)}" data-state="asks">Ablehnen</button></div>`).join("")}</section>` : ""}
      ${d.challenges.length ? `<section class="panel"><h2>Offene Einladungen</h2>${d.challenges.map((c) => `<div class="row"><div class="grow">${c.mine ? (c.to_name ? `Du hast ${esc(c.to_name)} eingeladen` : "Einladung per Link") : `<b>${esc(c.from_name)}</b> lädt dich ein`}<div class="small muted">${kind(c)}</div></div>${c.mine ? `${c.to_name ? "" : `<button data-copy="#/duell/${c.id}">Link kopieren</button>`}<button data-close="${c.id}">Zurückziehen</button>` : `<button class="main" data-accept="${c.id}">Annehmen</button><button data-close="${c.id}">Ablehnen</button>`}</div>`).join("")}</section>` : ""}
      ${live.games.length ? `<section class="panel"><h2>Freunde spielen gerade</h2>${live.games.map((g) => `<div class="row"><div class="grow"><b>${esc(g.name)}</b> gegen ${g.level ? BOTS[g.level - 1].name : `<b>${esc(g.opponent)}</b>`}<div class="small muted">${g.kind === "duel" ? kind(g) : BOT_KIND[g.kind]}, Zug ${Math.floor(g.ply / 2) + 1}</div></div><button class="main" data-watch="${g.id}" aria-label="${esc(g.name)} zuschauen">Zuschauen</button></div>`).join("")}</section>` : ""}
      <section class="panel"><h2>Laufende Partien</h2>${active.map((g) => `<div class="row"><div class="grow"><b>${esc(g.opponent)}</b><div class="small muted">${(g.ply % 2 === 0) === (g.my_color === "w") ? "Du bist am Zug" : "Gegner am Zug"}. ${kind(g)}</div></div><button class="main" data-open="${g.id}">Weiterspielen</button></div>`).join("") || '<p class="muted">Gerade läuft keine Partie. Lade links jemanden ein.</p>'}</section>
      <section class="panel"><h2>Letzte Partien</h2>${done.map((g) => { const [t, c] = outcome(g); return `<div class="row"><div class="grow"><b class="${c}">${t}</b> gegen ${esc(g.opponent)}${deltaHtml(g.delta)}<div class="small muted">${new Date(g.created_at).toLocaleDateString("de-DE")}, ${kind(g)}</div></div><button data-open="${g.id}">Nachspielen</button></div>`; }).join("") || '<p class="muted">Hier erscheinen deine beendeten Partien.</p>'}</section>`;
  }
  view.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.nav) location.hash = d.nav;
    if (d.open) location.hash = `#/partie/${d.open}`;
    if (d.watch) location.hash = `#/zuschauen/${d.watch}`;
    if (d.copy) copy(link(d.copy));
    if (d.to !== undefined) { to.value = d.to; touched = true; drawPick(); $(`#pick [data-to="${d.to}"]`).focus(); }
    if (d.friend) run(b, () => addFriend(d.friend));
    if (d.unfriend && (d.state !== "friend" || confirm(`Freundschaft mit ${d.unfriend} beenden?`))) run(b, async () => { await rpc("friend_remove", { p_name: d.unfriend }); if (to.value === d.unfriend) to.value = ""; await load(); });
    if (d.close) run(b, async () => { await rpc("close_challenge", { p_id: d.close }); await load(); });
    if (d.accept) run(b, async () => { location.hash = `#/partie/${await rpc("accept_challenge", { p_id: d.accept })}`; }); };
  const quiet = () => load().catch((e) => { if (alive && !last) $("#lists").innerHTML = `<p class="loss">${esc(e.message)}</p>`; });
  quiet(); timer = setInterval(quiet, 5000);
  ch = sb.channel("home").on("postgres_changes", { event: "*", schema: "public", table: "challenges" }, quiet).on("postgres_changes", { event: "*", schema: "public", table: "friends" }, quiet).on("postgres_changes", { event: "INSERT", schema: "public", table: "games" }, quiet).subscribe();
  leave = () => { alive = false; clearInterval(timer); view.onclick = null; sb.removeChannel(ch); };
}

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
  view.innerHTML = `<h1>Rangliste</h1><div class="panel scroll"><table><thead><tr><th>Platz</th><th>Name</th><th>Elo</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${top.map((p, i) => `<tr class="${p.me ? "me" : ""}"><td>${p.rated_games ? i + 1 : "–"}</td><td>${esc(p.username)}</td><td>${p.elo}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td></tr>`).join("")}</tbody></table><p class="small muted" style="margin:.75rem 0 0">Hier zählen nur gewertete Partien, auch die gegen Bots. Einen Platz gibt es ab der ersten.</p></div>
    <h2>Deine Bilanz, alle Partien</h2><div class="panel scroll">${h2h.length ? `<table class="h2h"><thead><tr><th>Gegner</th><th>Siege</th><th>Remis</th><th>Niederlagen</th></tr></thead><tbody>${h2h.map((r) => `<tr><td>${esc(r.opponent)}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td></tr>`).join("")}</tbody></table>` : '<p class="muted" style="margin:0">Noch keine beendete Partie.</p>'}</div>`;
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
function drawMoves(moves, shown) {
  const list = moves.map((m, i) => `${i % 2 ? "" : `<span>${i / 2 + 1}.</span>`}<button data-ply="${i + 1}" class="${i + 1 === shown ? "cur" : ""}" aria-label="${esc(words(m))}" title="${esc(words(m))}">${short(m, i)}</button>`).join("");
  const mv = $(".moves"); const k = `${shown}|${moves}`; if (mv.dataset.k === k) return;
  mv.innerHTML = list; mv.dataset.k = k; const cur = $(".cur", mv); if (cur) mv.scrollTop = cur.offsetTop - mv.offsetTop - mv.clientHeight / 2;
}
const replay = (moves) => { const c = new Chess(), out = [{ fen: c.fen(), taken: "" }]; for (const m of moves) { const x = c.move(m); out.push(after(out.at(-1), x, c.fen())); } return out; };
const goTo = (d, shown, len) => d.ply ? +d.ply : d.go === "start" ? 0 : d.go === "end" ? len : shown + +d.go;

// ---------- Bots ----------
const botKey = () => `pam-bot-${session.user.id}`;
const loadBot = () => { try { return JSON.parse(localStorage.getItem(botKey())); } catch { return null; } };
const storeBot = (g) => g ? localStorage.setItem(botKey(), JSON.stringify(g)) : localStorage.removeItem(botKey());
async function botsView() {
  const d = await forPage(rpc("bot_status")), open = loadBot(), done = d.games.filter((g) => g.placement).length;
  // Gleiche Rechnung wie finish_bot in der Datenbank, nur zur Anzeige
  const gain = (b, s) => Math.max(100 - d.elo, Math.round((d.rated_games < 10 ? 40 : 20) * (s - 1 / (1 + 10 ** ((b.elo - d.elo) / 400)))));
  view.innerHTML = `<h1>Gegen Bots spielen</h1>
    ${d.live ? `<section class="panel"><div class="row"><div class="grow"><b>Offene gewertete Partie gegen ${BOTS[d.live.level - 1].name}</b><div class="small muted">Beende sie, bevor du eine neue gewertete Partie startest.</div></div><button class="main" data-live>Weiterspielen</button></div></section>` : ""}
    ${open && !open.over ? `<section class="panel"><div class="row"><div class="grow"><b>Offene Partie gegen ${BOTS[open.level - 1].name}</b><div class="small muted">${open.placement ? "Einstufung. " : ""}Eine neue Partie ersetzt sie.</div></div><button class="main" data-resume>Weiterspielen</button></div></section>` : ""}
    ${d.placed ? "" : `<section class="panel"><h2>Einstufung, Partie ${done + 1} von 2</h2><p>Zwei Partien ohne Coach und Zurücknehmen, danach schätze ich deine Start-Elo. Das ist eine grobe Schätzung, sie kann gut 200 Punkte danebenliegen. ${done ? "Die zweite Partie richtet sich nach deiner ersten." : ""}</p><button class="main" data-place ${open?.placement && !open.over ? "disabled" : ""}>Einstufung starten</button></section>`}
    <section class="panel"><h2>Neue Partie</h2><fieldset class="mode"><legend class="small muted">Art der Partie</legend><label class="check"><input type="radio" name="mode" value="" checked> <span><b>Übungspartie</b><br><span class="small muted">Coach und Zurücknehmen erlaubt, ohne Elo</span></span></label><label class="check"><input type="radio" name="mode" value="rated"> <span><b>Gewertet</b><br><span class="small muted">Zählt für deine Elo, ohne Coach und ohne Zurücknehmen</span></span></label></fieldset><div class="two"><label>Deine Farbe<select id="color"><option value="w">Weiß</option><option value="b">Schwarz</option><option value="r">Zufall</option></select></label><label class="check" id="coachbox"><input type="checkbox" id="coach" checked> Coach einschalten</label></div>
      ${BOTS.map((b, i) => `<div class="row"><div class="face" style="--h:${i * 47 + 330}" aria-hidden="true">${piece("pnbrnqk"[i], "w")}</div><div class="grow"><b>${b.name}</b> <span class="muted">etwa ${b.elo}</span><div class="small muted">${b.text}</div><div class="small gain" hidden>Sieg${deltaHtml(gain(b, 1))}, Remis${deltaHtml(gain(b, 0.5))}, Niederlage${deltaHtml(gain(b, 0))}</div></div><button data-level="${i + 1}" aria-label="Gegen ${b.name} spielen">Spielen</button></div>`).join("")}</section>
    <section class="panel"><h2>Letzte Bot-Partien</h2>${d.games.map((g, i) => `<div class="row"><div class="grow"><b class="${g.score === 1 ? "win" : g.score ? "" : "loss"}">${g.score === 1 ? "Gewonnen" : g.score ? "Remis" : "Verloren"}</b> gegen ${BOTS[g.level - 1].name}${deltaHtml(g.delta)}<div class="small muted">${new Date(g.created_at).toLocaleDateString("de-DE")}${g.placement ? ", Einstufung" : g.rated ? ", gewertet" : ""}</div></div><button data-old="${i}">Ansehen</button></div>`).join("") || '<p class="muted">Noch keine Partie.</p>'}</section>`;
  const begin = (level, color, coach, placement) => {
    if (open && !open.over && open.moves.length && !confirm("Die offene Partie wird verworfen. Neue Partie starten?")) return;
    storeBot({ id: crypto.randomUUID(), level, color: color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color, coach, placement, moves: [] }); location.hash = "#/bot";
  };
  view.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const x = b.dataset;
    if ("live" in x) location.hash = "#/bot/gewertet";
    if (x.level && $("[name=mode]:checked").value) run(b, async () => { await rpc("start_rated_bot", { p_level: +x.level, p_color: $("#color").value }); location.hash = "#/bot/gewertet"; });
    else if (x.level) begin(+x.level, $("#color").value, $("#coach").checked, false);
    if ("place" in x) begin(d.next, done ? "b" : "w", false, true);
    if ("resume" in x) location.hash = "#/bot";
    if (x.old) { const g = d.games[x.old]; botView({ ...g, over: true, saved: true, text: g.score === 1 ? "Du hast gewonnen" : g.score ? "Remis" : "Du hast verloren" }); } };
  view.onchange = (e) => { if (e.target.name !== "mode") return; const on = !!e.target.value;
    $("#coachbox").hidden = on; for (const el of view.querySelectorAll(".gain")) el.hidden = !on; };
  leave = () => { view.onclick = view.onchange = null; };
}

// g.rated: Die Partie liegt auf dem Server und jeder Zug geht dorthin. Sonst liegt sie nur in diesem Browser.
function botView(g = loadBot()) {
  leave();
  if (!g) { location.hash = "#/bots"; return; }
  const bot = BOTS[g.level - 1], me = g.color, own = !g.saved && !g.rated;
  let queue = Promise.resolve(), epoch = 0, syncing = false;
  let positions = replay(g.moves), shown = g.moves.length, flipped = false, alive = true, hint = null, turnId = 0, before = null, saving = false, waiting = false, over = null, arrows = null;
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2>${g.placement ? "Einstufung" : g.rated ? "Gewertete Partie" : "Übungspartie"}</h2><div id="status" aria-live="polite"></div><div id="talk" aria-live="polite"></div><div class="moves"></div>${CONTROLS}<div class="btns" id="acts"></div><div id="analysis"></div></aside></div>`;
  const board = createBoard($(".board"), mine);
  const lead = leadBar($(".lead"), () => alive);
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
    board.set(over ? { ...over, white, me } : { ...positions[shown], white, me, hint, arrows, movable: !g.over && !syncing && turn() === me && shown === g.moves.length, premove: !g.over && turn() !== me && shown === g.moves.length });
    const row = (c) => `<div class="name">${names[c]}${takenHtml(over ?? positions[shown], c)}</div>`; $("#top").innerHTML = row(white ? "b" : "w"); $("#bottom").innerHTML = row(white ? "w" : "b");
    lead((over ?? positions[shown]).fen, { [me]: "Du", [me === "w" ? "b" : "w"]: bot.name }, g.over || (!g.rated && !g.placement)); // keine Hilfe, solange es um Elo geht
    $("#status").innerHTML = g.over ? `<p class="result">${esc(g.text)}</p>${g.note ? `<p>${esc(g.note)}</p>` : ""}` : `<p>${turn() === me && !syncing ? "<b>Du bist am Zug.</b>" : syncing ? "Verbindung wird geprüft …" : waiting ? "Du entscheidest: zurücknehmen oder weiter?" : `${bot.name} überlegt …`}</p>`;
    const acts = g.over ? `<button class="main" data-act="analyse">Partie analysieren</button>${own && !g.saved ? '<button data-act="save">Ergebnis speichern</button>' : ""}<button data-act="bots">Zu den Bots</button>`
      : `${g.placement || g.rated ? "" : `${g.coach ? '<button class="main" data-act="tip">Tipp</button>' : ""}<button data-act="back" ${g.moves.length > (me === "w" ? 0 : 1) ? "" : "disabled"}>Zurücknehmen</button><button data-act="coach">Coach ${g.coach ? "aus" : "an"}</button>`}<button data-act="resign">${g.rated && g.moves.length < 2 ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(g.moves, shown);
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
    if (g.moves.length > 1 && !confirm("Partie wirklich aufgeben? Das zählt als Niederlage und kostet Elo.")) return;
    turnId++; await queue; if (!alive || g.over) return;
    try { const r = await rpc("resign_bot", { p_id: g.id }); if (!alive) return; if (r.aborted) location.hash = "#/bots"; else { finish(0, "Aufgabe"); newElo(r); } }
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
  function back() { do g.moves.pop(); while (g.moves.length && turn() !== me); positions = positions.slice(0, g.moves.length + 1); shown = g.moves.length; hint = null; talk(""); save(); draw(); think(); }
  const go = (n) => { over = null; shown = Math.max(0, Math.min(g.moves.length, n)); draw(); };
  view.onclick = null;
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, g.moves.length));
    if (d.act === "tip") run(b, tip);
    if (d.act === "back") back();
    if (d.act === "go") { talk(""); draw(); think(); }
    if (d.act === "coach") { g.coach = !g.coach; talk(""); hint = null; save(); draw(); think(); }
    if (d.act === "save") run(b, upload);
    if (d.act === "bots") location.hash === "#/bots" ? route() : (location.hash = "#/bots");
    if (d.act === "analyse") { b.disabled = true; showAnalysis($("#analysis"), g.moves, me, (x) => { over = x; draw(); }, () => alive); }
    if (d.act === "resign" && g.rated) run(b, giveUp);
    else if (d.act === "resign") { if (!g.moves.length) { storeBot(null); location.hash = "#/bots"; } else if (confirm("Partie wirklich aufgeben?")) finish(0, "Aufgabe"); } };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  leave = () => { alive = false; board.destroy(); removeEventListener("keydown", keys); };
  draw(); if (own && !g.over && g.moves.length) share(); if (!g.over) think(); else if (own && !g.saved) upload();
}

// ---------- Lernen ----------
const findLine = (id) => { for (const o of OPENINGS) { const line = o.lines.find((l) => l.id === id); if (line) return { o, line }; } };
async function learnView() {
  const st = await forPage(rpc("learn_status")), all = OPENINGS.flatMap((o) => o.lines), due = all.filter((l) => st[l.id]?.due);
  const label = (s) => !s ? "Neu" : s.box === 0 ? "Noch einmal üben" : s.due ? "Heute wiederholen" : `Sitzt, wieder am ${new Date(s.at).toLocaleDateString("de-DE", { day: "numeric", month: "numeric" })}`;
  view.innerHTML = `<h1>Eröffnungen lernen</h1>
    <section class="panel"><p>Lerne eine Variante erst mit Erklärungen, dann aus dem Kopf. Was sitzt, kommt nach 1, 3, 7, 14 und 30 Tagen wieder dran.</p>
      ${due.length ? `<button class="main" data-to="#/lernen/${due[0].id}/ueben">${due.length === 1 ? "1 Variante" : `${due.length} Varianten`} wiederholen</button>` : '<p class="muted" style="margin:0">Gerade ist nichts zu wiederholen. Such dir etwas Neues aus.</p>'}</section>
    ${OPENINGS.map((o) => `<section class="panel"><div class="row" style="padding-top:0"><div class="face" style="--h:${o.color === "w" ? 330 : 205}" aria-hidden="true">${piece(o.icon, o.color)}</div><div class="grow"><h2 style="margin:0">${o.name}</h2><div class="small muted">Du spielst ${o.color === "w" ? "Weiß" : "Schwarz"}, ${o.start}. ${o.lines.filter((l) => st[l.id]?.box > 0).length} von ${o.lines.length} sitzen.</div></div></div><p>${o.text}</p>
      ${o.lines.map((l) => `<div class="row"><div class="grow"><b>${fmtText(l.name)}</b><div class="small muted">${fmtText(l.text)}</div><div class="small ${st[l.id]?.box > 0 && !st[l.id].due ? "win" : ""}">${label(st[l.id])}</div></div><button data-to="#/lernen/${l.id}" aria-label="${l.name} lernen">Lernen</button><button data-to="#/lernen/${l.id}/ueben" aria-label="${l.name} üben">Üben</button></div>`).join("")}</section>`).join("")}`;
  view.onclick = (e) => { const t = e.target.closest("[data-to]")?.dataset.to; if (t) location.hash = t; };
  leave = () => { view.onclick = null; };
}

// Eine Variante durchspielen. drill = aus dem Kopf, sonst mit Erklaerung vor jedem Zug.
function lessonView(id, drill) {
  const found = findLine(id); if (!found) { location.hash = "#/lernen"; return; }
  const { o, line } = found, sans = line.moves.map((m) => m.san), positions = replay(sans), me = o.color;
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
    const acts = over() ? `${drill ? `<button class="${wrong ? "main" : ""}" data-act="again">Noch einmal</button>` : '<button class="main" data-act="drill">Jetzt aus dem Kopf</button>'}${drill && !wrong ? '<button class="main" data-act="next">Weiter</button>' : ""}<button data-act="bot">Gegen Bot weiterspielen</button><button data-act="list">Zur Übersicht</button>` : `${drill ? '<button data-act="learn">Erklärung ansehen</button>' : ""}<button data-act="list">Zur Übersicht</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(sans.slice(0, at), shown);
  }
  const go = (n) => { shown = Math.max(0, Math.min(at, n)); draw(); };
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, at));
    if (d.act === "again") route();
    if (d.act === "drill") location.hash = `#/lernen/${id}/ueben`;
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
  let g = null, me, chess = new Chess(), positions = [], shown = 0, flipped = false, pending = false, alive = true, offset = 0, busy = false, flagAt = 0, over = null;
  view.innerHTML = `<div class="game"><div><div class="player" id="top"></div><div class="lead" role="status" hidden></div><div class="board" role="group" aria-label="Schachbrett"></div><div class="player" id="bottom"></div></div>
    <aside class="panel"><h2 id="info">&nbsp;</h2><div id="status" aria-live="polite"></div><div class="moves"></div>
    ${CONTROLS}<div class="btns" id="acts"></div><div id="analysis"></div></aside></div>`;
  const board = createBoard($(".board"), (f, t, p) => play(f, t, p)), white = () => flipped ? me === "b" : me === "w";
  const lead = leadBar($(".lead"), () => alive);
  const turn = () => g.moves.length % 2 ? "b" : "w";
  const canMove = () => g.status === "active" && turn() === me && shown === g.moves.length && !pending;

  function accept(n) {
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
    board.set(over ? { ...over, white: asWhite, me } : { ...p, white: asWhite, me, movable: canMove(), premove: g.status === "active" && !canMove() && shown === positions.length - 1 });
    const who = (col) => { const n = col === "w" ? "white" : "black", delta = g[n + "_delta"]; return `<div class="name">${esc(g[n + "_name"])} <span class="muted">${g[n + "_now"] ?? ""}</span>${deltaHtml(delta)}${takenHtml(over ?? p, col)}</div>${g.base_ms ? `<div class="clock" data-c="${col}"></div>` : ""}`; };
    $("#top").innerHTML = who(asWhite ? "b" : "w"); $("#bottom").innerHTML = who(asWhite ? "w" : "b");
    lead((over ?? p).fen, { w: me === "w" ? "Du" : g.white_name, b: me === "b" ? "Du" : g.black_name }, g.status !== "active"); // keine Hilfe waehrend der Partie
    $("#info").textContent = kind(g);
    const offer = g.draw_offer && g.draw_offer !== me;
    $("#status").innerHTML = g.status !== "active" ? `<p class="result">${resultText()}</p>` : `<p>${turn() === me ? "<b>Du bist am Zug.</b>" : "Dein Gegner ist am Zug."}${g.draw_offer === me ? " Remis angeboten." : ""}</p>${offer ? "<p>Dein Gegner bietet Remis an.</p>" : ""}`;
    const acts = g.status !== "active" ? `${g.moves.length > 1 ? '<button class="main" data-act="analyse">Partie analysieren</button>' : ""}<button data-act="home">Zur Startseite</button>` : `${offer ? '<button class="main" data-act="accept_draw">Remis annehmen</button><button data-act="decline_draw">Ablehnen</button>' : `<button data-act="offer_draw" ${g.draw_offer === me ? "disabled" : ""}>Remis anbieten</button>`}<button data-act="resign">${g.moves.length < 2 ? "Abbrechen" : "Aufgeben"}</button>`;
    if ($("#acts").dataset.k !== acts) { $("#acts").innerHTML = acts; $("#acts").dataset.k = acts; }
    drawMoves(g.moves, shown);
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
    pending = true; positions.push(after(positions[ply], m, move.fen())); shown = ply + 1; draw(); // sofort anzeigen, Server prueft
    try {
      const { data, error } = await sb.functions.invoke("move", { body: { game: id, ply, from, to, promotion } });
      if (error) throw new Error("Der Zug kam nicht an. Bitte noch einmal ziehen.");
      if (data.error) throw new Error(data.error);
    } catch (e) { toast(e.message); }
    chess = new Chess(); positions.length = ply + 1; shown = ply; pending = false; g.moves.length = ply;
    if (alive) { while (busy) await new Promise((r) => setTimeout(r, 30)); await refresh(); if (alive) draw(); }
  }
  const go = (n) => { if (pending || !g) return; shown = Math.max(0, Math.min(g.moves.length, n)); over = null; draw(); };
  const keys = (e) => { if (e.key === "ArrowLeft") go(shown - 1); if (e.key === "ArrowRight") go(shown + 1); };
  addEventListener("keydown", keys);
  $("aside").onclick = (e) => { const b = e.target.closest("button"); if (!b || !g) return; const d = b.dataset;
    if (b.id === "flip") { flipped = !flipped; draw(); }
    if (d.ply || d.go) go(goTo(d, shown, g.moves.length));
    if (d.act === "home") location.hash = "#/";
    else if (d.act === "analyse") { b.disabled = true; showAnalysis($("#analysis"), g.moves, me, (x) => { over = x; draw(); }, () => alive); }
    else if (d.act && (d.act !== "resign" || g.moves.length < 2 || confirm("Partie wirklich aufgeben?"))) run(b, () => act(d.act)); };
  const t1 = setInterval(tick, 100), t2 = setInterval(() => { if (!g || g.status === "active") refresh(); }, 2000);
  const ch = sb.channel(`game-${id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${id}` }, refresh).subscribe();
  leave = () => { alive = false; clearInterval(t1); clearInterval(t2); sb.removeChannel(ch); board.destroy(); removeEventListener("keydown", keys); };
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
  const [, page = "", arg, mode] = location.hash.split("/");
  nav();
  if (!session && page === "passwort") return forgotView(arg === "abgelaufen" ? "Der Link ist abgelaufen oder wurde schon benutzt. Fordere einen neuen an." : "");
  if (!session) return authView(page === "start" ? decodeURIComponent(arg ?? "") : undefined);
  try {
    if (page === "partie" && arg) await gameView(arg);
    else if (page === "zuschauen" && arg) await watchView(arg);
    else if (page === "duell" && arg) await duelView(arg);
    else if (page === "raenge") await ranksView();
    else if (page === "neues-passwort") newPasswordView();
    else if (page === "rangliste") await rankView();
    else if (page === "bots") await botsView();
    else if (page === "bot" && arg === "gewertet") botView((await forPage(rpc("bot_status"))).live);
    else if (page === "bot") botView();
    else if (page === "lernen" && arg) lessonView(arg, mode === "ueben");
    else if (page === "lernen") await learnView();
    else if (page === "einstellungen") leave = settingsView(view, () => sb.auth.signOut());
    else if (page === "aufgaben") {
      const ctx = { view, rpc, toast, piece }, here = location.hash;
      view.innerHTML = '<p class="muted">Wird geladen …</p>';
      const end = await (!arg ? tasksView(ctx) : arg.startsWith("e-") ? endgameView(ctx, arg) : taskView(ctx, arg));
      if (location.hash === here) leave = end; else end();
    }
    else homeView();
  } catch (e) { if (n === visit) view.innerHTML = `<div class="panel auth"><p class="loss">${esc(e.message)}</p><a href="#/">Zur Startseite</a></div>`; }
}
if (!SUPABASE_URL || !SUPABASE_KEY) {
  nav(); view.innerHTML = '<div class="panel auth"><h1>Noch nicht eingerichtet</h1><p>In <code>config.js</code> fehlen die Supabase-Adresse und der öffentliche Schlüssel.</p></div>';
} else {
  const back = new URLSearchParams(location.hash.slice(1)); // Rueckkehr aus der E-Mail
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((_e, s) => { const changed = s?.user.id !== session?.user.id; session = s; if (changed) setTimeout(route, 0); });
  if (back.get("type") === "recovery" && session) history.replaceState(null, "", "#/neues-passwort");
  else if (back.has("error") || back.get("type") === "recovery") history.replaceState(null, "", session ? "#/" : "#/passwort/abgelaufen");
  addEventListener("hashchange", route);
  await route();
}
