// Aussehen des Bretts: Farben, Muster, Rahmen und Details. Gespeichert auf diesem Geraet.
export const BOARDS = {
  petrol: ["Petrol", "#e8efe9", "#4d8585", "glatt"], kaffeehaus: ["Kaffeehaus", "#ecd3a4", "#8d5230", "glatt"],
  pflaume: ["Pflaume", "#f0e4da", "#96677f", "glatt"], marmor: ["Marmor", "#f3f1ed", "#858b93", "marmor"], nero: ["Marmor Nero", "#cfc7ba", "#3b3a42", "marmor"], jade: ["Jade", "#e6f0e6", "#4c8a78", "marmor"],
  rosen: ["Rosenquarz", "#f8e8e8", "#c08492", "marmor"], lapis: ["Lapislazuli", "#dfe5f0", "#41598f", "marmor"], nuss: ["Nussholz", "#e6c79c", "#8a5a36", "holz"], ahorn: ["Ahorn", "#f3dfbd", "#bd8850", "holz"],
  ebenholz: ["Ebenholz", "#c09a72", "#54392b", "holz"], mahagoni: ["Mahagoni", "#e9c4a0", "#7e3527", "holz"], samt: ["Samt", "#e8d9c4", "#7b2a3d", "stoff"], salbei: ["Salbei", "#ecebdd", "#7d9079", "stoff"],
  mitternacht: ["Mitternacht", "#8d93ab", "#3a4160", "glanz"], champagner: ["Champagner", "#f7efdf", "#c2a878", "glanz"], schiefer: ["Schiefer", "#c9cdd1", "#5b646d", "stein"], lavendel: ["Lavendel", "#ece6f4", "#8878ab", "glanz"],
};
export const PATTERNS = { glatt: "Glatt", marmor: "Marmor", holz: "Holz", stein: "Stein", stoff: "Stoff", glanz: "Glanz", linien: "Feine Linien", rauten: "Rauten" };
export const FRAMES = { ohne: "Ohne", schmal: "Schmal", holz: "Holz", gold: "Gold", silber: "Silber", brett: "Wie die dunklen Felder" };
// Fertig abgestimmt: Figuren, Brett, Rahmen
export const COMBOS = [["Palazzo", "marmor", "marmor", "gold"], ["Goldene Zwanziger", "deco", "nero", "gold"], ["Kathedrale", "gotik", "schiefer", "silber"], ["Salon", "holz", "mahagoni", "holz"], ["Juwelier", "glas", "mitternacht", "silber"], ["Boudoir", "metall", "samt", "gold"], ["Galerie", "skulptur", "champagner", "schmal"], ["Klassisch", "palast", "pflaume", "ohne"]];
const START = { l: "#f0e4da", d: "#96677f", tex: "glatt", frame: "ohne", mark: "#f0a94a", arrow: "#f0a94a", w: null, b: null, size: 90, coords: true, dots: true, lead: true };
const hex = (v) => /^#[0-9a-f]{6}$/i.test(v);
function clean(o) { // Nur bekannte Werte uebernehmen
  const x = { ...START }; if (!o || typeof o !== "object") return x;
  for (const k of ["l", "d", "mark", "arrow", "w", "b"]) if (hex(o[k])) x[k] = o[k];
  if (Object.hasOwn(PATTERNS, o.tex)) x.tex = o.tex; if (Object.hasOwn(FRAMES, o.frame)) x.frame = o.frame;
  if (o.size >= 70 && o.size <= 100) x.size = +o.size; for (const k of ["coords", "dots", "lead"]) if (typeof o[k] === "boolean") x[k] = o[k];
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
