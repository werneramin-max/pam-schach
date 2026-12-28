// Eigener, schlichter Figurensatz fuer Pam Schach.
const base = '<rect x="22" y="80" width="56" height="11" rx="5"/>';
const S = {
  p: '<path d="M35 80C38 66 45 62 45 48h10c0 14 7 18 10 32z"/><circle cx="50" cy="36" r="15"/>',
  r: '<path d="M32 80l4-36h28l4 36z"/><path d="M27 20h11v9h7v-9h10v9h7v-9h11v20l-7 6H34l-7-6z"/>',
  n: '<path d="M33 80c-1-17 14-21 15-34l-16 9-9-9 15-20 4-13 11 9c22 6 27 32 18 58z"/><circle class="i" cx="46" cy="33" r="3.5"/>',
  b: '<path d="M35 80l7-22h16l7 22z"/><path d="M50 18c17 14 20 28 10 41H40c-10-13-7-27 10-41z"/><circle cx="50" cy="15" r="5"/><path class="l" d="M50 33v16M42 41h16"/>',
  q: '<path d="M33 80l-13-45 16 14 5-25 9 22 9-22 5 25 16-14-13 45z"/><circle cx="20" cy="31" r="5"/><circle cx="41" cy="20" r="5"/><circle cx="59" cy="20" r="5"/><circle cx="80" cy="31" r="5"/><path class="l" d="M35 69h30"/>',
  k: '<path d="M33 80C14 58 24 38 42 42l8 8 8-8c18-4 28 16 9 38z"/><path d="M46 44V28h-9v-8h9v-9h8v9h9v8h-9v16l-4 5z"/><path class="l" d="M35 69h30"/>',
};
export const piece = (type, color) => {
  const [f, s] = color === "w" ? ["#fffaf3", "#3a2433"] : ["#35202f", "#f6dfe9"];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${f}" stroke="${s}" stroke-width="${color === "w" ? 4 : 2.5}" stroke-linejoin="round" stroke-linecap="round">${(S[type] + base).replaceAll('class="i"', `fill="${s}" stroke="none"`).replaceAll('class="l"', `fill="none" stroke="${s}" stroke-width="4"`)}</g></svg>`;
};
