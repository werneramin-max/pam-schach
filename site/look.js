// Aussehen des Bretts: Farben, Muster, Rahmen und Details. Gespeichert auf diesem Geraet.
export const BOARDS = {
  pflaume: ["Pflaume", "#f0e4da", "#96677f", "glatt"], nuss: ["Nussholz", "#e6c79c", "#8a5a36", "holz"], ahorn: ["Ahorn", "#f3dfbd", "#c08a52", "holz"], ebenholz: ["Ebenholz", "#b98f66", "#4a3024", "holz"],
  marmor: ["Marmor", "#f1efec", "#8b9097", "marmor"], jade: ["Jade", "#e3efe4", "#4f8f7d", "marmor"], rosen: ["Rosenquarz", "#fbeaec", "#cf8496", "marmor"], ozean: ["Ozean", "#dcebf3", "#4d86a8", "wellen"],
  wald: ["Wald", "#e9e6cd", "#66805a", "stoff"], lavendel: ["Lavendel", "#ece6f7", "#8a78b8", "glanz"], wueste: ["Wüste", "#f6e2bb", "#cf9150", "wellen"], nacht: ["Nacht", "#6f7690", "#343a54", "glanz"],
  weltall: ["Weltall", "#5d5590", "#231d47", "sterne"], retro: ["Retro", "#c9d3a5", "#6d7d4c", "pixel"], bonbon: ["Bonbon", "#fff1c9", "#f291ad", "punkte"], zeitung: ["Zeitung", "#ffffff", "#b9b9b9", "linien"],
};
export const PATTERNS = { glatt: "Glatt", holz: "Holz", marmor: "Marmor", stoff: "Stoff", wellen: "Wellen", linien: "Linien", punkte: "Punkte", sterne: "Sterne", pixel: "Pixel", glanz: "Glanz" };
export const FRAMES = { ohne: "Ohne", schmal: "Schmal", holz: "Holz", gold: "Gold", brett: "Wie die dunklen Felder" };
const START = { l: "#f0e4da", d: "#96677f", tex: "glatt", frame: "ohne", mark: "#f0a94a", arrow: "#f0a94a", w: null, b: null, size: 90, coords: true, dots: true };
const hex = (v) => /^#[0-9a-f]{6}$/i.test(v);
function clean(o) { // Nur bekannte Werte uebernehmen
  const x = { ...START }; if (!o || typeof o !== "object") return x;
  for (const k of ["l", "d", "mark", "arrow", "w", "b"]) if (hex(o[k])) x[k] = o[k];
  if (Object.hasOwn(PATTERNS, o.tex)) x.tex = o.tex; if (Object.hasOwn(FRAMES, o.frame)) x.frame = o.frame;
  if (o.size >= 70 && o.size <= 100) x.size = +o.size; for (const k of ["coords", "dots"]) if (typeof o[k] === "boolean") x[k] = o[k];
  return x;
}
let stored; try { stored = JSON.parse(localStorage.getItem("pam-look")); } catch { /* kaputter Eintrag: Standard */ }
export const look = clean(stored);
export function apply() {
  const r = document.documentElement, v = { "--sq-l": look.l, "--sq-d": look.d, "--mark": look.mark, "--arrow": look.arrow, "--fig": `${look.size}%`, "--gap": `${(100 - look.size) / 2}%` };
  for (const k in v) r.style.setProperty(k, v[k]);
  Object.assign(r.dataset, { tex: look.tex, frame: look.frame, coords: look.coords ? "an" : "aus", dots: look.dots ? "an" : "aus" });
}
export function change(part) { Object.assign(look, clean({ ...look, ...part })); for (const k of ["w", "b"]) if (part[k] === null) look[k] = null; localStorage.setItem("pam-look", JSON.stringify(look)); apply(); }
export const reset = () => change({ ...START });
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const bright = (h) => { const [r, g, b] = rgb(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
export const alike = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])) < 70;
apply();
