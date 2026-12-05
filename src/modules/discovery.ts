import * as vscode from 'vscode';
import { readFile } from 'node:fs/promises';

type Entry = {
  name: string;
  marketplaceId: string | null;
  repository: string;
  functionality: string;
  declaredLicense: string | null;
  category?: string;
  publisherCredit?: string;
  addedIn?: string;
};
type DiscoveryMode = 'all' | 'recommendations' | 'new';

const hints: Record<string, { probe: string; why: string }> = {
  'esbenp.prettier-vscode': { probe: '**/{.prettierrc*,prettier.config.*}', why: 'A Prettier configuration was found.' },
  'dbaeumer.vscode-eslint': { probe: '**/{.eslintrc*,eslint.config.*}', why: 'An ESLint configuration was found.' },
  'bradlc.vscode-tailwindcss': { probe: '**/tailwind.config.*', why: 'A Tailwind configuration was found.' },
  'svelte.svelte-vscode': { probe: '**/*.svelte', why: 'The workspace contains Svelte components.' },
  'rust-lang.rust-analyzer': { probe: '**/Cargo.toml', why: 'A Cargo manifest was found.' },
  'golang.go': { probe: '**/go.mod', why: 'A Go module was found.' },
  'ms-python.python': { probe: '**/{pyproject.toml,requirements.txt,*.py}', why: 'Python files or project configuration were found.' },
  'github.vscode-github-actions': { probe: '**/.github/workflows/*.{yaml,yml}', why: 'GitHub Actions workflows were found.' },
  'ms-toolsai.jupyter': { probe: '**/*.ipynb', why: 'Jupyter notebooks were found.' },
  'hashicorp.terraform': { probe: '**/*.tf', why: 'Terraform configuration was found.' },
  'ms-playwright.playwright': { probe: '**/playwright.config.*', why: 'A Playwright configuration was found.' },
  'editorconfig.editorconfig': { probe: '**/.editorconfig', why: 'An EditorConfig file was found.' },
  'biomejs.biome': { probe: '**/{biome.json,biome.jsonc}', why: 'A Biome configuration was found.' },
  'streetsidesoftware.code-spell-checker': { probe: '**/{cspell.json,cspell.config.*,.*cspell*}', why: 'A CSpell configuration was found.' },
  'vue.volar': { probe: '**/*.vue', why: 'The workspace contains Vue components.' },
  'astro-build.astro-vscode': { probe: '**/{astro.config.*,*.astro}', why: 'Astro files or configuration were found.' },
  'redhat.java': { probe: '**/{pom.xml,build.gradle,build.gradle.kts,*.java}', why: 'Java source or project configuration was found.' },
  'ms-vscode.powershell': { probe: '**/*.{ps1,psm1,psd1}', why: 'PowerShell source or module configuration was found.' },
  'ms-vscode.cpptools': { probe: '**/*.{c,cc,cpp,cxx,hpp}', why: 'The workspace contains C or C++ source.' },
  'dart-code.dart-code': { probe: '**/{pubspec.yaml,*.dart}', why: 'Dart source or a package manifest was found.' },
  'hashicorp.hcl': { probe: '**/*.hcl', why: 'The workspace contains HCL configuration.' },
  'ziglang.vscode-zig': { probe: '**/{build.zig,*.zig}', why: 'Zig source or build configuration was found.' },
  'redhat.vscode-yaml': { probe: '**/*.{yml,yaml}', why: 'The workspace contains YAML files.' },
  'redhat.vscode-xml': { probe: '**/*.{xml,xsd,xsl}', why: 'The workspace contains XML files.' },
  'tamasfe.even-better-toml': { probe: '**/*.toml', why: 'The workspace contains TOML files.' },
  'humao.rest-client': { probe: '**/*.{http,rest}', why: 'HTTP request definition files were found.' },
  'ms-azuretools.vscode-containers': { probe: '**/{Dockerfile,Dockerfile.*,compose.yaml,compose.yml,docker-compose.yaml,docker-compose.yml}', why: 'A Dockerfile or Compose configuration was found.' },
  'vitest.explorer': { probe: '**/vitest.config.*', why: 'A Vitest configuration was found.' },
  'orta.vscode-jest': { probe: '**/jest.config.*', why: 'A Jest configuration was found.' },
  'mechatroner.rainbow-csv': { probe: '**/*.{csv,tsv}', why: 'The workspace contains CSV or TSV files.' },
  'davidanson.vscode-markdownlint': { probe: '**/*.md', why: 'Markdown documents were found.' },
};
export async function discover(context: vscode.ExtensionContext, mode: DiscoveryMode = 'all') {
  const results = await vscode.window.withProgress({ title: 'Devsill · Matching extensions', location: vscode.ProgressLocation.Notification, cancellable: true },
    async (_progress, token) => {
      const entries = JSON.parse(await readFile(context.asAbsolutePath('media/extensions.json'), 'utf8')) as Entry[];
      const matches = new Set<string>();
      const knownIds = new Set(entries.flatMap(entry => entry.marketplaceId ? [entry.marketplaceId.toLowerCase()] : []));
      const probes = mode === 'new' ? [] : Object.entries(hints).filter(([id]) => knownIds.has(id));
      for (let i = 0; i < probes.length && !token.isCancellationRequested; i += 5) {
        await Promise.all(probes.slice(i, i + 5).map(async ([id, hint]) => {
          if ((await vscode.workspace.findFiles(hint.probe, '**/{node_modules,.git,.venv,dist,build}/**', 1, token)).length) matches.add(id);
        }));
      }
      return token.isCancellationRequested ? undefined : { entries, matches };
    });
  if (!results) return;
  const hidden = context.workspaceState.get<string[]>('dismissedRecommendations', []);
  const latestRelease = mode === 'new'
    ? results.entries.flatMap(entry => entry.addedIn ? [entry.addedIn] : [])
      .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))[0]
    : undefined;
  const entries = mode === 'new'
    ? results.entries.filter(entry => latestRelease && entry.addedIn === latestRelease)
    : results.entries;
  const picks = entries.map(entry => {
    const id = entry.marketplaceId?.toLowerCase() ?? '';
    const recommendation = results.matches.has(id) && !hidden.includes(id);
    const installed = entry.marketplaceId ? !!vscode.extensions.getExtension(entry.marketplaceId) : false;
    return {
      label: entry.name,
      description: (installed ? 'Installed · ' : '') + (recommendation ? 'Recommended · ' : '') + (entry.marketplaceId ?? 'Repository'),
      detail: (recommendation ? hints[id].why + ' ' : '') + entry.functionality.slice(0, 150) + (entry.category ? ' · ' + entry.category : '') + (entry.publisherCredit ? ' · By ' + entry.publisherCredit : '') + (entry.declaredLicense ? ' · Declared license: ' + entry.declaredLicense : ''),
      entry, id, recommendation,
    };
  }).sort((a,b) => Number(b.recommendation) - Number(a.recommendation) || a.label.localeCompare(b.label));
  const visible = mode === 'recommendations' ? picks.filter(pick => pick.recommendation) : picks;
  if (!visible.length) {
    const message = mode === 'new' ? 'No new catalogue entries are marked for this release.' : 'No extension recommendations matched the current workspace.';
    const choice = await vscode.window.showInformationMessage(message, 'Browse extension catalogue');
    if (choice) await discover(context);
    return;
  }
  const selected = await vscode.window.showQuickPick(visible, { matchOnDescription: true, matchOnDetail: true, placeHolder: mode === 'new' ? 'Search ' + visible.length + ' newly added extensions' : 'Search by extension, feature or publisher' });
  if (!selected) return;
  const marketplace = selected.entry.marketplaceId;
  const decisions = ['Open repository'];
  const validId = marketplace && /^[a-z0-9_-]+\.[a-z0-9_-]+$/i.test(marketplace) ? marketplace : undefined;
  if (validId) decisions.unshift('Find in VS Code Extensions', 'Open Marketplace listing', 'Copy extension ID');
  if (selected.recommendation) decisions.push('Hide this recommendation');
  if (hidden.includes(selected.id)) decisions.push('Restore this recommendation');
  const chosen = await vscode.window.showQuickPick(decisions, { placeHolder: selected.label });
  if (chosen === 'Open repository' && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(selected.entry.repository)) {
    await vscode.env.openExternal(vscode.Uri.parse(selected.entry.repository));
  }
  if (chosen === 'Find in VS Code Extensions' && validId) await vscode.commands.executeCommand('workbench.extensions.search', '@id:' + validId);
  if (chosen === 'Copy extension ID' && validId) {
    await vscode.env.clipboard.writeText(validId);
    vscode.window.setStatusBarMessage('Copied ' + validId, 2500);
  }
  if (chosen === 'Open Marketplace listing' && validId) await vscode.env.openExternal(vscode.Uri.parse('https://marketplace.visualstudio.com/items?itemName=' + encodeURIComponent(validId)));
  if (chosen === 'Hide this recommendation' || chosen === 'Restore this recommendation') {
    const current = context.workspaceState.get<string[]>('dismissedRecommendations', []);
    await context.workspaceState.update('dismissedRecommendations', chosen === 'Hide this recommendation' ? [...new Set([...current, selected.id])] : current.filter(id => id !== selected.id));
  }
}
export async function installed() {
  const picks = vscode.extensions.all.filter(extension => !extension.id.startsWith('vscode.')).map(extension => ({
    label: String(extension.packageJSON.displayName ?? extension.id),
    description: extension.id,
    detail: 'Version ' + String(extension.packageJSON.version ?? 'unknown') + (extension.isActive ? ' · Active' : ''),
    id: extension.id,
  }));
  if (!picks.length) { void vscode.window.showInformationMessage('No additional extensions are installed.'); return; }
  const selected = await vscode.window.showQuickPick(picks, { placeHolder: 'Find an installed extension', matchOnDescription: true });
  if (selected) await vscode.commands.executeCommand('workbench.extensions.search', '@installed ' + selected.id);
}
export async function invisiscan() {
  const extension = vscode.extensions.getExtension('txvish.invisiscan');
  if (!extension) {
    const action = await vscode.window.showInformationMessage('InvisiScan is optional. Devsill includes its own local redaction preview.', 'View InvisiScan');
    if (action) await vscode.commands.executeCommand('workbench.extensions.search', '@id:txvish.invisiscan');
    return;
  }
  const documented = [
    { label: 'Scan active editor', command: 'invisiscan.scanDocument' },
    { label: 'Scan current selection', command: 'invisiscan.scanSelection' },
    { label: 'Preview selected text redaction', command: 'invisiscan.previewRedaction' },
  ].filter(item => Array.isArray(extension.packageJSON.contributes?.commands) && extension.packageJSON.contributes.commands.some((entry: { command?: string }) => entry.command === item.command));
  if (!documented.length) throw new Error('The installed InvisiScan version exposes none of the supported commands.');
  if (!vscode.workspace.isTrusted) throw new Error('The InvisiScan integration is available in trusted workspaces.');
  const choice = await vscode.window.showQuickPick(documented, { placeHolder: 'Run an installed InvisiScan command' });
  if (choice) await vscode.commands.executeCommand(choice.command);
}

export async function credits(context: vscode.ExtensionContext) {
  const file = vscode.Uri.joinPath(context.extensionUri, 'CREDITS.md');
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(file), { preview: true });
}
