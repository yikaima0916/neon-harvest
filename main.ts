import { cpSync, lstatSync, mkdirSync, openSync, closeSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const caps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function refusalReport(folder: string, error: DossierError): string {
  const problems: string[] = [];
  const gameRoot = join(folder, 'game');
  let entries = 0;
  let bytes = 0;
  function inspect(directory: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      const name = relative(gameRoot, file);
      const length = Buffer.byteLength(name);
      entries++;
      if (length > caps.game_path_max_bytes) problems.push(`game/${name} has a ${length}-byte path`);
      if (entry.isDirectory()) inspect(file);
      else if (entry.isFile()) bytes += lstatSync(file).size;
      else problems.push(`game/${name} requires a regular file or directory`);
    }
  }
  try {
    inspect(gameRoot);
    if (entries > caps.game_max_files) problems.push(`game/ has ${entries} entries, limit ${caps.game_max_files}`);
    if (bytes > caps.game_max_bytes) problems.push(`game/ uses ${bytes} bytes, limit ${caps.game_max_bytes}`);
    const index = lstatSync(join(gameRoot, 'index.html'), { throwIfNoEntry: false });
    if (!index?.isFile()) problems.push('game/index.html must be a regular file');
    else if (index.size > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html uses ${index.size} bytes, limit ${INDEX_HTML_MAX_BYTES}`);

    const shotRoot = join(folder, 'screenshots');
    const images = readdirSync(shotRoot, { withFileTypes: true })
      .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
      .map(entry => entry.name).sort();
    if (images.length < 3 || images.length > caps.screenshots.max) {
      problems.push(`screenshots/ has ${images.length} images, expected 3 or 4`);
    }
    for (const image of images) {
      const path = join(shotRoot, image);
      const size = lstatSync(path).size;
      if (!/^[\w][\w.-]{0,127}$/.test(image)) problems.push(`screenshots/${image} has an invalid name`);
      if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${image} uses ${size} bytes, limit ${caps.screenshots.max_bytes}`);
      const header = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, header);
      } finally {
        closeSync(fd);
      }
      const png = header.toString('hex') === '89504e470d0a1a0a';
      if (!png && header.readUIntBE(0, 3) !== 0xffd8ff) problems.push(`screenshots/${image} requires a PNG or JPEG header`);
    }
  } catch (diagnosticError) {
    problems.push(String(diagnosticError));
  }
  return ['Dossier refused by make.fun:', error.message, ...problems].join('\n');
}

mkdirSync(output, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const source = join(repository, name);
  const destination = join(output, name);
  mkdirSync(destination, { recursive: true });
  if (lstatSync(source, { throwIfNoEntry: false })?.isDirectory()) {
    cpSync(source, destination, { recursive: true, verbatimSymlinks: true });
  }
}

try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(refusalReport(output, error));
  process.exitCode = 1;
}
