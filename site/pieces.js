// Eigene Figurensaetze fuer Pam Schach. Jede Figur liegt auf einer Flaeche von 100 x 100.
// draw(art, hell, farbe): "farbe" ist die selbst gewaehlte Figurenfarbe oder null.
import { look, bright } from "./look.js";
const grad = (id, stops, x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const DEFS = grad("pw", [[0, "#fffdf6"], [.45, "#f7ead0"], [1, "#cfae78"]]) + grad("pb", [[0, "#6a4a78"], [.4, "#38233f"], [1, "#150b1b"]])
  + grad("gold", [[0, "#fbe7a1"], [.5, "#d9a441"], [1, "#94631b"]]) + grad("silber", [[0, "#ffffff"], [.5, "#b9bfd0"], [1, "#6d7390"]])
  + grad("kw", [[0, "#ffffff"], [1, "#a9dcec"]], 1, 1) + grad("kb", [[0, "#8658c9"], [1, "#2b1355"]], 1, 1)
  + grad("fw", [[0, "#fffaf0"], [1, "#f0cf8e"]], 0, 1) + grad("fb", [[0, "#4b4a92"], [1, "#1f1c4d"]], 0, 1);
let DEFS2 = "";

// ---- Klar ----
const base = '<rect x="22" y="80" width="56" height="11" rx="5"/>';
const K = {
  p: '<path d="M35 80C38 66 45 62 45 48h10c0 14 7 18 10 32z"/><circle cx="50" cy="36" r="15"/>',
  r: '<path d="M32 80l4-36h28l4 36z"/><path d="M27 20h11v9h7v-9h10v9h7v-9h11v20l-7 6H34l-7-6z"/>',
  n: '<path d="M33 80c-1-17 14-21 15-34l-16 9-9-9 15-20 4-13 11 9c22 6 27 32 18 58z"/><circle class="i" cx="46" cy="33" r="3.5"/>',
  b: '<path d="M35 80l7-22h16l7 22z"/><path d="M50 18c17 14 20 28 10 41H40c-10-13-7-27 10-41z"/><circle cx="50" cy="15" r="5"/><path class="l" d="M50 33v16M42 41h16"/>',
  q: '<path d="M33 80l-13-45 16 14 5-25 9 22 9-22 5 25 16-14-13 45z"/><circle cx="20" cy="31" r="5"/><circle cx="41" cy="20" r="5"/><circle cx="59" cy="20" r="5"/><circle cx="80" cy="31" r="5"/><path class="l" d="M35 69h30"/>',
  k: '<path d="M33 80C14 58 24 38 42 42l8 8 8-8c18-4 28 16 9 38z"/><path d="M46 44V28h-9v-8h9v-9h8v9h9v8h-9v16l-4 5z"/><path class="l" d="M35 69h30"/>',
};
const line = (t, f, s, w) => `<g fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round">${(K[t] + base).replaceAll('class="i"', `fill="${s}" stroke="none"`).replaceAll('class="l"', `fill="none" stroke="${s}" stroke-width="4"`)}</g>`;

// ---- Palast: verziert mit Metall und Edelsteinen ----
const P = {
  p: '<path d="M33 75c4-11 11-16 12-29h10c1 13 8 18 12 29z"/><circle cx="50" cy="31" r="13.5"/><ellipse class="t" cx="50" cy="47" rx="13" ry="4"/><circle class="s" cx="45" cy="26" r="4"/>',
  r: '<path d="M31 75c4-10 5-18 5-28h28c0 10 1 18 5 28z"/><path d="M26 45V20h11v8h8v-8h10v8h8v-8h11v25z"/><rect class="t" x="25" y="42" width="50" height="7" rx="3"/><path class="j" d="M45 69v-8a5 5 0 0 1 10 0v8z"/><path class="s" d="M30 24h3v15h-3z"/>',
  n: '<path d="M31 75c-1-16 13-20 14-32-5 5-11 6-16 10-4 2-10-2-9-8 4-8 12-14 17-21l1-13 9 8c19 1 30 17 29 35 0 8-2 15-4 21z"/><path class="g" d="M49 20c5 2 7 5 8 8 5 1 7 5 8 9 4 2 5 6 5 10 3 3 3 7 2 11 1 5 0 10-2 14M27 46l13-8M37 25l8 9"/><circle class="j" cx="42" cy="32" r="3.2"/><circle class="t" cx="40" cy="38" r="3"/>',
  b: '<path d="M35 75c2-9 7-13 8-21h14c1 8 6 12 8 21z"/><path d="M50 15c13 9 18 20 15 30-2 6-7 9-15 9s-13-3-15-9c-3-10 2-21 15-30z"/><path class="g" d="M50 25v18M42 33h16"/><ellipse class="t" cx="50" cy="55" rx="14" ry="4"/><circle class="t" cx="50" cy="12" r="5"/><path class="s" d="M40 32c1-4 3-7 6-9-2 5-3 9-3 14z"/>',
  q: '<path d="M32 75c4-9 2-15-2-23h40c-4 8-6 14-2 23z"/><path d="M30 53L18 25l15 11 5-20 12 18 12-18 5 20 15-11-12 28z"/><rect class="t" x="28" y="49" width="44" height="8" rx="4"/><circle class="t" cx="18" cy="23" r="4.5"/><circle class="t" cx="38" cy="14" r="4.5"/><circle class="t" cx="62" cy="14" r="4.5"/><circle class="t" cx="82" cy="23" r="4.5"/><circle class="j" cx="38" cy="53" r="2.4"/><circle class="j" cx="50" cy="53" r="3"/><circle class="j" cx="62" cy="53" r="2.4"/><path class="j" d="M50 38l4 5-4 5-4-5z"/>',
  k: '<path d="M32 75c4-9 2-15-2-23h40c-4 8-6 14-2 23z"/><path d="M30 53c-11-15-3-29 9-26 5 1 9 5 11 10 2-5 6-9 11-10 12-3 20 11 9 26z"/><path class="t" d="M46 35v-8h-8v-8h8v-9h8v9h8v8h-8v8l-4 5z"/><rect class="t" x="28" y="49" width="44" height="8" rx="4"/><circle class="j" cx="37" cy="53" r="2.4"/><circle class="j" cx="50" cy="53" r="3"/><circle class="j" cx="63" cy="53" r="2.4"/><path class="s" d="M29 38c0-4 2-7 6-7-3 3-3 7-2 12z"/>',
};
const foot = '<path d="M18 92c-1-8 4-11 11-12h42c7 1 12 4 11 12z"/><rect class="t" x="27" y="73" width="46" height="8" rx="4"/>';
const palast = (t, w, f) => { const m = w ? "gold" : "silber", o = w ? "#5b3a17" : "#0d0612", rim = w ? "" : `<g fill="none" stroke="#efe2f7" stroke-width="6" stroke-linejoin="round">${(P[t] + foot).replace(/<[^>]*class="[^"]*"[^>]*>/g, "")}</g>`;
  return `${rim}<g fill="${f ?? `url(#${w ? "pw" : "pb"})`}" stroke="${o}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${(P[t] + foot).replaceAll('class="t"', `fill="url(#${m})" stroke-width="1.6"`).replaceAll('class="g"', `fill="none" stroke="url(#${m})" stroke-width="3.4"`).replaceAll('class="j"', `fill="${w ? "#c22a4e" : "#37d0b4"}" stroke-width="1"`).replaceAll('class="s"', 'fill="#fff" stroke="none" opacity=".6"')}</g>`; };

// ---- Kristall: geschliffene Steine. [Umriss, Schatten, Licht, Kern] ----
const C = {
  p: ["50,32 63,44 58,58 66,79 75,91 25,91 34,79 42,58 37,44", "50,32 63,44 58,58 66,79 75,91 50,91 56,58", "50,32 37,44 44,58 50,45", "50,62 56,74 50,86 44,74"],
  r: ["25,19 38,19 38,28 45,28 45,19 55,19 55,28 62,28 62,19 75,19 71,44 66,51 70,78 79,91 21,91 30,78 34,51 29,44", "55,28 62,28 62,19 75,19 71,44 66,51 70,78 79,91 56,91 58,51 60,44", "25,19 38,19 38,28 40,44 29,44", "50,54 57,71 50,87 43,71"],
  n: ["41,10 51,20 67,27 79,50 72,78 79,91 23,91 32,78 49,50 32,57 21,46 38,26", "51,20 67,27 79,50 72,78 79,91 54,91 62,50", "38,26 51,20 45,38 32,57 21,46", "56,54 62,70 54,86 46,74"],
  b: ["50,8 67,35 60,53 68,78 77,91 23,91 32,78 40,53 33,35", "50,8 67,35 60,53 68,78 77,91 52,91 57,53 58,35", "50,8 33,35 42,48 45,30", "50,26 57,38 50,50 43,38"],
  q: ["14,25 34,41 37,13 50,36 63,13 66,41 86,25 71,62 68,78 77,91 23,91 32,78 29,62", "50,36 63,13 66,41 86,25 71,62 68,78 77,91 54,91 60,62", "14,25 34,41 37,13 42,50 29,62", "50,45 60,59 50,75 40,59"],
  k: ["45,5 55,5 55,13 63,13 63,22 55,22 55,31 73,28 84,43 71,62 68,78 77,91 23,91 32,78 29,62 16,43 27,28 45,31 45,22 37,22 37,13 45,13", "55,31 73,28 84,43 71,62 68,78 77,91 54,91 60,62", "45,31 27,28 16,43 29,62 40,50", "50,40 60,56 50,74 40,56"],
};
const kristall = (t, w, f) => { const [a, b, c, d] = C[t]; return `<g stroke-linejoin="round"><polygon points="${a}" fill="${f ?? `url(#${w ? "kw" : "kb"})`}" stroke="${w ? "#1d4d63" : "#f0e4ff"}" stroke-width="${w ? 3.4 : 2.6}"/><polygon points="${b}" fill="${f ? "#000" : w ? "#5fb2cf" : "#16082f"}" opacity="${f ? .22 : .55}"/><polygon points="${c}" fill="#fff" opacity="${w ? .85 : .3}"/><polygon points="${d}" fill="${w ? "#2f9cc4" : "#d58cff"}" stroke="#fff" stroke-width="1.4" stroke-opacity=".7"/>${t === "n" ? `<circle cx="42" cy="33" r="3.4" fill="${w ? "#1d4d63" : "#fff"}"/>` : ""}</g>`; };

// ---- Fabelreich: kleine Figuren mit Gesicht ----
const robe = '<path class="m" d="M22 92c0-18 11-27 28-27s28 9 28 27z"/><path class="a" d="M46 66h8l3 26H43z"/>', face = '<circle class="h" cx="50" cy="50" r="17"/>', eyes = '<g class="e"><circle cx="43.500" cy="51" r="2.6"/><circle cx="56.500" cy="51" r="2.6"/></g>';
const smile = '<path class="n" d="M45 58q5 4 10 0"/>';
const F = {
  p: `${robe}${face}${eyes}${smile}<path class="m" d="M31 49c-1-17 8-26 19-26s20 9 19 26c-6-5-12-6-19-6s-13 1-19 6z"/><path class="a" d="M46 24c-2-8 3-13 9-13-1 4 0 8-1 13z"/>`,
  r: '<path class="m" d="M28 92l5-48h34l5 48z"/><path class="m" d="M24 46V25h12v8h8v-8h12v8h8v-8h12v21z"/><path class="d" d="M42 92V78a8 8 0 0 1 16 0v14z"/><path class="d" d="M46 62v-7a4 4 0 0 1 8 0v7z"/><path class="n" d="M50 25V6"/><path class="a" d="M50 6l18 6-18 7z"/><path class="n" d="M35 70h7M58 66h8M34 56h5"/>',
  n: '<path class="a" d="M44 22c16-8 38 8 36 36-1 12 1 20-4 28l-20-20z"/><path class="m" d="M30 92c-2-20 13-25 15-38-5 5-11 6-16 9-5 2-11-3-9-9 5-8 13-13 18-20l3-13 10 9c17 4 24 19 21 37-1 9-2 17 0 25z"/><path class="g" d="M37 27L27 3l17 19z"/><circle class="k" cx="42" cy="38" r="3.4"/><path class="n" d="M25 55l5-2"/>',
  b: `${robe}${face}<path class="b" d="M33 54c1 20 10 28 17 33 7-5 16-13 17-33-5 5-10 6-17 6s-12-1-17-6z"/>${eyes}<path class="m" d="M24 42c13-6 17-22 30-36 0 14 9 27 22 36-15 7-37 7-52 0z"/><path class="g" d="M51 23l2 5 5 .500-4 3.500 1.500 5-4.500-3-4.500 3 1.500-5-4-3.500 5-.500z"/>`,
  q: `<path class="a" d="M27 78c-1-34 4-50 23-50s24 16 23 50c-14 6-32 6-46 0z"/>${robe}${face}${eyes}${smile}<path class="g" d="M31 38L23 14l14 10L50 7l13 17 14-10-8 24c-12-4-26-4-38 0z"/><circle class="j" cx="50" cy="28" r="3.6"/><circle class="j" cx="38" cy="31" r="2.4"/><circle class="j" cx="62" cy="31" r="2.4"/>`,
  k: `${robe}${face}<path class="b" d="M32 50c-1 20 9 29 18 29s19-9 18-29c-4 6-8 8-12 6-4-1-8-1-12 0-4 2-8 0-12-6z"/>${eyes}<path class="g" d="M30 41V22c8-5 14-1 20 5 6-6 12-10 20-5v19c-13-4-27-4-40 0z"/><path class="g" d="M46.500 25v-7H40v-7h6.500V4h7v7H60v7h-6.500v7z"/><circle class="j" cx="50" cy="34" r="3"/><circle class="j" cx="38" cy="35" r="2.300"/><circle class="j" cx="62" cy="35" r="2.300"/>`,
};
const fabel = (t, w, f) => { const o = w ? "#4a2c1a" : "#f1ecff", c = { m: f ?? `url(#${w ? "fw" : "fb"})`, a: w ? "#e0705a" : "#a04fc4", h: w ? "#ffe0c2" : "#9fb4ea", b: w ? "#ffffff" : "#5e6fb8", g: "url(#gold)", j: w ? "#c22a4e" : "#37d0b4", d: w ? "#7a4a2a" : "#0f0d2c", k: w ? "#4a2c1a" : "#fff", };
  return `<g stroke="${o}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round">${F[t].replace(/class="(\w)"/g, (_, x) => x === "n" ? 'fill="none"' : x === "e" ? `fill="${w ? "#4a2c1a" : "#14123a"}" stroke="none"` : `fill="${c[x]}"`)}</g>`; };


// ---- Gedrechselte Figuren mit raeumlicher Wirkung: Farbe unten, Licht und Maserung als durchsichtige Lagen darueber ----
const lay = (id, stops, kind = "linear") => `<${kind}Gradient id="${id}" ${kind === "radial" ? 'cx=".36" cy=".3" r=".75"' : ""}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</${kind}Gradient>`;
DEFS2 += lay("li-s", [[0, "#000", .34], [.16, "#000", .06], [.3, "#fff", .5], [.44, "#fff", .06], [.7, "#000", .16], [.93, "#000", .5], [1, "#000", .32]])
  + lay("li-m", [[0, "#000", .5], [.1, "#fff", .25], [.2, "#000", .22], [.31, "#fff", .92], [.42, "#fff", .1], [.58, "#000", .42], [.76, "#fff", .32], [.88, "#000", .5], [1, "#000", .2]])
  + lay("li-g", [[0, "#fff", .75], [.12, "#fff", .1], [.26, "#fff", .7], [.36, "#fff", .05], [.7, "#000", .18], [.9, "#fff", .3], [1, "#fff", .7]])
  + lay("ku-s", [[0, "#fff", .85], [.25, "#fff", .2], [.6, "#000", .12], [1, "#000", .58]], "radial") + lay("ku-m", [[0, "#fff", 1], [.22, "#fff", .25], [.5, "#000", .3], [.75, "#fff", .15], [1, "#000", .65]], "radial") + lay("ku-g", [[0, "#fff", 1], [.2, "#fff", .15], [.7, "#fff", .05], [1, "#fff", .7]], "radial")
  + `<pattern id="ad-w" width="46" height="58" patternUnits="userSpaceOnUse"><path d="M-2 12C10 16 12 28 24 30s16 14 26 12M8-2c2 12 14 14 18 26M-2 46c12-4 18 6 28 14M34 60c-2-10 8-14 14-16" fill="none" stroke="#6f7480" stroke-width=".9" opacity=".6"/><path d="M12 17c6 4 6 14 2 22M30 31c-2 8 4 12 2 20" fill="none" stroke="#b18a4a" stroke-width=".6" opacity=".7"/></pattern>`
  + `<pattern id="ad-b" width="46" height="58" patternUnits="userSpaceOnUse"><path d="M-2 12C10 16 12 28 24 30s16 14 26 12M8-2c2 12 14 14 18 26M-2 46c12-4 18 6 28 14M34 60c-2-10 8-14 14-16" fill="none" stroke="#e9dcc2" stroke-width=".8" opacity=".55"/><path d="M12 17c6 4 6 14 2 22M30 31c-2 8 4 12 2 20" fill="none" stroke="#d9a441" stroke-width=".8" opacity=".8"/></pattern>`
  + `<pattern id="ma" width="22" height="70" patternUnits="userSpaceOnUse"><path d="M2-2c3 20-2 40 1 74M7-2c-2 24 4 34 1 74M12-2c4 16 2 26-1 40s2 22 1 34M17-2c-2 20 3 44 0 74M20-2c1 24-2 40 1 74" fill="none" stroke="#2a1206" stroke-width=".9" opacity=".34"/></pattern>`;
const O = (n) => Math.round(n * 100) / 100;
// Werkstoff: b Grundfarbe, l Licht (s seidig, m Metall, g Glas), t Muster, r Randlinie, a Schmuckfarbe
function turner(M) {
  const out = [], rim = [];
  const skin = (d, l, base, light = M.l) => { rim.push(d); const flat = base === M.a ? "m" : light; out.push(`<path d="${d}" fill="${base}" ${M.o && base !== M.a ? `fill-opacity="${M.o}"` : ""} stroke="${M.r}" stroke-width="${M.rw ?? 1}"/>${M.t && base === M.b ? `<path d="${d}" fill="url(#${M.t})"/>` : ""}<path d="${d}" fill="url(#${l}-${flat})"/>`); };
  const api = {
    // Drehkoerper von Hoehe a (Radius ra) bis b (Radius rb), Taille ueber c = [Radius, Lage 0..1]
    seg(a, ra, b, rb, c, base = M.b) { const e = .17, y = a + (b - a) * (c?.[1] ?? .5), r = c?.[0] ?? (ra + rb) / 2;
      skin(`M${O(50 - ra)} ${a}Q${O(50 - r)} ${O(y)} ${O(50 - rb)} ${b}A${rb} ${O(rb * e)} 0 0 0 ${O(50 + rb)} ${b}Q${O(50 + r)} ${O(y)} ${O(50 + ra)} ${a}A${ra} ${O(ra * e)} 0 0 0 ${O(50 - ra)} ${a}z`, "li", base);
      out.push(`<ellipse cx="50" cy="${a}" rx="${ra}" ry="${O(ra * e)}" fill="${base}" ${M.o && base !== M.a ? `fill-opacity="${M.o}"` : ""} stroke="${M.r}" stroke-width=".8"/><ellipse cx="50" cy="${a}" rx="${ra}" ry="${O(ra * e)}" fill="#fff" opacity="${M.dark ? .16 : .38}"/>`); return api; },
    ball(x, y, r, base = M.b) { skin(`M${O(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`, "ku", base); return api; },
    form(d, base = M.b) { skin(d, "li", base); return api; },
    raw(x) { out.push(x); return api; },
    end: () => `${M.dark ? `<path d="${rim.join("")}" fill="none" stroke="#efe6f4" stroke-width="4" stroke-linejoin="round"/>` : ""}<g stroke-linejoin="round" stroke-linecap="round">${out.join("")}</g>`,
  };
  return api;
}
const HORSE = "M34 75C33 61 44 56 48 45C44 48 40 49 36 49C33 54 27 56 24 52C20 49 21 44 24 40C29 34 33 29 35 22L36 8C41 11 44 14 45 18C61 18 72 32 71 52C71 62 67 68 67 75z";
const MANE = "M45 18C62 17 76 33 73 56C73 65 70 70 69 75L59 75C67 57 63 36 43 25z";
const horse = (T, M) => T.form(HORSE).form(MANE, M.a).raw(`<path d="M55 24c-1 3-3 4-5 4M62 31c-2 3-4 4-7 4M67 40c-3 3-5 3-8 3M69 50c-3 2-5 2-8 2M69 60c-3 1-5 1-8 0M36 8c1 5 1 9 0 14" fill="none" stroke="${M.r}" stroke-width="1.3"/><path d="M36 49c4 0 9-3 11-8M24 48c3 1 5 0 7-2" fill="none" stroke="${M.dark ? M.a : M.r}" stroke-width="1.5"/><path d="M36 31c3-3 7-3 9 0-3 3-7 3-9 0z" fill="${M.dark ? "#fff" : "#1d1218"}"/><circle cx="40.500" cy="31" r="1.500" fill="${M.dark ? "#111" : "#fff"}"/><path d="M26 43c1-1 2-1 3 0" fill="none" stroke="${M.dark ? "#fff" : "#1d1218"}" stroke-width="1.800"/>`);
const cross = (y) => `M47 ${y + 16}L47.500 ${y + 9}L41 ${y + 9.5}L41 ${y + 3.5}L47.500 ${y + 4}L47 ${y - 2}L53 ${y - 2}L52.500 ${y + 4}L59 ${y + 3.5}L59 ${y + 9.5}L52.500 ${y + 9}L53 ${y + 16}z`;
function turned(t, M) {
  const T = turner(M).seg(84, 30, 90, 31).seg(81.5, 27, 84, 28, null, M.a).seg(75, 21, 81.5, 26, [25, .4]);
  if (t === "p") T.seg(46, 7, 75, 18, [7.5, .62]).seg(43, 12, 46, 11, null, M.a).ball(50, 31.5, 12.5);
  if (t === "b") T.seg(43, 7, 75, 18, [7.5, .62]).seg(40, 13, 43, 12, null, M.a).form("M50 11C61 19 66 29 62 36C60 40 40 40 38 36C34 29 39 19 50 11z").raw(`<path d="M53 17L46 29" stroke="${M.dark ? M.a : M.r}" stroke-width="3"/>`).ball(50, 9.500, 4, M.a);
  if (t === "r") T.seg(40, 14, 75, 20, [14, .6]).seg(37, 20, 40, 18, null, M.a).form("M29 17A21 3.600 0 0 0 71 17L70 36A20 3.400 0 0 1 30 36z").raw(`<ellipse cx="50" cy="17" rx="21" ry="3.800" fill="#000" opacity=".55"/>`).form("M28.500 17V10C31 12 34 12.500 37 13V20C34 19.500 31 19 28.500 17zM44 20.500V13.600C48 14 52 14 56 13.600V20.500C52 21 48 21 44 20.500zM63 20V13C66 12.500 69 12 71.500 10V17C69 19 66 19.500 63 20z");
  if (t === "q") T.seg(41, 8, 75, 19, [8, .62]).seg(38, 15, 41, 13, null, M.a).form("M38 37C35 30 31 25 26 16L36 24L40 12L47 23L50 10L53 23L60 12L64 24L74 16C69 25 65 30 62 37C56 40 44 40 38 37z").ball(26, 15, 3, M.a).ball(40, 11, 3, M.a).ball(60, 11, 3, M.a).ball(74, 15, 3, M.a).ball(50, 8.500, 3.800, M.a);
  if (t === "k") T.seg(43, 8, 75, 19, [8, .62]).seg(40, 15, 43, 13, null, M.a).form("M38 39C35 33 33 29 32 24C38 19 62 19 68 24C67 29 65 33 62 39C56 42 44 42 38 39z").form("M34 23C38 16 62 16 66 23C60 26 40 26 34 23z", M.a).form(cross(3), M.a);
  if (t === "n") horse(T, M);
  return T.end();
}
const mat = (light, dark) => (t, w, f) => turned(t, { ...(w ? light : { ...dark, dark: true }), ...(f && { b: f }) });
const marmor = mat({ b: "#f6f3ee", l: "s", t: "ad-w", r: "#6d6459", a: "#d6a544" }, { b: "#1d1b22", l: "s", t: "ad-b", r: "#050406", a: "#d6a544" });
const metall = mat({ b: "#e9b9a0", l: "m", r: "#7a4634", a: "#fff1e8" }, { b: "#3b4350", l: "m", r: "#0a0c10", a: "#b98a4a" });
const glas = mat({ b: "#d8f0f2", l: "g", o: .82, r: "#3f7f8c", a: "#f2d48c" }, { b: "#5b0f2c", l: "g", o: .9, r: "#23040f", a: "#e2b04e" });
const holz = mat({ b: "#e2b577", l: "s", t: "ma", r: "#5d3715", a: "#7a4320" }, { b: "#5a3019", l: "s", t: "ma", r: "#160903", a: "#d9a765" });

// ---- Skulptur: abstrakte, polierte Koerper wie aus einer modernen Galerie ----
function skulptur(t, w, f) {
  const M = w ? { b: f ?? "#eeeae4", l: "s", r: "#7b736a", a: "#c9793f" } : { b: f ?? "#23262d", l: "m", r: "#07080a", a: "#c9793f", dark: true }, T = turner(M).seg(87, 27, 90, 27, null, M.a);
  if (t === "p") T.seg(52, 3, 87, 22, [12, .5]).ball(50, 39, 14);
  if (t === "r") T.seg(24, 19, 87, 19).seg(44, 19.500, 48, 19.500, null, M.a).form("M31 24A19 3.300 0 0 0 47 27.200V11.500A19 3.300 0 0 1 31 8.500zM53 27.200A19 3.300 0 0 0 69 24V8.500A19 3.300 0 0 1 53 11.500z");
  if (t === "n") T.form("M33 87C52 76 58 60 50 48C42 52 32 54 22 50C28 34 40 14 60 10C56 15 55 19 56 22C76 34 80 64 67 87A17 3 0 0 1 33 87z").ball(43, 36, 3.500, M.a);
  if (t === "b") T.form("M50 7C66 24 70 46 63 87A13 2.400 0 0 1 37 87C30 46 34 24 50 7z").raw(`<path d="M36 47L62 25" stroke="${M.a}" stroke-width="4.500"/><path d="M36 50L62 28" stroke="#000" stroke-width="1" opacity=".4"/>`);
  if (t === "q") T.seg(48, 4, 87, 23, [9, .6]).raw(`<circle cx="50" cy="29" r="19" fill="none" stroke="${M.dark ? "#efe6f4" : M.r}" stroke-width="9"/><circle cx="50" cy="29" r="19" fill="none" stroke="${M.a}" stroke-width="6.500"/><path d="M36 18a18 18 0 0 1 14-7" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>`).ball(50, 29, 10);
  if (t === "k") T.seg(44, 7, 87, 23, [9, .6]).form("M42 46V33H27V19H42V6H58V19H73V33H58V46A8 1.500 0 0 1 42 46z").ball(50, 26, 5, M.a);
  return T.end();
}

// ---- Gemeinsames fuer Art deco und Gotik: m Koerper, g Metall, n Metalllinie, v Glas, d Tiefe ----
const orn = (src, c, dark) => `${dark ? `<g fill="none" stroke="#efe6f4" stroke-width="5" stroke-linejoin="round">${src.replace(/<[^>]*class="[nvdhs]"[^>]*>/g, "").replace(/class="\w"/g, "")}</g>` : ""}<g stroke="${c.o}" stroke-width="1.600" stroke-linejoin="round" stroke-linecap="round">${src.replace(/class="(\w)"/g, (_, x) => x === "n" ? `fill="none" stroke="${c.n}" stroke-width="1.700"` : x === "h" ? 'fill="url(#li-s)" stroke="none"' : x === "s" ? 'fill="#fff" stroke="none" opacity=".35"' : `fill="${c[x]}"`)}</g>`;
const both = (d) => `<path class="m" d="${d}"/><path class="h" d="${d}"/>`;
const ab = `${both("M19 91V85H81V91z")}${both("M26 85V79H74V85z")}<path class="n" d="M23 88H77M30 82H70"/>`;
const A = {
  p: `${both("M37 79L44 46H56L63 79z")}<path class="g" d="M39 46V42H61V46z"/>${both("M34 42A16 16 0 0 1 66 42z")}<path class="n" d="M50 42V27M50 42L42 29M50 42L58 29M50 42L36.500 34M50 42L63.500 34M50 50V75M45.500 54L43 75M54.500 54L57 75"/><path class="g" d="M46.500 26L50 18L53.500 26z"/>`,
  r: `${both("M32 79V38H68V79z")}<path class="g" d="M29 38V33H71V38z"/>${both("M27 33V15H37V22H43V11H57V22H63V15H73V33z")}<path class="n" d="M32 19V29M50 15V29M68 19V29M38 43V75M44 48V75M50 43V75M56 48V75M62 43V75"/>`,
  n: `${both("M31 79L35 68L49 48L37 54L25 53L20 45L32 28L35 8L45 18L60 22L70 36L73 56L68 79z")}<path class="g" d="M45 18L60 22L70 36L73 56L68 79H60L64 57L60 40L52 29L42 25z"/><path class="d" d="M33 34L43 32L38 38z"/><path class="n" d="M52 24L49 28M61 30L56 34M68 41L61 43M71 52L63 53M70 64L63 63M27 48L32 46M41 73L51 58L54 44"/>`,
  b: `${both("M37 79L42 45H58L63 79z")}<path class="g" d="M37 45V41H63V45z"/>${both("M40 41L36 30L50 6L64 30L60 41z")}<path class="n" d="M50 12V37M42 30L50 20L58 30M44 36L50 28L56 36M43 73L50 64L57 73M44.500 63L50 55L55.500 63"/><path class="g" d="M47.500 11L50 3L52.500 11z"/>`,
  q: `${both("M36 79L43 50H57L64 79z")}<path class="g" d="M37 50V46H63V50z"/>${both("M39 46L18 28L29 29L25 13L37 23L41 8L50 21L59 8L63 23L75 13L71 29L82 28L61 46z")}<path class="n" d="M50 44V25M47 44L41.500 16M53 44L58.500 16M44 44L30 21M56 44L70 21M41 44L27 32M59 44L73 32M50 54V75M46 56L43 75M54 56L57 75"/><path class="g" d="M36 46A14 14 0 0 1 64 46z"/><path class="v" d="M44 46A6 6 0 0 1 56 46z"/>`,
  k: `${both("M36 79L42 50H58L64 79z")}<path class="g" d="M35 50V46H65V50z"/>${both("M33 46L28 27H36V22H42V18H58V22H64V27H72L67 46z")}<path class="n" d="M36 42L33 31M42 42L40 27M50 42V23M58 42L60 27M64 42L67 31M50 54V75M46 56L43 75M54 56L57 75"/><path class="g" d="M47 18L48.500 12H41L43 5.500H48.500L47 1H53L51.500 5.500H57L59 12H51.500L53 18z"/>`,
};
const deco = (t, w, f) => orn(ab + A[t], w ? { m: f ?? "#f8f0de", g: "#d9a441", n: "#b27d22", v: "#1f6f6b", d: "#3a2a12", o: "#4a3616" } : { m: f ?? "#171a22", g: "#d9a441", n: "#e6bd66", v: "#2fb3a6", d: "#ffe9b8", o: "#05060a" }, !w);

const win = (x, y, b, h) => `<path class="v" d="M${x - b} ${y + h}V${y + b}Q${x - b} ${y - b * .2} ${x} ${y - b * 1.3}Q${x + b} ${y - b * .2} ${x + b} ${y + b}V${y + h}z"/><path class="n" d="M${x} ${y - b * .6}V${y + h}M${x - b} ${y + b + 1}H${x + b}"/>`;
const rose = (x, y, r) => `<circle class="v" cx="${x}" cy="${y}" r="${r}"/><path class="n" d="${[0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3; return `M${x} ${y}L${O(x + r * Math.cos(a))} ${O(y + r * Math.sin(a))}`; }).join("")}"/><circle class="n" cx="${x}" cy="${y}" r="${O(r * .45)}"/><circle class="n" cx="${x}" cy="${y}" r="${r}"/>`;
const lily = (x, y) => `<path class="g" d="M${x} ${y - 7}C${x + 3} ${y - 4} ${x + 2} ${y - 2} ${x + 1} ${y}C${x + 3} ${y - 3} ${x + 6} ${y - 2} ${x + 5} ${y + 1}L${x + 2} ${y + 2}V${y + 4}H${x - 2}V${y + 2}L${x - 5} ${y + 1}C${x - 6} ${y - 2} ${x - 3} ${y - 3} ${x - 1} ${y}C${x - 2} ${y - 2} ${x - 3} ${y - 4} ${x} ${y - 7}z"/>`;
const gb = `${both("M20 91V86H80V91z")}${both("M25 86L28 79H72L75 86z")}`;
const G = {
  p: `${both("M34 79V54C34 44 44 40 50 28C56 40 66 44 66 54V79z")}${win(50, 55, 8, 22)}${lily(50, 25)}`,
  r: `${both("M31 79V38H69V79z")}${both("M26 38L29 33V23L32.500 15L36 23V29H43V23L50 11L57 23V29H64V23L67.500 15L71 23V33L74 38z")}<path class="n" d="M30 38H70M50 19V27"/>${win(41, 50, 5.5, 24)}${win(59, 50, 5.5, 24)}`,
  n: `${both(HORSE.replace("M34 75", "M32 79").replace("67 75z", "69 79z"))}<path class="g" d="M36 22L33 30L25 40L30 44L38 37L46 24z"/><path class="g" d="M44 17C61 17 74 32 73 54C73 64 71 72 70 79H61C66 62 65 38 43 25z"/><path class="v" d="M36 32c3-2 6-2 8 0-2 3-6 3-8 0z"/><path class="n" d="M53 22l-3 6M62 29l-6 5M68 38l-7 4M71 49l-7 2M71 60l-7 0M69 71l-7-1M40 79C41 66 50 62 54 50"/><path class="v" d="M46 77V70Q46 65 50 62Q54 65 54 70V77z"/>`,
  b: `${both("M36 79V46L50 8L64 46V79z")}<path class="g" d="M36 47l-5-2 7-4zM40 36l-5-2 7-4zM44 25l-5-2 7-4zM64 47l5-2-7-4zM60 36l5-2-7-4zM56 25l5-2-7-4z"/>${rose(50, 43, 7)}${win(50, 62, 6.5, 15)}${lily(50, 9)}`,
  q: `${both("M35 79V60C35 53 41 52 43 48H57C59 52 65 53 65 60V79z")}${win(50, 62, 7, 15)}<path class="g" d="M31 31L20 15L33 21L38 7L46 17L50 4L54 17L62 7L67 21L80 15L69 31z"/>${both("M50 14A19 19 0 1 1 49.900 14z")}${rose(50, 33, 14)}`,
  k: `${both("M26 79V42L31 27L36 42V79zM64 79V42L69 27L74 42V79z")}${both("M35 79V37L50 17L65 37V79z")}<path class="g" d="M29.500 28L31 21L32.500 28zM67.500 28L69 21L70.500 28z"/>${rose(50, 40, 8)}${win(50, 59, 7.500, 18)}<path class="n" d="M31 47V73M69 47V73M36 53H64"/><path class="g" d="M48 20V13H41V7H48V1H52V7H59V13H52V20z"/>`,
};
const gotik = (t, w, f) => orn(gb + G[t], w ? { m: f ?? "#efe7d8", g: "#c99a45", n: "#6b5436", v: "#a3203f", o: "#4b3b28" } : { m: f ?? "#2a2733", g: "#a9afc4", n: "#14111b", v: "#f2a93b", o: "#0b0910" }, !w);

// ---- Muenzen: gepraegte runde Spielsteine ----
const coin = (w, f, inner) => `<circle cx="50" cy="53" r="43" fill="#000" opacity=".25"/><circle cx="50" cy="50" r="43" fill="${f ?? `url(#${w ? "pw" : "pb"})`}" stroke="${w ? "#6b4a22" : "#efe2f7"}" stroke-width="3"/><circle cx="50" cy="50" r="36" fill="none" stroke="url(#${w ? "gold" : "silber"})" stroke-width="3.500" stroke-dasharray="2 4.300"/>${inner}`;

const host = document.createElement("div"); host.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}${DEFS2}</defs></svg>`; document.body.prepend(host.firstChild);

export const SETS = {
  palast: { name: "Palast", draw: palast },
  marmor: { name: "Marmor und Gold", draw: marmor },
  deco: { name: "Art déco", draw: deco },
  gotik: { name: "Gotik", draw: gotik },
  metall: { name: "Roségold und Stahl", draw: metall },
  glas: { name: "Kristallglas und Rubin", draw: glas },
  skulptur: { name: "Skulptur", draw: skulptur },
  holz: { name: "Edelholz", draw: holz },
  muenzen: { name: "Münzen", draw: (t, w, f) => coin(w, f, `<g transform="translate(20 18) scale(.6)">${line(t, w ? "#6b3f16" : "#f3e6ff", w ? "#6b3f16" : "#f3e6ff", 2).replaceAll(`fill="${w ? "#6b3f16" : "#f3e6ff"}" stroke="none"`, `fill="${w ? "#fff" : "#2a1733"}" stroke="none"`).replaceAll(`stroke="${w ? "#6b3f16" : "#f3e6ff"}" stroke-width="4"`, `stroke="${w ? "#f3dfb4" : "#38233f"}" stroke-width="5"`)}</g>`) },
  kristall: { name: "Kristall", draw: kristall },
  neon: { name: "Neon", draw: (t, w, f) => { const c = f ?? (w ? "#7df9ff" : "#ff5fb8"); return `<g opacity=".45">${line(t, "none", c, 9)}</g>${line(t, f ? "#14121c" : w ? "#0c3b47" : "#3d0a2a", c, 3)}`; } },
  fabel: { name: "Fabelreich", draw: fabel },
  klar: { name: "Klar", draw: (t, w, f) => w ? line(t, f ?? "#fffaf3", "#3a2433", 4) : line(t, f ?? "#35202f", "#f6dfe9", 2.5) },
};
let current = localStorage.getItem("pam-pieces"); if (!Object.hasOwn(SETS, current ?? "")) current = "palast";
export const pieceSet = () => current;
export const setPieces = (id) => { current = id; localStorage.setItem("pam-pieces", id); };
export const piece = (type, color, set = current) => { const f = look[color]; return `<svg viewBox="0 0 100 100" aria-hidden="true">${SETS[set].draw(type, f ? bright(f) > 0.42 : color === "w", f)}</svg>`; };
