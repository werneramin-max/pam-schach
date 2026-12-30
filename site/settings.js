import { offlinePanel } from "./offline.js";
import { SETS, piece, pieceSet, setPieces } from "./pieces.js";
import { wordy, setWordy } from "./notation.js";
import { BOARDS, PATTERNS, FRAMES, COMBOS, look, change, alike } from "./look.js";
import { STYLES, style, setStyle, resetLook } from "./skin.js";
import { reloadBar, reloadApp } from "./reload.js";
import { createBoard } from "./board.js";
import * as sound from "./sound.js";
import { TRACKS, ton, setTon, play, skip, playing } from "./sound.js";
import { pushState, pushOn, pushOff, pushTest } from "./push.js";
import { Chess } from "./vendor/chess.js";
export const LEGEND = `<table class="legend"><tbody>
  <tr><td><b>K D T L S</b></td><td>König, Dame, Turm, Läufer, Springer. Beim Bauern steht kein Buchstabe.</td></tr>
  <tr><td><b>Lb5</b></td><td>Der Läufer zieht auf das Feld b5.</td></tr><tr><td><b>Lxb5</b></td><td>Das x heißt schlagen: Der Läufer schlägt auf b5.</td></tr>
  <tr><td><b>Lb5+</b></td><td>Das Plus heißt Schach.</td></tr><tr><td><b>Dh7#</b></td><td>Die Raute heißt Schachmatt.</td></tr>
  <tr><td><b>O-O</b></td><td>Kurze Rochade. O-O-O ist die lange.</td></tr><tr><td><b>exd5</b></td><td>Der Bauer von der e-Linie schlägt auf d5.</td></tr></tbody></table>`;
const mini = (set, l, d, tex) => `<span class="mini" ${l ? `style="--sq-l:${l};--sq-d:${d}"` : ""}>${["kw", "qb", "nw", "bb", "rw", "pb", "nb", "qw"].map((x, i) => `<i class="${(i + (i > 3)) % 2 ? "d" : ""}" ${tex ? `data-tex="${tex}"` : ""}>${set ? piece(x[0], x[1], set) : ""}</i>`).join("")}</span>`;
const START = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3";
export function settingsView(view, signOut, restyle) {
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  view.innerHTML = `<h1>Einstellungen</h1>${reloadBar()}<div class="studio"><div><div class="board" role="group" aria-label="Vorschau-Brett"></div><p class="small muted" style="margin:.6rem 0 0">Zum Ausprobieren: Zieh ruhig mit den Figuren.</p></div><div id="opts"></div></div>`;
  let c = new Chess(START), last = { from: "f1", to: "c4" };
  const show = () => board.set({ fen: c.fen(), ...last, white: true, me: c.turn(), movable: true, arrows: c.fen() === START ? [{ from: "g8", to: "f6" }] : [] });
  const board = createBoard(view.querySelector(".board"), (from, to, promotion) => { c.move({ from, to, promotion }); last = { from, to }; if (c.isGameOver()) { c = new Chess(START); last = { from: "f1", to: "c4" }; } show(); });
  const color = (k, name, v) => `<label><input type="color" data-color="${k}" value="${v}">${name}</label>`, pick = (k, name, all) => `<label>${name}<select data-pick="${k}">${Object.entries(all).map(([id, n]) => `<option value="${id}" ${look[k] === id ? "selected" : ""}>${n}</option>`).join("")}</select></label>`, tick = (k, name) => `<label class="check"><input type="checkbox" data-tick="${k}" ${look[k] ? "checked" : ""}> ${name}</label>`;
  const isBoard = (b) => b[1] === look.l && b[2] === look.d && b[3] === look.tex;
  const warn = () => alike(look.l, look.d) ? "Helle und dunkle Felder sehen fast gleich aus." : look.w && look.b && alike(look.w, look.b) ? "Deine und die gegnerischen Figuren sehen fast gleich aus." : "";
  const PUSH = { an: "Dieses Gerät meldet sich, wenn du am Zug bist oder eingeladen wirst. Hast du die App gerade offen, bleibt es still.", aus: "Dieses Gerät meldet sich, wenn du am Zug bist oder eingeladen wirst, auch wenn die App zu ist.", verboten: "Du hast Benachrichtigungen für diese Seite gesperrt. Erlaube sie in den Einstellungen deines Geräts oder Browsers und öffne die App neu.", homescreen: "Auf dem iPhone geht das nur mit der installierten App: Öffne diese Seite in Safari, tippe auf Teilen und dann auf „Zum Home-Bildschirm“. Danach schaltest du es hier ein.", nie: "Dieser Browser kann keine Benachrichtigungen." };
  const pushHtml = () => { const s = pushState(); return `<section class="panel"><h2>Benachrichtigungen</h2><p class="small muted">${PUSH[s]}</p>${s === "an" ? '<div class="btns"><button data-act="pushtest">Probe schicken</button><button data-act="pushoff">Ausschalten</button></div>' : s === "aus" ? '<button class="main" data-act="pushon">Einschalten</button>' : ""}<p class="small" id="pushsay" role="status" style="margin:.6rem 0 0"></p></section>`; };
  const pushDo = async (b, fn, text) => { b.disabled = true; try { await fn(); all(null); view.querySelector("#pushsay").textContent = text; } catch (e) { b.disabled = false; view.querySelector("#pushsay").textContent = e.message; } };
  let demo;
  const draw = () => {
    view.querySelector("#opts").innerHTML = `<section class="panel" id="unterwegs"></section>${pushHtml()}
      <section class="panel"><h2>Musik und Geräusche</h2><p class="small muted">Gilt auf diesem Gerät. Der Ton startet beim ersten Tippen.</p><label class="check"><input type="checkbox" data-ton="music" ${ton.music ? "checked" : ""}> Hintergrundmusik</label><label>Lautstärke der Musik<input type="range" data-ton="mvol" min="0" max="100" value="${ton.mvol}"></label>
        <p class="small muted" style="margin:0 0 .5rem">Wähl so viele Stücke aus, wie du magst. Sie wechseln sich alle drei Minuten ab. Was du antippst, hörst du sofort.</p><div class="tracks">${Object.entries(TRACKS).map(([id, [n, t]]) => `<button data-track="${id}" aria-pressed="${ton.tracks.includes(id)}"><b>${n}</b><span class="small muted">${t}</span></button>`).join("")}</div>
        <div class="btns"><button data-act="alltracks">${ton.tracks.length === Object.keys(TRACKS).length ? "Alle abwählen" : "Alle auswählen"}</button><button data-act="skip">Nächstes Stück</button></div><p class="small muted" id="song" role="status"></p>
        <label class="check"><input type="checkbox" data-ton="sound" ${ton.sound ? "checked" : ""}> Geräusche beim Ziehen</label><label>Lautstärke der Geräusche<input type="range" data-ton="svol" min="0" max="100" value="${ton.svol}"></label><p class="small muted" style="margin:0 0 .5rem">So klingt ein Zug. Beim Antippen hörst du erst einen Zug, dann ein Schlagen.</p><div class="tracks">${Object.entries(sound.KNOCKS ?? {}).map(([id, [n, t]]) => `<button data-knock="${id}" aria-pressed="${id === ton.knock}"><b>${n}</b><span class="small muted">${t}</span></button>`).join("")}</div></section>
      <section class="panel"><h2>Stil der App</h2><div class="sets skins">${Object.entries(STYLES).map(([id, [n, t]]) => `<button data-skin="${id}" aria-pressed="${id === style()}"><img src="stil-${id}.webp" alt="" width="480" height="300">${n}<br><span class="small muted">${t}</span></button>`).join("")}</div></section>
      <section class="panel"><h2>Fertige Looks</h2><p class="small muted">Alles gilt auf diesem Gerät. Dein Gegner sieht seine eigene Auswahl.</p><div class="sets">${COMBOS.map(([n, set, b, f], i) => `<button data-combo="${i}" aria-pressed="${set === pieceSet() && isBoard(BOARDS[b]) && look.frame === f && !look.w && !look.b}">${mini(set, BOARDS[b][1], BOARDS[b][2], BOARDS[b][3])}${n}</button>`).join("")}</div></section>
      <section class="panel"><h2>Deine Figuren</h2><div class="sets">${Object.entries(SETS).map(([id, s]) => `<button data-set="${id}" aria-pressed="${id === pieceSet()}">${mini(id)}${s.name}</button>`).join("")}</div></section>
      <section class="panel"><h2>Dein Brett</h2><div class="sets">${Object.entries(BOARDS).map(([id, b]) => `<button data-board="${id}" aria-pressed="${isBoard(b)}">${mini("", b[1], b[2], b[3])}${b[0]}</button>`).join("")}</div>
        <div class="two" style="margin-top:1rem">${pick("tex", "Muster der Felder", PATTERNS)}${pick("frame", "Rahmen", FRAMES)}</div></section>
      <section class="panel"><h2>Eigene Farben</h2><div class="colors">${color("l", "Helle Felder", look.l)}${color("d", "Dunkle Felder", look.d)}${color("w", "Weiße Figuren", look.w ?? "#f6f3ee")}${color("b", "Schwarze Figuren", look.b ?? "#1d1b22")}${color("mark", "Letzter Zug", look.mark)}${color("arrow", "Deine Pfeile", look.arrow)}</div>
        <p class="loss small" id="warn" role="status">${warn()}</p>${look.w || look.b ? '<button data-act="own">Figuren wieder in Originalfarben</button>' : ""}</section>
      <section class="panel"><h2>Details</h2><label>Größe der Figuren<input type="range" data-size min="70" max="100" step="1" value="${look.size}"></label>${tick("coords", "Buchstaben und Zahlen am Rand zeigen")}${tick("dots", "Mögliche Züge als Punkte zeigen")}${tick("lead", "Zeigen, wer besser steht (nur in Übungspartien, beim Zuschauen und nach dem Ende)")}<button data-act="reset">Alles auf Anfang</button></section>
      <section class="panel"><h2>Schreibweise der Züge</h2><label class="check"><input type="checkbox" id="words" ${wordy() ? "checked" : ""}> Züge in Worten zeigen, zum Beispiel „Läufer nach b5, Schach“ statt „Lb5+“</label><h2>So liest man die Kurzform</h2>${LEGEND}</section>
      <section class="panel"><h2>Als App installieren</h2><p><b>iPhone und iPad${ios ? " (dieses Gerät)" : ""}:</b> Öffne diese Seite in Safari, tippe auf Teilen und dann auf „Zum Home-Bildschirm“.</p><p><b>Mac:</b> In Safari „Ablage“ und „Zum Dock hinzufügen“.</p><p style="margin:0"><b>Windows und Android:</b> In Chrome oder Edge im Menü „App installieren“.</p></section>
      <button data-act="out">Abmelden</button>`; offlinePanel(view.querySelector("#unterwegs"));
  };
  const song = () => { const now = playing().now, box = view.querySelector("#song"), n = ton.tracks.length; if (!box) return; box.textContent = now ? `Läuft gerade: ${TRACKS[now][0]}` : ton.music ? "" : n ? "Die Musik ist aus." : "Kein Stück ausgewählt, die Musik ist aus."; view.querySelector("[data-act=skip]").disabled = !now || n < 2; for (const b of view.querySelectorAll("[data-track]")) b.classList.toggle("now", b.dataset.track === now); };
  addEventListener("pam-lied", song);
  const all = (focus) => { draw(); song(); board.redraw(); if (focus) view.querySelector(focus)?.focus({ preventScroll: true }); };
  view.querySelector("#reload").onclick = (e) => reloadApp(e.target.parentElement);
  view.onclick = (e) => {
    const d = e.target.closest("#opts button")?.dataset; if (!d) return;
    if (d.skin) { setStyle(d.skin); restyle(); all(`[data-skin=${d.skin}]`); }
    if (d.set) { setPieces(d.set); all(`[data-set=${d.set}]`); }
    if (d.board) { const [, l, dk, tex] = BOARDS[d.board]; change({ l, d: dk, tex }); all(`[data-board=${d.board}]`); }
    if (d.combo) { const [, set, b, frame] = COMBOS[d.combo], [, l, dk, tex] = BOARDS[b]; setPieces(set); change({ l, d: dk, tex, frame, w: null, b: null }); all(`[data-combo="${d.combo}"]`); }
    if (d.track) { const off = ton.tracks.includes(d.track), left = ton.tracks.filter((t) => t !== d.track); off ? setTon({ tracks: left }) : setTon({ tracks: [...left, d.track], music: true }, d.track); all(`[data-track=${d.track}]`); }
    if (d.knock) { setTon({ knock: d.knock, sound: true }); all(`[data-knock=${d.knock}]`); clearTimeout(demo); demo = setTimeout(() => { play("move"); demo = setTimeout(() => play("take"), 550); }, 60); }
    if (d.act === "alltracks") { const full = ton.tracks.length === Object.keys(TRACKS).length; setTon(full ? { tracks: [] } : { tracks: Object.keys(TRACKS), music: true }); all("[data-act=alltracks]"); }
    if (d.act === "skip") skip();
    if (d.act === "pushon") pushDo(e.target.closest("button"), pushOn, "Eingeschaltet.");
    if (d.act === "pushoff") pushDo(e.target.closest("button"), pushOff, "Ausgeschaltet.");
    if (d.act === "pushtest") pushDo(e.target.closest("button"), pushTest, "Unterwegs. Die Probe sollte gleich ankommen.");
    if (d.act === "own") { change({ w: null, b: null }); all("[data-color=w]"); }
    if (d.act === "reset") { resetLook(); setPieces("palast"); all("[data-act=reset]"); }
    if (d.act === "out") signOut();
  };
  view.oninput = (e) => { const d = e.target.dataset, v = e.target.value; // sofort in der Vorschau
    if (d.color) { change({ [d.color]: v }); view.querySelector("#warn").textContent = warn(); board.redraw(); }
    if (d.size !== undefined) change({ size: +v });
    if (d.ton && e.target.type === "range") setTon({ [d.ton]: +v }); };
  view.onchange = (e) => { const d = e.target.dataset;
    if (e.target.id === "words") setWordy(e.target.checked);
    if (d.ton) { setTon({ [d.ton]: e.target.type === "checkbox" ? e.target.checked : e.target.type === "range" ? +e.target.value : e.target.value }); if (d.ton === "svol" || d.ton === "sound") play("move"); if (d.ton === "music") all("[data-ton=music]"); }
    if (d.tick) change({ [d.tick]: e.target.checked });
    if (d.pick) { change({ [d.pick]: e.target.value }); all(`[data-pick=${d.pick}]`); }
    if (d.color) all(`[data-color=${d.color}]`); };
  draw(); song(); show(); return () => { removeEventListener("pam-lied", song); clearTimeout(demo); view.onclick = view.oninput = view.onchange = null; board.destroy(); };
}
