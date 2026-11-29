import { readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../out/', import.meta.url));

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(path)));
    } else {
      files.push(relative(outDir, path).split(sep).join('/'));
    }
  }
  return files;
}

const files = (await listFiles(outDir))
  .filter(
    (file) =>
      file !== 'sw.js' &&
      file !== 'sw-manifest.json' &&
      !file.endsWith('.map') &&
      !file.split('/').some((part) => part.startsWith('.')),
  )
  .sort();

await writeFile(
  join(outDir, 'sw-manifest.json'),
  `${JSON.stringify({ files }, null, 2)}\n`,
);
