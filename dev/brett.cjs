// Playwright fuer die Tests im Stil "Brett zuerst". Ohne Eintrag startet die App im Café, das prueft e2e-style.cjs.
const pw = require("playwright"), chromium = { launch: async (o) => { const b = await pw.chromium.launch(o), make = b.newContext.bind(b); b.newContext = async (x) => { const c = await make(x); await c.addInitScript(() => { if (!localStorage.getItem("pam-stil")) localStorage.setItem("pam-stil", "brett"); }); return c; }; return b; } };
module.exports = { ...pw, devices: pw.devices, chromium };
