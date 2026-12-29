// Nur zum Testen: startet die Funktion "coach" auf einem eigenen Port.
const serve = Deno.serve; Object.defineProperty(Deno, "serve", { value: (h: Deno.ServeHandler) => serve({ port: Number(Deno.env.get("PORT")) }, h) });
await import("../supabase/functions/coach/index.ts");
