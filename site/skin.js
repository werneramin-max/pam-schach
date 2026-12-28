import { BOARDS, look, change, reset } from "./look.js";
// Stil der ganzen App. Gespeichert auf diesem Geraet. Jeder Stil bringt sein eigenes Brett mit.
export const STYLES = { brett: ["Brett zuerst", "Menü links, Brett in der Mitte, alles Weitere rechts", "petrol"], cafe: ["Café Pam", "Ein Raum mit Tischen, Theke und Bücherregal", "kaffeehaus"] };
export const style = () => document.documentElement.dataset.style;
const same = (b) => look.l === b[1] && look.d === b[2] && look.tex === b[3];
const use = (id) => { const [, l, d, tex] = BOARDS[STYLES[id][2]]; change({ l, d, tex }); };
export function setStyle(id) {
  document.documentElement.dataset.style = id; localStorage.setItem("pam-style", id);
  if (["pflaume", "petrol", "kaffeehaus"].some((b) => same(BOARDS[b]))) use(id); // ein selbst gewaehltes Brett bleibt
}
export const resetLook = () => { reset(); use(style()); };
if (!localStorage.getItem("pam-style")) setStyle("brett");
