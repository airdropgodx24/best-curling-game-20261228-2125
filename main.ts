// main.ts — hands Hammerfall Harbour in: copies game/ and screenshots/ to
// the output directory and writes dossier.json with the kit's own library,
// byte for byte as the grader rebuilds it. Runs twice, same bytes.
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(out, { recursive: true });
for (const part of ["game", "screenshots"]) {
  const from = join(root, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ beside main.ts`);
  cpSync(from, join(out, part), { recursive: true });
}
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(out, "dossier.json"), dossier);
console.log(`dossier.json written (${dossier.length} bytes)`);
