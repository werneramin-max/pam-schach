import { offline } from "./offline.js";
import { Chess } from "./vendor/chess.js";
import { piece } from "./pieces.js";
import { BOTS, LADDER, BOT_PIECE } from "./bots.js";
import { style } from "./skin.js";
import { teamTurn } from "./team.js";
import { BADGES } from "./stats.js";
import { pushState, pushOn, tell } from "./push.js";
// Startseite in beiden Stilen. "Brett zuerst": Brett und Auswahl mit drei Reitern. "Café Pam": ein Raum, dazu das Gaestebuch.
// Der Raum hat immer gleich viele Tische. Weitere Partien liegen hinter Nummernschildern, alles Uebrige steht im Gaestebuch.
const FEN = new Chess().fen(), CHIPS = 4, TILES = 3;
const face = (name) => "kbnrq"[[...(name ?? "")].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];
export function still(p, white = true) { // Brett nur zum Ansehen
  const rows = p.fen.split(" ")[0].split("/").map((r) => r.replace(/\d/g, (n) => " ".repeat(n))), out = [];
  for (let i = 0; i < 64; i++) {
    const k = white ? i : 63 - i, x = k % 8, y = k >> 3, c = rows[y][x], sq = "abcdefgh"[x] + (8 - y);
    out.push(`<span class="sq${(x + y) % 2 ? " d" : ""}${sq === p.from || sq === p.to ? " last" : ""}">${c === " " ? "" : piece(c.toLowerCase(), c === c.toLowerCase() ? "b" : "w")}</span>`);
  }
  return `<div class="still" aria-hidden="true">${out.join("")}</div>`;
}
const position = (moves) => { const c = new Chess(); let x; for (const m of moves) x = c.move(m); return { fen: c.fen(), from: x?.from, to: x?.to }; };
const seg = (name, title, all, now) => `<fieldset class="seg"><legend>${title}</legend>${all.map(([v, t, long]) => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? "checked" : ""} ${long ? `aria-label="${long}"` : ""}><span>${t}</span></label>`).join("")}</fieldset>`;
const formHtml = `<form id="new"><h2>Gegen wen?</h2><div class="foes" id="pick" role="group" aria-label="Freunde"></div>
  <div class="foes" id="bots" role="group" aria-label="Bots">${LADDER.map(([b, i]) => `<button type="button" data-bot="${i + 1}" aria-pressed="false">${piece(BOT_PIECE[i], "b")}${b.name}<small>${b.elo}</small></button>`).join("")}</div>
  <p class="small" id="about"></p>
  <label id="mates" hidden>Mit wem spielst du?<select name="mate"></select></label>
  <label id="named">Oder Spielername eintippen<input name="to" placeholder="leer lassen für einen Link" autocomplete="off" maxlength="20" list="names"></label><datalist id="names"></datalist>
  <div id="time">${seg("time", "Bedenkzeit in Minuten", [["5,0", "5", "5 Minuten"], ["10,0", "10", "10 Minuten"], ["15,10", "15+10", "15 Minuten und 10 Sekunden pro Zug"], ["30,0", "30", "30 Minuten"], ["", "ohne", "Ohne Zeitlimit"]], "10,0")}</div>
  ${seg("color", "Deine Farbe", [["r", "Zufall"], ["w", "Weiß"], ["b", "Schwarz"]], "r")}
  ${seg("rated", "Wertung", [["", "Ohne Elo"], ["1", "Gewertet"]], "")}
  <label class="check" id="coachbox" hidden><input type="checkbox" name="coach" checked> Coach einschalten</label><p class="small muted" id="gain"></p>
  <button class="main go">Einladen</button><p class="small" id="more" hidden><a href="#/bots"></a></p><p class="small"><a href="#/training">Allein üben auf dem Trainingsbrett</a></p></form>`;
const bookHtml = `<div class="panel"><h2>Freunde</h2><input id="find" type="search" placeholder="Freund suchen" aria-label="Freund suchen" hidden><div id="friends"></div><form id="add"><label>Spieler hinzufügen<input name="name" required minlength="3" maxlength="20" autocomplete="off" placeholder="Spielername"></label><button>Anfrage schicken</button></form><label class="check" style="margin:1rem 0 0"><input type="checkbox" id="watchable" checked> Freunde dürfen mir beim Spielen zuschauen</label></div>
  <div class="panel" id="newbies" hidden><h2>Neue Leute einladen</h2><p class="small muted">Ein Konto gibt es nur mit Code. Jeder Code gilt einmal.</p><div id="codes"></div><button id="code">Code erstellen</button></div><div class="panel" id="ranks" hidden><h2>Ränge</h2><p class="small muted">Lege fest, wer neue Leute einladen darf.</p><button data-nav="#/raenge">Ränge verteilen</button></div>`;
const LOADING = '<p class="muted">Wird geladen …</p>', BOOKS = [["Italienisch", "#c4472f", 92], ["", "#2f6b5a", 80], ["Spanisch", "#e2b98d", 98], ["", "#355a86", 84], ["Damengambit", "#8a3b52", 94], ["", "#d9a08c", 76], ["Französisch", "#2f6b5a", 90]];
const table = (id, cls, name) => `<section class="tb ${cls}" id="${id}" aria-label="${name}"></section>`;
const roomHtml = `<div class="room"><div id="alerts"></div>${table("own", "own", "Dein Tisch")}${table("seen", "side", "Tisch zum Zuschauen")}
  <section class="tb side free" aria-label="Freier Tisch"><i class="ch gr"></i><i class="ch r"></i><div class="round"><b class="ser">Freier<br>Tisch</b></div><button class="tag" data-invite="">Freund einladen</button></section>
  <aside class="bar"><h2>An der Theke</h2><p>Die Stammgäste spielen immer mit.</p><div class="guests">${LADDER.map(([b, i], n) => `<button data-bot="${i + 1}" aria-label="Gegen ${b.name} spielen, etwa ${b.elo} Elo"><i>${piece(BOT_PIECE[i], n % 2 ? "w" : "b")}</i><span>${b.name}</span><small>${b.elo}</small></button>`).join("")}</div></aside>
  <div class="shelf"><a class="sh" href="#/lernen"><h2>Bücherregal</h2><p id="due">Eröffnungen lernen</p><div class="books" aria-hidden="true">${BOOKS.map(([t, c, h]) => `<s style="height:${h}%;background:${c}${t === "Spanisch" ? ";color:#2b1a10" : ""}">${t}</s>`).join("")}</div></a>
  <a class="sh note" href="#/aufgaben"><h2>Rätselheft</h2><p id="today">Aufgaben und Endspiele</p><b class="cta">Aufschlagen</b><i>${piece("q", "w")}</i></a>
  <a class="sh slate" href="#/rangliste"><h2>Bestenliste</h2><div id="best"></div></a></div></div>
  <div class="over" id="invite" role="dialog" aria-modal="true" aria-label="Neue Partie" hidden><div class="panel"><button type="button" class="x" data-shut aria-label="Schließen">✕</button>${formHtml}</div></div>`;

export function homeView(ctx, tab = "neu", wish = "") {
  const { view, rpc, run, toast, copy, link, esc, kind, deltaHtml, RANKS, BOT_KIND, gain, loadBot, startBot, signOut, setMe, passed } = ctx;
  const $ = (s, el = document) => el.querySelector(s), cafe = style() === "cafe", book = cafe && tab !== "neu", put = (s, html) => { const el = $(s, view); if (el && el.dataset.k !== html) { el.innerHTML = html; el.dataset.k = html; } };
  const lists = `<div id="lists">${LOADING}</div>`, hello = '<h1 id="hello">&nbsp;</h1>';
  view.innerHTML = book ? `<div class="home"><div>${bookHtml}</div><div>${hello}<div id="alerts"></div>${lists}</div></div>` : cafe ? roomHtml
    : `<div class="start"><div class="stage"><div class="player" id="foe"></div><div id="shown">${still({ fen: FEN })}</div><div class="player"><span class="av" id="mine"></span>${hello}<span class="clock on" id="myclock"></span></div></div>
      <aside class="panel pan"><div id="alerts"></div><div class="tabs" role="tablist">${[["neu", "Neue Partie"], ["laeuft", "Läuft"], ["freunde", "Freunde"]].map(([id, t]) => `<button role="tab" id="tab-${id}" aria-controls="p-${id}" data-tab="${id}">${t}</button>`).join("")}</div>
      <div role="tabpanel" id="p-neu" aria-labelledby="tab-neu">${formHtml}</div><div role="tabpanel" id="p-laeuft" aria-labelledby="tab-laeuft">${lists}</div><div role="tabpanel" id="p-freunde" aria-labelledby="tab-freunde">${bookHtml}</div><div id="live"></div></aside></div>`;
  let alive = true, known = null, last = "", pals = [], all = [], touched = !!wish, bot = 0, stats = null, teams = [], me = null, tables = [], live = [], seat = null, spot = null, back = null, query = "";
  const to = $("[name=to]", view), form = $("#new", view), shots = new Map();

  // ---- Auswahl des Gegners
  const chosen = () => pals.find((f) => f.username.toLowerCase() === to.value.trim().toLowerCase());
  const val = (n) => form.elements[n].value;
  function drawForm() {
    if (!form) return;
    const v = to.value.trim(), hit = chosen(), top = pals.slice(0, TILES); if (hit && !top.includes(hit)) top[top.length - 1] = hit;
    const rest = pals.length - top.length;
    put("#pick", pals.length ? `${top.map((f) => `<button type="button" data-to="${esc(f.username)}" aria-pressed="${!bot && f === hit}">${piece(face(f.username), "w")}${esc(f.username)}<small>${f.elo}</small></button>`).join("")}<button type="button" data-to="" aria-pressed="${!bot && !v}">${piece("p", "w")}Per Link<small>für alle</small></button>${rest ? `<a class="rest" href="#/freunde">${rest} weitere Freunde suchen</a>` : ""}` : "");
    for (const b of $("#bots", view).children) b.setAttribute("aria-pressed", +b.dataset.bot === bot);
    const b = BOTS[bot - 1], sel = form.elements.mate, opts = [["", "Allein"], ...pals.map((f) => [f.username, `Zu zweit mit ${f.username}`])].map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    if (sel.dataset.k !== opts) { const old = sel.value; sel.innerHTML = opts; sel.dataset.k = opts; if (pals.some((f) => f.username === old)) sel.value = old; }
    $("#mates").hidden = !b || !pals.length; const duo = b ? sel.value : "", rated = !duo && !!val("rated"); $("[name=rated]", form).closest("fieldset").hidden = !!duo;
    $("#time").hidden = !!bot; $("#named").hidden = !!bot || (!!hit && document.activeElement !== to); $("#coachbox").hidden = !bot || rated || !!duo;
    put("#about", b ? `<b>${b.name}:</b> ${b.text}` : "");
    put("#gain", duo ? `Du und ${esc(duo)} zieht abwechselnd, du fängst an. Ohne Elo und ohne Coach.` : !rated ? "" : b ? (stats ? `Ohne Coach. Sieg${deltaHtml(gain(stats, b, 1))}, Remis${deltaHtml(gain(stats, b, 0.5))}, Niederlage${deltaHtml(gain(stats, b, 0))}` : "Zählt für deine Elo, ohne Coach und Zurücknehmen.") : "Zählt für die Elo von euch beiden.");
    put("#new .go", b ? `${duo ? "Zu zweit gegen" : "Gegen"} ${b.name} spielen` : v ? `${esc(hit?.username ?? v)} einladen` : "Link erstellen");
    if (stats) { $("#more").hidden = false; $("#more a").textContent = stats.placed ? "Frühere Bot-Partien" : "Einstufung: zwei Partien, dann kennst du deine Start-Elo"; }
    drawStage();
  }
  // Lange Bot-Listen beginnen bei der eigenen Staerke
  const near = (box, elo) => { if (!box) return; const i = LADDER.findIndex(([b]) => b.elo >= elo - 50), el = box.children[i < 0 ? LADDER.length - 1 : i]; box.scrollTop = el.offsetTop - (box.clientHeight - el.offsetHeight) / 2; };
  const pickBot = (n) => { bot = n; drawForm(); }, pickFriend = (name) => { bot = 0; to.value = name; touched = true; drawForm(); };
  if (form) {
    to.value = wish; to.oninput = () => { touched = true; bot = 0; drawForm(); }; form.onchange = drawForm;
    form.onsubmit = (e) => { e.preventDefault(); const f = new FormData(form), [m, i] = f.get("time").split(",").map(Number);
      run($(".go", form), async () => {
        if (bot && f.get("mate")) { location.hash = `#/team/${await rpc("team_start", { p_name: f.get("mate"), p_level: bot, p_color: f.get("color") })}`; return; }
        if (bot) return startBot(bot, f.get("color"), f.has("coach"), !!f.get("rated"));
        const id = await rpc("create_challenge", { p_to: f.get("to"), p_rated: !!f.get("rated"), p_color: f.get("color"), p_minutes: f.get("time") ? m : null, p_inc: i || 0 });
        if (f.get("to").trim()) { tell("challenge", id); toast("Einladung verschickt."); } else await copy(link(`#/duell/${id}`));
        shut(); await load();
      }); };
  }
  // ---- Fenster "Neue Partie" im Café
  function open() { back = document.activeElement; $("#invite").hidden = false; $(".room", view).inert = true; drawForm(); if (stats) near($("#bots", view), stats.elo); $("#invite [aria-pressed=true], #invite .go").focus(); }
  function shut() { const el = $("#invite", view); if (!el || el.hidden) return; el.hidden = true; $(".room", view).inert = false; back?.focus(); }
  // ---- Reiter in "Brett zuerst"
  function show(id, focus) {
    if (cafe) return; tab = id;
    for (const b of view.querySelectorAll("[data-tab]")) { const on = b.dataset.tab === id; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; $(`#p-${b.dataset.tab}`).hidden = !on; if (on && focus) b.focus(); }
    drawStage();
  }

  // ---- Partien als kleine Bretter
  const mineToMove = (g) => (g.ply % 2 === 0) === (g.my_color === "w");
  function shot(t) { // Stellung einer Partie, nur bei einem neuen Zug geladen
    if (t.moves) return position(t.moves);
    const k = `${t.id}:${t.ply}`; if (shots.has(k)) return shots.get(k) ?? { fen: FEN };
    shots.set(k, null);
    rpc(t.watch ? "watch_game" : "get_game", t.watch ? { p_id: t.id } : { p_game: t.id }).then((g) => { if (!g || !alive) return; shots.set(k, position(g.moves)); if (t.watch) shots.set(`${k}:w`, g.friend === "w"); drawTables(); drawStage(); }).catch(() => shots.delete(k));
    return { fen: FEN };
  }
  const chips = (all, now, attr) => all.length < 2 ? "" : `<div class="chips">${all.slice(0, CHIPS).map((t, i) => `<button data-${attr}="${t.id}" aria-pressed="${t === now}" aria-label="${esc(t.name)}${t.turn ? ", du bist am Zug" : ""}" title="${esc(t.name)}" class="${t.turn ? "turn" : ""}">${i + 1}</button>`).join("")}${all.length > CHIPS ? `<a href="#/laeuft" aria-label="${all.length - CHIPS} weitere im Gästebuch">+${all.length - CHIPS}</a>` : ""}</div>`;
  function drawTables() {
    if (!cafe || book || !me) return;
    const t = tables.find((x) => x.id === seat) ?? tables[0], w = live.find((x) => x.id === spot) ?? live[0];
    put("#own", `<i class="ch">${t ? piece(t.icon, t.white ? "b" : "w") : ""}</i><i class="ch gr b">${piece(RANKS[me.rank][1], "w")}</i><div class="round">${still(t ? shot(t) : { fen: FEN }, t?.white ?? true)}</div>
      <div class="tag"><h2>Dein Tisch</h2><p>${t ? `${esc(t.name)}: ${t.turn ? "Du bist am Zug" : "wartet auf den nächsten Zug"}` : "Gerade ist er frei."}</p>${t ? `<button class="main" data-go="${t.href}">Weiterspielen</button>` : '<button class="main" data-invite="">Partie beginnen</button>'}${chips(tables, t, "seat")}</div>`);
    put("#seen", w ? `<i class="ch">${piece(face(w.name), "w")}</i><i class="ch gr r">${piece(w.level ? BOT_PIECE[w.level - 1] : face(w.opponent), "b")}</i><div class="round">${still(shot({ ...w, watch: true }), shots.get(`${w.id}:${w.ply}:w`) ?? true)}</div><div class="tag slim"><b>${esc(w.name)} gegen ${w.level ? BOTS[w.level - 1].name : esc(w.opponent)}</b><button class="main" data-watch="${w.id}" aria-label="${esc(w.name)} zuschauen">Zuschauen</button>${chips(live, w, "spot")}</div>`
      : `<i class="ch"></i><i class="ch gr r"></i><div class="round"><b class="ser">Nebentisch</b></div><div class="tag slim">Gerade spielt keiner deiner Freunde.</div>`);
  }
  function drawStage() {
    if (cafe || !me) return;
    const t = tab === "laeuft" ? tables[0] : null, hit = form && !t ? chosen() : null, name = t ? t.name : bot ? BOTS[bot - 1].name : hit?.username ?? (to.value.trim() || "Dein Gegner"), elo = t ? "" : bot ? `etwa ${BOTS[bot - 1].elo}` : hit ? `${hit.elo} Elo` : "";
    const white = t ? t.white : val("color") !== "b", m = val("time").split(",")[0], clock = t || bot || !m ? "" : `${m}:00`;
    put("#shown", `${still(t ? shot(t) : { fen: FEN }, white)}${t ? `<button class="main" data-go="${t.href}">Weiterspielen</button>` : ""}`);
    put("#foe", `<span class="av">${piece(t ? t.icon : bot ? BOT_PIECE[bot - 1] : face(name), white ? "b" : "w")}</span><div class="name">${esc(name)} <span class="muted">${elo}</span></div>${clock ? `<span class="clock">${clock}</span>` : ""}`);
    put("#mine", piece(RANKS[me.rank][1], white ? "w" : "b")); $("#myclock").hidden = !clock; $("#myclock").textContent = clock;
  }

  // ---- Freunde und Listen
  function drawFriends() {
    if (!$("#friends", view)) return;
    const rows = all.filter((f) => f.state !== "asks"), q = query.trim().toLowerCase(), hits = rows.filter((f) => f.username.toLowerCase().includes(q)); $("#find").hidden = rows.length < 7;
    const names = new Set([me.username, ...all.map((f) => f.username)]), met = q ? [] : [...new Set(me.games.map((g) => g.opponent))].filter((n) => /^[A-Za-z0-9_-]{3,20}$/.test(n ?? "") && !names.has(n)).slice(0, 3);
    put("#friends", (hits.map((f) => `<div class="row"><div class="grow"><b>${esc(f.username)}</b><div class="small muted">${f.state === "sent" ? "Anfrage verschickt" : `${f.elo} Elo`}</div></div>${f.state === "friend" ? `<button class="main" data-invite="${esc(f.username)}" aria-label="${esc(f.username)} einladen">Einladen</button>` : ""}<button data-unfriend="${esc(f.username)}" data-state="${f.state}" aria-label="${f.state === "sent" ? "Anfrage an" : "Freundschaft mit"} ${esc(f.username)} ${f.state === "sent" ? "zurückziehen" : "beenden"}">${f.state === "sent" ? "Zurückziehen" : "Entfernen"}</button></div>`).join("") || `<p class="small muted">${q ? "Kein Freund mit diesem Namen." : "Noch keine Freunde. Mit Freunden spielst du, ohne den Namen einzutippen."}</p>`)
      + met.map((n) => `<div class="row"><div class="grow"><b>${esc(n)}</b><div class="small muted">Gegen dich gespielt</div></div><button data-friend="${esc(n)}" aria-label="${esc(n)} als Freund hinzufügen">Hinzufügen</button></div>`).join(""));
  }
  const botTables = () => { const b = loadBot(), out = []; if (stats?.live) out.push({ ...stats.live, href: "#/bot/gewertet", text: "Gewertet gegen einen Bot" }); if (b && !b.over) out.push({ ...b, href: "#/bot", text: b.placement ? "Einstufung" : "Übungspartie" });
    return out.map((g) => ({ ...g, name: BOTS[g.level - 1].name, icon: BOT_PIECE[g.level - 1], white: g.color === "w", turn: (g.moves.length % 2 === 0) === (g.color === "w") })); };
  const teamTables = () => teams.filter((t) => t.score === null).map((t) => { const who = teamTurn(t), mate = t.me === "a" ? t.b : t.a, foe = BOTS[t.level - 1].name; return { id: t.id, moves: t.moves, name: `Mit ${mate} gegen ${foe}`, icon: BOT_PIECE[t.level - 1], white: t.color === "w", turn: who === t.me, href: `#/team/${t.id}`, text: "Zu zweit gegen einen Bot" }; });
  async function load() {
    const [d, friends, watch, duos] = await Promise.all([rpc("home"), rpc("friend_list"), rpc("friends_live"), rpc("team_list")]);
    if (!alive) return;
    if (!d.me) { await signOut(); return; }
    const active = d.games.filter((g) => g.status === "active"), fresh = known && active.find((g) => !known.has(g.id)); // Einladung angenommen: direkt zur Partie
    known = offline() ? null : new Set(d.games.map((g) => g.id)); // ohne Netz ist die Liste alt, danach nicht in eine Partie springen
    if (fresh) { location.hash = `#/partie/${fresh.id}`; return; }
    const key = JSON.stringify([d, friends, watch, !!stats, duos, pushState(), localStorage.getItem("pam-push-nein")]); if (key === last) return; last = key;
    me = { ...d.me, games: d.games }; all = friends; live = watch.games; teams = duos; setMe(me);
    pals = all.filter((f) => f.state === "friend"); if (form && !touched && pals.length) { to.value = pals[0].username; touched = true; }
    const box = $("#watchable", view); if (box && !box.disabled) box.checked = watch.watchable;
    put("#names", pals.map((f) => `<option value="${esc(f.username)}">`).join(""));
    tables = [...active.map((g) => ({ id: g.id, ply: g.ply, name: g.opponent, icon: face(g.opponent), white: g.my_color === "w", turn: mineToMove(g), href: `#/partie/${g.id}`, text: kind(g) })).sort((a, b) => b.turn - a.turn), ...teamTables().sort((a, b) => b.turn - a.turn), ...botTables()];
    put("#hello", `${esc(me.username)} <span class="muted">${me.elo} Elo</span><span class="rank" title="${RANKS[me.rank][2]}">${piece(RANKS[me.rank][1], "w")}${RANKS[me.rank][0]}</span>`);
    drawForm(); drawFriends(); drawTables(); drawStage();
    if ($("#newbies", view)) { $("#newbies").hidden = me.rank < 1; $("#ranks").hidden = me.rank < 2; }
    put("#codes", d.invites.map((c) => `<div class="row"><code class="grow">${esc(c)}</code><button data-copy="#/start/${esc(c)}">Link kopieren</button></div>`).join(""));
    const asks = all.filter((f) => f.state === "asks"), waits = cafe ? [] : tables.filter((t) => t.turn);
    put("#alerts", `${asks.map((f) => `<div class="row"><div class="grow"><b>${esc(f.username)}</b> möchte mit dir befreundet sein<div class="small muted">${f.elo} Elo</div></div><button class="main" data-friend="${esc(f.username)}">Annehmen</button><button data-unfriend="${esc(f.username)}" data-state="asks">Ablehnen</button></div>`).join("")}${d.challenges.map((c) => `<div class="row"><div class="grow">${c.mine ? (c.to_name ? `Du hast ${esc(c.to_name)} eingeladen` : "Einladung per Link") : `<b>${esc(c.from_name)}</b> ${c.rematch ? "möchte Revanche" : "lädt dich ein"}`}<div class="small muted">${kind(c)}</div></div>${c.mine ? `${c.to_name ? "" : `<button data-copy="#/duell/${c.id}">Link kopieren</button>`}<button data-close="${c.id}">Zurückziehen</button>` : `<button class="main" data-accept="${c.id}">Annehmen</button><button data-close="${c.id}">Ablehnen</button>`}</div>`).join("")}${waits.length ? `<div class="row"><div class="grow"><b>Du bist am Zug</b><div class="small muted">gegen ${esc(waits[0].name)}${waits.length > 1 ? ` und ${waits.length - 1} weitere` : ""}</div></div><button class="main" data-go="${waits[0].href}">Weiter</button></div>` : ""}${pals.length && pushState() === "aus" && !localStorage.getItem("pam-push-nein") ? '<div class="row"><div class="grow"><b>Soll ich mich melden, wenn du am Zug bist?</b><div class="small muted">Auch wenn die App zu ist. Ausschalten geht jederzeit in den Einstellungen.</div></div><button class="main" data-push="ja">Einschalten</button><button data-push="nein">Nein danke</button></div>' : ""}`);
    const seen = (g) => `<div class="row"><div class="grow"><b>${esc(g.name)}</b> gegen ${g.level ? BOTS[g.level - 1].name : `<b>${esc(g.opponent)}</b>`}<div class="small muted">${g.kind === "duel" ? kind(g) : BOT_KIND[g.kind]}, Zug ${Math.floor(g.ply / 2) + 1}</div></div><button class="main" data-watch="${g.id}" aria-label="${esc(g.name)} zuschauen">Zuschauen</button></div>`;
    put("#live", live.length ? `${seen(live[0])}${live.length > 1 ? `<button data-tab="laeuft">${live.length - 1} weitere Freunde spielen gerade</button>` : ""}` : "");
    const tabEl = $("#tab-laeuft", view); if (tabEl) tabEl.textContent = tables.length ? `Läuft: ${tables.length}` : "Läuft";
    const done = d.games.filter((g) => g.status !== "active"), duo = teams.filter((t) => t.score !== null);
    const outcome = (g) => g.result === "*" ? ["Abgebrochen", ""] : g.result === "1/2-1/2" ? ["Remis", ""] : (g.result === "1-0") === (g.my_color === "w") ? ["Gewonnen", "win"] : ["Verloren", "loss"];
    put("#lists", `<section class="panel"><h2>Laufende Partien</h2>${tables.map((t) => `<div class="row"><div class="grow"><b>${esc(t.name)}</b><div class="small muted">${t.turn ? "Du bist am Zug" : "Gegner am Zug"}. ${t.text}</div></div><button class="main" data-go="${t.href}">Weiterspielen</button></div>`).join("") || '<p class="muted">Gerade läuft keine Partie.</p>'}</section>
      ${live.length ? `<section class="panel"><h2>Freunde spielen gerade</h2>${live.map(seen).join("")}</section>` : ""}
      <section class="panel"><h2>Letzte Partien</h2>${done.map((g) => { const [t, c] = outcome(g); return `<div class="row"><div class="grow"><b class="${c}">${t}</b> gegen ${esc(g.opponent)}${deltaHtml(g.delta)}<div class="small muted">${new Date(g.created_at).toLocaleDateString("de-DE")}, ${kind(g)}</div></div><button data-go="#/partie/${g.id}">Nachspielen</button></div>`; }).join("") || '<p class="muted">Hier erscheinen deine beendeten Partien.</p>'}</section>${duo.length ? `<section class="panel"><h2>Zu zweit gegen Bots</h2>${duo.map((t) => `<div class="row"><div class="grow"><b class="${t.score === 1 ? "win" : t.score ? "" : "loss"}">${t.score === 1 ? "Gewonnen" : t.score ? "Remis" : "Verloren"}</b> mit ${esc(t.me === "a" ? t.b : t.a)} gegen ${BOTS[t.level - 1].name}<div class="small muted">${new Date(t.at).toLocaleDateString("de-DE")}</div></div><button data-go="#/team/${t.id}">Nachspielen</button></div>`).join("")}</section>` : ""}`);
  }

  // ---- Bedienung
  const addFriend = async (name) => { toast(await rpc("friend_add", { p_name: name }) === "friend" ? `Du bist jetzt mit ${name} befreundet.` : "Anfrage verschickt."); await load(); };
  if ($("#add", view)) {
    $("#add").onsubmit = (e) => { e.preventDefault(); run($("#add button"), async () => { await addFriend(new FormData(e.target).get("name").trim()); e.target.reset(); }); };
    $("#find").oninput = (e) => { query = e.target.value; drawFriends(); };
    $("#code").onclick = (e) => run(e.target, async () => { await rpc("create_invite"); await load(); });
    $("#watchable").onchange = async (e) => { const on = e.target.checked; e.target.disabled = true; try { await rpc("set_watchable", { p_on: on }); toast(on ? "Freunde können dir jetzt zuschauen." : "Niemand kann dir jetzt zuschauen."); } catch (x) { e.target.checked = !on; toast(x.message); } e.target.disabled = false; };
  }
  view.onclick = (e) => {
    if (e.target.id === "invite") return shut();
    const a = e.target.closest("a.rest"); if (a && !cafe) { e.preventDefault(); return show("freunde", true); }
    const b = e.target.closest("button") ?? e.target.closest(".round, .ch")?.closest(".tb")?.querySelector(".tag button.main, button.tag"); if (!b) return; const d = b.dataset; // Klick auf den Tisch wirkt wie der Knopf auf seinem Schild
    if (d.nav || d.go) location.hash = d.nav || d.go;
    if (d.tab) show(d.tab, true);
    if (d.watch) location.hash = `#/zuschauen/${d.watch}`;
    if (d.copy) copy(link(d.copy));
    if (d.push === "nein") { localStorage.setItem("pam-push-nein", "1"); quiet(); }
    if (d.push === "ja") run(b, async () => { await pushOn(); toast("Ich melde mich, wenn du am Zug bist."); quiet(); });
    if ("shut" in d) shut();
    if (d.seat || d.spot) { if (d.seat) seat = d.seat; else spot = d.spot; drawTables(); $(`[data-${d.seat ? "seat" : "spot"}="${d.seat ?? d.spot}"]`, view)?.focus(); }
    if (d.bot) { pickBot(+d.bot); if (cafe && $("#invite").hidden) open(); else $(`#bots [data-bot="${d.bot}"]`).focus(); }
    if (d.to !== undefined) { pickFriend(d.to); $(`#pick [data-to="${d.to}"]`)?.focus(); }
    if (d.invite !== undefined) { if (book) location.hash = `#/einladen/${encodeURIComponent(d.invite)}`; else { pickFriend(d.invite || pals[0]?.username || ""); if (cafe) open(); else show("neu", true); } }
    if (d.friend) run(b, () => addFriend(d.friend));
    if (d.unfriend && (d.state !== "friend" || confirm(`Freundschaft mit ${d.unfriend} beenden?`))) run(b, async () => { await rpc("friend_remove", { p_name: d.unfriend }); if (to?.value === d.unfriend) to.value = ""; await load(); });
    if (d.close) run(b, async () => { await rpc("close_challenge", { p_id: d.close }); await load(); });
    if (d.accept) run(b, async () => { location.hash = `#/partie/${await rpc("accept_challenge", { p_id: d.accept })}`; }); };
  const keys = (e) => { if (e.key === "Escape") shut(); const t = e.target.closest?.("[role=tab]"), ids = ["neu", "laeuft", "freunde"]; if (t && /^Arrow(Left|Right)$/.test(e.key)) show(ids[(ids.indexOf(tab) + (e.key === "ArrowRight" ? 1 : 2)) % 3], true); };
  addEventListener("keydown", keys);
  const quiet = () => load().catch((e) => { if (alive && !last) { const el = $("#lists", view); if (el) el.innerHTML = `<p class="loss">${esc(e.message)}</p>`; if (!el || !cafe) toast(e.message); } });
  show(tab); if (wish && cafe && !book) open();
  quiet(); const timer = setInterval(quiet, 5000), stop = passed(quiet);
  rpc("bot_status").then((s) => { if (!alive) return; stats = s; quiet(); near($("#bots", view), s.elo); near($(".guests", view), s.elo); }).catch(() => {});
  rpc("badge_check").then((all) => { const fresh = all.filter((b) => b.fresh && BADGES[b.id]); if (alive && fresh.length) toast(fresh.length > 1 ? `${fresh.length} neue Abzeichen! Schau in deine Statistik.` : `Neues Abzeichen: ${BADGES[fresh[0].id][0]}`); }).catch(() => {});
  if (cafe && !book) {
    rpc("daily_status").then((x) => { if (alive && x.mine === null) $("#today").textContent = "Die Aufgabe des Tages wartet"; }).catch(() => {});
    rpc("leaderboard").then((top) => { if (!alive) return; const at = top.findIndex((p) => p.me), row = (p, i) => `<div class="row${p.me ? " me" : ""}"><b>${p.rated_games ? i + 1 : "–"}</b><span class="grow">${esc(p.username)}</span>${p.elo}</div>`; put("#best", top.slice(0, at > 2 ? 2 : 3).map(row).join("") + (at > 2 ? row(top[at], at) : "")); }).catch(() => {});
    rpc("learn_status").then((st) => { const n = Object.values(st).filter((x) => x.due).length; if (alive && n) $("#due").textContent = n === 1 ? "1 Variante wiederholen" : `${n} Varianten wiederholen`; }).catch(() => {});
  }
  return () => { alive = false; clearInterval(timer); removeEventListener("keydown", keys); view.onclick = null; stop(); };
}
