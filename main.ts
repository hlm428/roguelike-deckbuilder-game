// THE LAST SIGNAL — signal-frequency roguelike deckbuilder (Node 22, stdlib only).
// Chain same-frequency cards, read exact enemy intents, reach the Choir Engine.
// Copies game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR outside the
// grader) and writes dossier.json with the vendored make.fun library.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exit(1);
}
console.log('dossier.json written to ' + out);

function refusalReport(root: string, gameDir: string, caps: DossierCaps, err: InstanceType<typeof DossierError>): string {
  const lines: string[] = ['buildDossier refused: ' + err.message];
  const gameRoot = join(root, gameDir);
  let files = 0;
  let bytes = 0;
  const walk = (dir: string, rel: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      const relPath = rel ? rel + '/' + name : name;
      const st = lstatSync(full);
      files += 1;
      if (Buffer.byteLength(relPath, 'utf8') > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        lines.push('path too long: ' + relPath);
      }
      if (st.isDirectory()) walk(full, relPath);
      else bytes += st.size;
    }
  };
  if (existsSync(gameRoot)) walk(gameRoot, '');
  lines.push('game entries: ' + files + ' / ' + caps.game_max_files);
  lines.push('game bytes: ' + bytes + ' / ' + caps.game_max_bytes);
  const indexPath = join(gameRoot, 'index.html');
  if (existsSync(indexPath)) {
    const fd = openSync(indexPath, 'r');
    const buf = Buffer.alloc(16);
    const n = readSync(fd, buf, 0, 16, 0);
    closeSync(fd);
    lines.push('index.html starts: ' + buf.subarray(0, n).toString('utf8').replace(/\s+/g, ' '));
    lines.push('index.html cap: ' + INDEX_HTML_MAX_BYTES);
  } else {
    lines.push('index.html missing');
  }
  lines.push('dossier cap: ' + DOSSIER_MAX_BYTES + ', max images: ' + DOSSIER_MAX_IMAGES);
  return lines.join('\n');
}
