// Eigene Figurensaetze fuer Pam Schach. Jede Figur liegt auf einer Flaeche von 100 x 100.
const grad = (id, stops, x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const DEFS = grad("pw", [[0, "#fffdf6"], [.45, "#f7ead0"], [1, "#cfae78"]]) + grad("pb", [[0, "#6a4a78"], [.4, "#38233f"], [1, "#150b1b"]])
  + grad("gold", [[0, "#fbe7a1"], [.5, "#d9a441"], [1, "#94631b"]]) + grad("silber", [[0, "#ffffff"], [.5, "#b9bfd0"], [1, "#6d7390"]])
  + grad("kw", [[0, "#ffffff"], [1, "#a9dcec"]], 1, 1) + grad("kb", [[0, "#8658c9"], [1, "#2b1355"]], 1, 1)
  + grad("fw", [[0, "#fffaf0"], [1, "#f0cf8e"]], 0, 1) + grad("fb", [[0, "#4b4a92"], [1, "#1f1c4d"]], 0, 1);
const host = document.createElement("div"); host.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>`; document.body.prepend(host.firstChild);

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
const palast = (t, w) => { const m = w ? "gold" : "silber", o = w ? "#5b3a17" : "#0d0612", rim = w ? "" : `<g fill="none" stroke="#efe2f7" stroke-width="6" stroke-linejoin="round">${(P[t] + foot).replace(/<[^>]*class="[^"]*"[^>]*>/g, "")}</g>`;
  return `${rim}<g fill="url(#${w ? "pw" : "pb"})" stroke="${o}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${(P[t] + foot).replaceAll('class="t"', `fill="url(#${m})" stroke-width="1.6"`).replaceAll('class="g"', `fill="none" stroke="url(#${m})" stroke-width="3.4"`).replaceAll('class="j"', `fill="${w ? "#c22a4e" : "#37d0b4"}" stroke-width="1"`).replaceAll('class="s"', 'fill="#fff" stroke="none" opacity=".6"')}</g>`; };

// ---- Kristall: geschliffene Steine. [Umriss, Schatten, Licht, Kern] ----
const C = {
  p: ["50,32 63,44 58,58 66,79 75,91 25,91 34,79 42,58 37,44", "50,32 63,44 58,58 66,79 75,91 50,91 56,58", "50,32 37,44 44,58 50,45", "50,62 56,74 50,86 44,74"],
  r: ["25,19 38,19 38,28 45,28 45,19 55,19 55,28 62,28 62,19 75,19 71,44 66,51 70,78 79,91 21,91 30,78 34,51 29,44", "55,28 62,28 62,19 75,19 71,44 66,51 70,78 79,91 56,91 58,51 60,44", "25,19 38,19 38,28 40,44 29,44", "50,54 57,71 50,87 43,71"],
  n: ["41,10 51,20 67,27 79,50 72,78 79,91 23,91 32,78 49,50 32,57 21,46 38,26", "51,20 67,27 79,50 72,78 79,91 54,91 62,50", "38,26 51,20 45,38 32,57 21,46", "56,54 62,70 54,86 46,74"],
  b: ["50,8 67,35 60,53 68,78 77,91 23,91 32,78 40,53 33,35", "50,8 67,35 60,53 68,78 77,91 52,91 57,53 58,35", "50,8 33,35 42,48 45,30", "50,26 57,38 50,50 43,38"],
  q: ["14,25 34,41 37,13 50,36 63,13 66,41 86,25 71,62 68,78 77,91 23,91 32,78 29,62", "50,36 63,13 66,41 86,25 71,62 68,78 77,91 54,91 60,62", "14,25 34,41 37,13 42,50 29,62", "50,45 60,59 50,75 40,59"],
  k: ["45,5 55,5 55,13 63,13 63,22 55,22 55,31 73,28 84,43 71,62 68,78 77,91 23,91 32,78 29,62 16,43 27,28 45,31 45,22 37,22 37,13 45,13", "55,31 73,28 84,43 71,62 68,78 77,91 54,91 60,62", "45,31 27,28 16,43 29,62 40,50", "50,40 60,56 50,74 40,56"],
};
const kristall = (t, w) => { const [a, b, c, d] = C[t]; return `<g stroke-linejoin="round"><polygon points="${a}" fill="url(#${w ? "kw" : "kb"})" stroke="${w ? "#1d4d63" : "#f0e4ff"}" stroke-width="${w ? 3.4 : 2.6}"/><polygon points="${b}" fill="${w ? "#5fb2cf" : "#16082f"}" opacity=".55"/><polygon points="${c}" fill="#fff" opacity="${w ? .85 : .3}"/><polygon points="${d}" fill="${w ? "#2f9cc4" : "#d58cff"}" stroke="#fff" stroke-width="1.4" stroke-opacity=".7"/>${t === "n" ? `<circle cx="42" cy="33" r="3.4" fill="${w ? "#1d4d63" : "#fff"}"/>` : ""}</g>`; };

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
const fabel = (t, w) => { const o = w ? "#4a2c1a" : "#f1ecff", c = { m: `url(#${w ? "fw" : "fb"})`, a: w ? "#e0705a" : "#a04fc4", h: w ? "#ffe0c2" : "#9fb4ea", b: w ? "#ffffff" : "#5e6fb8", g: "url(#gold)", j: w ? "#c22a4e" : "#37d0b4", d: w ? "#7a4a2a" : "#0f0d2c", k: w ? "#4a2c1a" : "#fff", };
  return `<g stroke="${o}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round">${F[t].replace(/class="(\w)"/g, (_, x) => x === "n" ? 'fill="none"' : x === "e" ? `fill="${w ? "#4a2c1a" : "#14123a"}" stroke="none"` : `fill="${c[x]}"`)}</g>`; };

export const SETS = {
  palast: { name: "Palast", draw: palast },
  fabel: { name: "Fabelreich", draw: fabel },
  kristall: { name: "Kristall", draw: kristall },
  neon: { name: "Neon", draw: (t, w) => { const c = w ? "#7df9ff" : "#ff5fb8"; return `<g opacity=".45">${line(t, "none", c, 9)}</g>${line(t, w ? "#0c3b47" : "#3d0a2a", c, 3)}`; } },
  klar: { name: "Klar", draw: (t, w) => w ? line(t, "#fffaf3", "#3a2433", 4) : line(t, "#35202f", "#f6dfe9", 2.5) },
};
let current = localStorage.getItem("pam-pieces"); if (!SETS[current]) current = "palast";
export const pieceSet = () => current;
export const setPieces = (id) => { current = id; localStorage.setItem("pam-pieces", id); };
export const piece = (type, color, set = current) => `<svg viewBox="0 0 100 100" aria-hidden="true">${SETS[set].draw(type, color === "w")}</svg>`;
