import { SETS, piece, pieceSet, setPieces } from "./pieces.js";
import { wordy, setWordy } from "./notation.js";
export const LEGEND = `<table class="legend"><tbody>
  <tr><td><b>K D T L S</b></td><td>König, Dame, Turm, Läufer, Springer. Beim Bauern steht kein Buchstabe.</td></tr>
  <tr><td><b>Lb5</b></td><td>Der Läufer zieht auf das Feld b5.</td></tr><tr><td><b>Lxb5</b></td><td>Das x heißt schlagen: Der Läufer schlägt auf b5.</td></tr>
  <tr><td><b>Lb5+</b></td><td>Das Plus heißt Schach.</td></tr><tr><td><b>Dh7#</b></td><td>Die Raute heißt Schachmatt.</td></tr>
  <tr><td><b>O-O</b></td><td>Kurze Rochade. O-O-O ist die lange.</td></tr><tr><td><b>exd5</b></td><td>Der Bauer von der e-Linie schlägt auf d5.</td></tr></tbody></table>`;
export function settingsView(view, signOut) {
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const draw = () => {
    view.innerHTML = `<h1>Einstellungen</h1>
      <section class="panel"><h2>Deine Figuren</h2><p class="small muted">Gilt auf diesem Gerät. Dein Gegner sieht seine eigene Auswahl.</p><div class="sets">${Object.entries(SETS).map(([id, s]) => `<button data-set="${id}" aria-pressed="${id === pieceSet()}"><span class="mini">${["kw", "qb", "nw", "bb", "rw", "pb", "nb", "qw"].map((x, i) => `<i class="${(i + (i > 3)) % 2 ? "d" : ""}">${piece(x[0], x[1], id)}</i>`).join("")}</span>${s.name}${id === pieceSet() ? " (ausgewählt)" : ""}</button>`).join("")}</div></section>
      <section class="panel"><h2>Schreibweise der Züge</h2><label class="check"><input type="checkbox" id="words" ${wordy() ? "checked" : ""}> Züge in Worten zeigen, zum Beispiel „Läufer nach b5, Schach“ statt „Lb5+“</label><h2>So liest man die Kurzform</h2>${LEGEND}</section>
      <section class="panel"><h2>Als App installieren</h2><p><b>iPhone und iPad${ios ? " (dieses Gerät)" : ""}:</b> Öffne diese Seite in Safari, tippe auf Teilen und dann auf „Zum Home-Bildschirm“.</p><p><b>Mac:</b> In Safari „Ablage“ und „Zum Dock hinzufügen“.</p><p style="margin:0"><b>Windows und Android:</b> In Chrome oder Edge im Menü „App installieren“.</p></section>
      <button id="out">Abmelden</button>`;
    view.querySelector("#out").onclick = signOut;
    view.querySelector("#words").onchange = (e) => setWordy(e.target.checked);
  };
  view.onclick = (e) => { const b = e.target.closest("[data-set]"); if (b) { setPieces(b.dataset.set); draw(); view.querySelector(`[data-set=${b.dataset.set}]`).focus(); } };
  draw(); return () => { view.onclick = null; };
}
