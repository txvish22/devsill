import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const metadata = JSON.parse(await readFile('dist/bundle-metadata.json', 'utf8'));
const dirs = new Set();
for (const output of Object.values(metadata.outputs)) {
  for (const [path, stats] of Object.entries(output.inputs)) {
    if (!stats.bytesInOutput) continue;
    const modules = path.lastIndexOf('node_modules/');
    if (modules < 0) continue;
    const parts = path.slice(modules + 'node_modules/'.length).split('/');
    dirs.add(path.slice(0, modules + 'node_modules/'.length) + parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/'));
  }
}
const rows = [];
const notices = ['# Third-party notices', '', 'The following license and notice text covers the npm packages with code in the shipped JavaScript bundles.'];
for (const path of [...dirs].sort()) {
  const pkg = JSON.parse(await readFile(join(path, 'package.json'), 'utf8'));
  const filenames = (await readdir(path)).filter(name => /^(?:license|licence|copying|notice)(?:[.\-_].*)?$/i.test(name));
  const vendoredLicense = pkg.name === '@nodable/entities' && pkg.version === '3.1.0'
    ? 'docs/license-sources/nodable-entities-LICENSE.txt' : undefined;
  if (!filenames.length && !vendoredLicense) throw new Error('License file missing for ' + pkg.name);
  rows.push([pkg.name, pkg.version, pkg.license]);
  notices.push('', '## ' + pkg.name + ' ' + pkg.version, '');
  if (!filenames.length && vendoredLicense) {
    notices.push('License retrieved from [the published package’s upstream commit](https://github.com/nodable/val-parsers/blob/ac48e7ea591da372be023a481875c747535812b3/LICENSE).', '', '~~~text', (await readFile(vendoredLicense, 'utf8')).trim(), '~~~', '');
  }
  for (const name of filenames.sort()) notices.push('### ' + name, '', '~~~text', (await readFile(join(path, name), 'utf8')).trim(), '~~~', '');
}
await writeFile('THIRD_PARTY_NOTICES.md', notices.join('\n') + '\n');
await writeFile('docs/license-audit.md', [
  '# Bundled license audit', '',
  'Devsill is MIT-licensed. The table covers code identified in the emitted extension and worker bundles. The npm CycloneDX inventory also covers the production dependency graph, including dependencies that are not emitted by the bundler.',
  '',
  '| Packaged code | Version | Declared SPDX license |',
  '| --- | --- | --- |',
  ...rows.map(([name, version, license]) => '| ' + name + ' | ' + version + ' | ' + license + ' |'),
  '',
  'Version and declaration come from the locked installed package. The formatters, parsers and their transitive dependencies are unmodified. Copies of installed license and notice texts are included in the VSIX. Upstream extension repositories are research and optional integrations only. Development-only build and test tools are outside the VSIX.',
  '',
  'See [third-party notices](../THIRD_PARTY_NOTICES.md) and [CycloneDX SBOM](sbom.json). Run `npm run build && node scripts/notices.mjs` to refresh the notices, then `npm run sbom --silent > docs/sbom.json` to refresh the production inventory.',
  '',
].join('\n'));
console.log(rows.map(row => row.join(' ')).join('\n'));
