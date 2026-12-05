import { build } from 'esbuild';
import { writeFile, readFile } from 'node:fs/promises';
const entries = JSON.parse(await readFile('docs/research-catalogue.json', 'utf8'));
const distinct = new Set();
await writeFile('media/extensions.json', JSON.stringify(entries.filter(row => row.evidence !== 'Seed only').filter(row => {
  const key = row.marketplaceId?.toLowerCase() ?? row.repository.toLowerCase();
  if (distinct.has(key)) return false;
  distinct.add(key);
  return true;
}).map(({ name, repository, marketplaceId, declaredLicense, functionality, category }) => ({
  name, repository, marketplaceId, declaredLicense: typeof declaredLicense === 'string' ? declaredLicense : null, functionality, category,
}))));
const result = await build({ metafile: true, entryPoints: { extension: 'src/extension.ts', worker: 'src/modules/worker.ts' }, outdir: 'dist', bundle: true, platform: 'node', format: 'cjs', target: 'node20', external: ['vscode'], legalComments: 'linked' });

await writeFile('dist/bundle-metadata.json', JSON.stringify(result.metafile));
