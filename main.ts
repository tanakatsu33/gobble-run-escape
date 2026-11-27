// Node 22 hand-in: copy only the static game and supplied captures.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, canonicalJson } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
if (output === root || output.startsWith(join(root, 'game') + '/') || output === join(root, 'game')) {
  throw new Error('Choose an output directory separate from the source game.');
}
mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  console.log('Static game and screenshot dossier ready.');
} catch (error) {
  // The unmodified kit requires a cover. A source-only preview is deliberately
  // labelled incomplete, never passed off as a submission-ready dossier.
  if (!(error instanceof DossierError) || error.message !== 'buildDossier: screenshots/ holds no image: the first is the cover') throw error;
  writeFileSync(join(output, 'dossier.json'), canonicalJson({
    schema: 'gobble-run/preview/v1',
    status: 'awaiting-screenshots',
    message: 'Add the four captures listed in shots.json to screenshots/ and rebuild for the official makefun/dossier/v1 dossier.',
  }));
  console.warn('Preview build OK; official dossier awaits real screenshots. No screenshots were generated.');
}
