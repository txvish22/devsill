import * as vscode from 'vscode';
import { readFile } from 'node:fs/promises';

type Entry = { name: string; marketplaceId: string | null; repository: string; declaredLicense: string | null; functionality: string };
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
  'microsoft.playwright': { probe: '**/playwright.config.*', why: 'A Playwright configuration was found.' },
  'davidanson.vscode-markdownlint': { probe: '**/*.md', why: 'Markdown documents were found.' },
};
export async function discover(context: vscode.ExtensionContext) {
  const results = await vscode.window.withProgress({ title: 'Devsill · Matching extensions', location: vscode.ProgressLocation.Notification, cancellable: true },
    async (_progress, token) => {
      const entries = JSON.parse(await readFile(context.asAbsolutePath('media/extensions.json'), 'utf8')) as Entry[];
      const matches = new Set<string>();
      await Promise.all(Object.entries(hints).map(async ([id, hint]) => {
        if ((await vscode.workspace.findFiles(hint.probe, '**/{node_modules,.git,.venv,dist,build}/**', 1, token)).length) matches.add(id);
      }));
      return token.isCancellationRequested ? undefined : { entries, matches };
    });
  if (!results) return;
  const hidden = context.workspaceState.get<string[]>('dismissedRecommendations', []);
  const picks = results.entries.map(entry => {
    const id = entry.marketplaceId?.toLowerCase() ?? '';
    const recommendation = results.matches.has(id) && !hidden.includes(id);
    const installed = entry.marketplaceId ? !!vscode.extensions.getExtension(entry.marketplaceId) : false;
    return {
      label: entry.name,
      description: (installed ? 'Installed · ' : '') + (recommendation ? 'Recommended · ' : '') + (entry.marketplaceId ?? 'Repository'),
      detail: (recommendation ? hints[id].why + ' ' : '') + entry.functionality.slice(0, 180) + (entry.declaredLicense ? ' · Declared license: ' + entry.declaredLicense : ''),
      entry, id, recommendation,
    };
  }).sort((a,b) => Number(b.recommendation) - Number(a.recommendation) || a.label.localeCompare(b.label));
  const selected = await vscode.window.showQuickPick(picks, { matchOnDescription: true, matchOnDetail: true, placeHolder: 'Search by extension, feature or publisher' });
  if (!selected) return;
  const marketplace = selected.entry.marketplaceId;
  const decisions = ['Open repository'];
  if (marketplace && /^[a-z0-9_-]+\.[a-z0-9_-]+$/i.test(marketplace)) decisions.unshift('Open Marketplace listing');
  if (selected.recommendation) decisions.push('Hide this recommendation');
  if (hidden.includes(selected.id)) decisions.push('Restore this recommendation');
  const chosen = await vscode.window.showQuickPick(decisions, { placeHolder: selected.label });
  if (chosen === 'Open repository' && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(selected.entry.repository)) {
    await vscode.env.openExternal(vscode.Uri.parse(selected.entry.repository));
  }
  if (chosen === 'Open Marketplace listing') await vscode.env.openExternal(vscode.Uri.parse('https://marketplace.visualstudio.com/items?itemName=' + encodeURIComponent(marketplace!)));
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
