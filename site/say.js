// Kurze Reaktionen waehrend einer Partie. Die Nummer ist der Platz in der Liste, deshalb nur den Text aendern, nie die Reihenfolge.
export const PHRASES = ["Hallo!", "Guter Zug!", "Ups!", "Das war knapp", "Moment noch …", "Haha", "Gut gespielt!", "Noch eine?"];
export const sayHtml = '<div class="says"><button type="button" data-say="" aria-expanded="false">Reagieren</button><div class="asks" hidden></div></div>';
export function saying(says, mine) { const s = says?.find((x) => x.me === mine), t = PHRASES[s?.n]; return t ? `<span class="bubble">${t}</span>` : ""; }
// Gehoert an den Anfang des Klick-Handlers. true = war eine Reaktion
export function sayClick(b, send) {
  if (b.dataset.say === undefined) return false;
  const box = b.closest(".says"), list = box.querySelector(".asks"), first = box.firstElementChild;
  if (b === first) { list.innerHTML = PHRASES.map((t, i) => `<button type="button" data-say="${i}">${t}</button>`).join(""); list.hidden = !list.hidden; first.setAttribute("aria-expanded", !list.hidden); }
  else { list.hidden = true; first.setAttribute("aria-expanded", false); first.focus(); send(+b.dataset.say); }
  return true;
}
