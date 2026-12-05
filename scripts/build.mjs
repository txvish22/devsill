import { build } from 'esbuild';
import { writeFile, readFile, copyFile } from 'node:fs/promises';
const previous = JSON.parse(await readFile('docs/research-catalogue.json', 'utf8'));
const additions = JSON.parse(await readFile('docs/github-extensions-0.4.json', 'utf8'));
const entries = [...previous, ...additions];
const distinct = new Set();
await writeFile('media/extensions.json', JSON.stringify(entries.filter(row => row.evidence !== 'Seed only').filter(row => {
  const key = row.marketplaceId?.toLowerCase() ?? row.repository.toLowerCase();
  if (distinct.has(key)) return false;
  distinct.add(key);
  return true;
}).map(({ name, repository, marketplaceId, declaredLicense, functionality, category, publisherCredit, addedIn }) => ({
  name, repository, marketplaceId, declaredLicense: typeof declaredLicense === 'string' ? declaredLicense : null, functionality, category, publisherCredit, addedIn,
}))));
const result = await build({ metafile: true, entryPoints: { extension: 'src/extension.ts', worker: 'src/modules/worker.ts' }, outdir: 'dist', bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'], legalComments: 'linked' });

await writeFile('dist/bundle-metadata.json', JSON.stringify(result.metafile));
await copyFile('node_modules/@astral-sh/ruff-wasm-nodejs/ruff_wasm_bg.wasm', 'dist/ruff_wasm_bg.wasm');
