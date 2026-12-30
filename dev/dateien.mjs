// Schreibt site/dateien.json: alle Dateien, die fuer den Betrieb ohne Internet geladen werden. Laeuft auch beim Veroeffentlichen.
import { readdirSync, writeFileSync } from "node:fs";
const root = new URL("../site/", import.meta.url), skip = /(\.md|\.txt|\.LICENSE|dateien\.json|^sw\.js|^index\.html)$/;
const list = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.split("/site/").at(-1).replace(/^\/+/, "")).filter((f) => !skip.test(f)).sort();
writeFileSync(new URL("dateien.json", root), JSON.stringify(["", ...list]) + "\n"); console.log(list.length + 1, "Dateien");
