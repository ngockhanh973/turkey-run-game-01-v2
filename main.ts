// Oven Break: Second Helping — the hand-in program. Node 22, stdlib only.
// All it does is move files: game/ and screenshots/ go into the output
// folder, and the vendored make.fun library writes /output/dossier.json
// from them. Nothing is generated, downloaded or rewritten at grade time —
// the game ships finished in this repo, and this program is only the courier.
// Try it outside the grader:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Two runs in a row have to produce byte-identical outputs.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url)); // where this file lives
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Caps from the kit's competition.yaml gate section: the dossier text is at
// most 160 KiB; at most 4 screenshots of 256 KiB each; game/ holds at most
// 993 files and 48 MiB, and no path inside it is longer than 1000 bytes.
const TEXT_CAP_BYTES = 163840;
const SHOTS_CAP = 4;
const SHOT_CAP_BYTES = 262144;
const GAME_CAP_FILES = 993;
const GAME_CAP_BYTES = 50331648;
const GAME_PATH_CAP_BYTES = 1000;

// Walk a directory tree and count what is in it: how many files, how many
// bytes, and the longest relative path (the gate caps path length too).
// Iterative, with an explicit stack — no recursion to blow up on deep trees.
function measureGame(dir, root) {
  let count = 0;
  let size = 0;
  let longest = "";
  const stack = [dir];
  while (stack.length > 0) {
    const here = stack.pop();
    for (const entry of readdirSync(here, { withFileTypes: true })) {
      const p = join(here, entry.name);
      const rel = p.slice(root.length + 1);
      if (rel.length > longest.length) longest = rel;
      if (entry.isDirectory()) stack.push(p);
      else if (entry.isFile()) { count += 1; size += statSync(p).size; }
    }
  }
  return { files: count, bytes: size, longest };
}

const gameDir = join(repoRoot, "game");
const stats = measureGame(gameDir, gameDir);
if (stats.files > GAME_CAP_FILES) {
  throw new Error(`game/ holds ${stats.files} files, over the ${GAME_CAP_FILES} cap`);
}
if (stats.bytes > GAME_CAP_BYTES) {
  throw new Error(`game/ is ${stats.bytes} bytes, over the ${GAME_CAP_BYTES} cap`);
}
if (Buffer.byteLength(stats.longest, "utf8") > GAME_PATH_CAP_BYTES) {
  throw new Error(`game/ path ${stats.longest} is over the ${GAME_PATH_CAP_BYTES} byte cap`);
}

// The output folder, then the two trees that go into it.
mkdirSync(join(outDir, "screenshots"), { recursive: true });
cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
if (existsSync(join(repoRoot, "screenshots"))) {
  cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), { recursive: true });
}

const dossierText = buildDossier(outDir, { text_max_bytes: TEXT_CAP_BYTES, screenshots: { max: SHOTS_CAP, max_bytes: SHOT_CAP_BYTES }, game_max_files: GAME_CAP_FILES, game_max_bytes: GAME_CAP_BYTES, game_path_max_bytes: GAME_PATH_CAP_BYTES });
writeFileSync(join(outDir, "dossier.json"), dossierText);

// The hand-in is in place: the grader reads exactly these files, and the
// byte count below is the whole game tree, screenshots included in the dir.
console.log(`Second Helping handed in: game/ (${stats.files} files, ${stats.bytes} bytes) + screenshots/ -> ${outDir}`);
