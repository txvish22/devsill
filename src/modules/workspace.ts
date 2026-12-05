import * as vscode from 'vscode';
import { open, lstat, realpath } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname, isAbsolute, relative, sep } from 'node:path';
import { untitled } from '../core/shared';

const excluded = '**/{.git,node_modules,vendor,.venv,venv,dist,build,coverage,.next,target}/**';
function inside(root: string, candidate: string) {
  const path = relative(root, candidate);
  return path === '' || (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep));
}
export async function localFile(uri: vscode.Uri, enforceWorkspace = true) {
  if (uri.scheme !== 'file') throw new Error('This tool needs a local file.');
  const actual = await realpath(uri.fsPath);
  const stat = await lstat(uri.fsPath);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Select a regular file.');
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (enforceWorkspace && (!folder || !inside(await realpath(folder.uri.fsPath), actual))) throw new Error('Select a regular file inside the workspace.');
  return actual;
}

export async function overview() {
  if (!vscode.workspace.workspaceFolders?.length) throw new Error('Open a workspace folder first.');
  await vscode.window.withProgress({
    location: vscode.ProgressLocation.Notification, title: 'Devsill · Inspecting files', cancellable: true,
  }, async (_progress, token) => {
    const max = Math.min(2000, Math.max(50, vscode.workspace.getConfiguration('devsill').get('scanLimit', 500)));
    const uris = await vscode.workspace.findFiles('**/*', excluded, max + 1, token);
    const counts = new Map<string, number>();
    const files: { name: string; bytes: number }[] = [];
    let skipped = 0;
    for (let i = 0; i < Math.min(max, uris.length); i += 16) {
      if (token.isCancellationRequested) return;
      await Promise.all(uris.slice(i, Math.min(i + 16, max)).map(async uri => {
        try {
          if (uri.scheme !== 'file') { skipped++; return; }
          const path = await localFile(uri);
          const stat = await lstat(path);
          const name = vscode.workspace.asRelativePath(uri, true);
          const ext = extname(name).toLowerCase() || '(no extension)';
          counts.set(ext, (counts.get(ext) ?? 0) + 1);
          files.push({ name, bytes: stat.size });
        } catch { skipped++; }
      }));
    }
    if (token.isCancellationRequested) return;
    files.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
    const safePath = (name: string) => JSON.stringify(name);
    await untitled([
      '# Workspace file overview', '', 'Files inspected: ' + files.length, 'Skipped: ' + skipped,
      'Total bytes: ' + files.reduce((total, file) => total + file.bytes, 0),
      ...(uris.length > max ? ['Scan capped at ' + max + ' files.'] : []),
      '', '## File types', ...[...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([extension, count]) => '- ' + safePath(extension) + ' · ' + count),
      '', '## Largest files', ...files.slice(0, 20).map(file => '- ' + file.bytes + ' B · ' + safePath(file.name)),
      '', '## Empty files (up to 50)', ...files.filter(file => !file.bytes).slice(0, 50).map(file => '- ' + safePath(file.name)),
    ].join('\n'), 'markdown');
  });
}
export async function compareFiles() {
  const pick = (label: string) => vscode.window.showOpenDialog({ canSelectMany: false, canSelectFiles: true, canSelectFolders: false, openLabel: label });
  const left = await pick('Select original');
  if (!left) return;
  const right = await pick('Select modified');
  if (!right) return;
  await vscode.commands.executeCommand('vscode.diff', left[0], right[0], 'Devsill · File comparison');
}
export async function checksum() {
  const algorithm = await vscode.window.showQuickPick(['SHA-256', 'SHA-512'], { placeHolder: 'File checksum algorithm' });
  if (!algorithm) return;
  const pick = await vscode.window.showOpenDialog({ canSelectMany: false, canSelectFiles: true, canSelectFolders: false, openLabel: 'Calculate checksum' });
  if (!pick) return;
  const path = await localFile(pick[0], false);
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Devsill · File checksum', cancellable: true }, async (_progress, token) => {
    const noFollow = process.platform === 'win32' ? 0 : constants.O_NOFOLLOW;
    const file = await open(path, constants.O_RDONLY | noFollow);
    try {
      const stat = await file.stat();
      const max = 256 * 1024 * 1024;
      if (!stat.isFile() || stat.size > max) throw new Error('Select a regular file no larger than 256 MiB.');
      const hash = createHash(algorithm.toLowerCase().replace('-', ''));
      const buffer = Buffer.allocUnsafe(128 * 1024);
      let offset = 0;
      while (!token.isCancellationRequested) {
        const result = await file.read(buffer, 0, buffer.length, offset);
        if (!result.bytesRead) break;
        offset += result.bytesRead;
        if (offset > max) throw new Error('File exceeds 256 MiB.');
        hash.update(buffer.subarray(0, result.bytesRead));
      }
      if (!token.isCancellationRequested) {
        const current = await file.stat();
        if (current.size !== stat.size || current.mtimeMs !== stat.mtimeMs || offset !== stat.size) throw new Error('The file changed during hashing. Run the checksum again.');
        await untitled(algorithm + '  ' + hash.digest('hex') + '\n' + pick[0].fsPath + '\n');
      }
    } finally { await file.close(); }
  });
}
export async function infrastructure() {
  if (!vscode.workspace.workspaceFolders?.length) throw new Error('Open a workspace folder first.');
  const patterns = '**/{.github/workflows/*.{yml,yaml},Dockerfile,Dockerfile.*,compose*.{yml,yaml},docker-compose*.{yml,yaml},*.tf,ansible.cfg,Jenkinsfile,.gitlab-ci.yml}';
  const found = await vscode.workspace.findFiles(patterns, excluded, 200);
  const choices = [];
  for (const uri of found) {
    try { await localFile(uri); choices.push({ label: vscode.workspace.asRelativePath(uri, true), uri }); } catch { /* Skip missing files and symlinks. */ }
  }
  if (!choices.length) { void vscode.window.showInformationMessage('Devsill found no matching local CI or infrastructure files.'); return; }
  const picked = await vscode.window.showQuickPick(choices, { placeHolder: 'Open an infrastructure configuration (up to 200 files)' });
  if (picked) { await localFile(picked.uri); await vscode.window.showTextDocument(picked.uri); }
}
