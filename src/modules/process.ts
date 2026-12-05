import * as vscode from 'vscode';
import { ChildProcess, execFile, spawn, spawnSync } from 'node:child_process';
import { access, readFile, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { requireTrust, untitled } from '../core/shared';
import { localFile } from './workspace';

async function resolveExecutable(name: string, cwd?: string) {
  const directories = (process.env.PATH ?? '').split(delimiter).map(path => path.replace(/^"|"$/g, '')).filter(isAbsolute);
  for (const directory of directories) {
    if (cwd && directory.toLowerCase() === cwd.toLowerCase()) continue;
    const candidate = join(directory, process.platform === 'win32' ? name + '.exe' : name);
    try { await access(candidate, constants.X_OK); if ((await stat(candidate)).isFile()) return candidate; } catch { /* Check next PATH entry. */ }
  }
  return undefined;
}
const options: Record<string, [string, string[]][]> = {
  javascript: [['node', []]], typescript: [['tsx', []], ['deno', ['run', '--no-prompt']]],
  python: process.platform === 'win32' ? [['py', ['-3']], ['python', []]] : [['python3', []], ['python', []]],
  ruby: [['ruby', []]], perl: [['perl', []]], php: [['php', []]],
  shellscript: [['bash', []]], powershell: [['pwsh', ['-NoProfile','-File']]],
  java: [['java', []]], lua: [['lua', []]], go: [['go', ['run']]],
};

export class Runner implements vscode.Disposable {
  private active?: ChildProcess;
  private timer?: NodeJS.Timeout;
  private closed = false;
  constructor(private output: vscode.OutputChannel) {}
  async file() {
    requireTrust();
    const document = vscode.window.activeTextEditor?.document;
    if (!document) throw new Error('Open a saved workspace file first.');
    if (document.isDirty || document.isUntitled) throw new Error('Save the active file before running it.');
    const path = await localFile(document.uri);
    const cwd = dirname(path);
    for (const [name, args] of options[document.languageId] ?? []) {
      const executable = await resolveExecutable(name, cwd);
      if (executable) return this.confirm(executable, [...args, path], cwd, vscode.workspace.asRelativePath(document.uri, true));
    }
    const runtimes = options[document.languageId]?.map(([name]) => name).join(', ');
    throw new Error(runtimes ? 'Required runtime not found on PATH: ' + runtimes : 'Direct file execution is unavailable for this language.');
  }
  async scripts() {
    requireTrust();
    const folders = (vscode.workspace.workspaceFolders ?? []).filter(folder => folder.uri.scheme === 'file');
    const folder = folders.length > 1
      ? (await vscode.window.showQuickPick(folders.map(value => ({ label: value.name, description: value.uri.fsPath, value })), { placeHolder: 'Select a workspace folder' }))?.value
      : folders[0];
    if (!folder) return;
    const path = await localFile(vscode.Uri.joinPath(folder.uri, 'package.json')).catch(() => undefined);
    if (!path) throw new Error('The workspace root has no regular package.json.');
    if ((await stat(path)).size > 512 * 1024) throw new Error('package.json exceeds 512 KiB.');
    let scripts: Record<string, string>;
    try { scripts = JSON.parse(await readFile(path, 'utf8')).scripts; } catch { throw new Error('package.json is invalid.'); }
    const names = Object.keys(scripts ?? {}).filter(name => /^[A-Za-z0-9][\w:.-]{0,79}$/.test(name) && typeof scripts[name] === 'string');
    if (!names.length) throw new Error('No runnable package.json scripts were found.');
    const choice = await vscode.window.showQuickPick(names, { placeHolder: 'Select a project script. npm can also run matching pre/post scripts.' });
    if (!choice) return;
    const cwd = dirname(path);
    if (process.platform === 'win32') {
      const node = await resolveExecutable('node', cwd);
      if (!node) throw new Error('Node.js was not found on PATH.');
      const npm = join(dirname(node), 'node_modules', 'npm', 'bin', 'npm-cli.js');
      try { await access(npm); } catch { throw new Error('npm-cli.js was not found beside the detected Windows Node.js installation.'); }
      return this.confirm(node, [npm, 'run', choice], cwd, 'npm run ' + choice);
    }
    const npm = await resolveExecutable('npm', cwd);
    if (!npm) throw new Error('npm was not found on PATH.');
    return this.confirm(npm, ['run', choice], cwd, 'npm run ' + choice);
  }
  private async confirm(executable: string, args: string[], cwd: string, label: string) {
    if (this.active) throw new Error('Stop or wait for the current Devsill process first.');
    const approved = await vscode.window.showWarningMessage('Run ' + label + '?', { modal: true, detail: 'Executable: ' + executable + '\nWorking directory: ' + cwd }, 'Run');
    if (approved !== 'Run' || this.closed) return;
    requireTrust();
    if (this.active) throw new Error('Another Devsill process is already running.');
    this.output.clear();
    this.output.show(true);
    this.output.appendLine('Running ' + label);
    const child = spawn(executable, args, { cwd, shell: false, windowsHide: true, stdio: ['ignore','pipe','pipe'], detached: process.platform !== 'win32' });
    this.active = child;
    let shown = 0;
    const print = (data: Buffer) => {
      if (shown > 1024 * 1024) return;
      const left = 1024 * 1024 - shown;
      this.output.append(data.subarray(0, left).toString('utf8').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ''));
      shown += data.length;
      if (shown > 1024 * 1024) this.output.appendLine('\nOutput capped at 1 MiB.');
    };
    child.stdout?.on('data', print);
    child.stderr?.on('data', print);
    child.once('error', () => this.output.appendLine('\nCould not start the selected executable.'));
    child.once('close', (code, signal) => {
      if (this.active === child) { this.active = undefined; clearTimeout(this.timer); }
      this.output.appendLine('\n' + (signal ? 'Stopped by ' + signal : 'Exit code: ' + (code ?? 'unavailable')));
    });
    this.timer = setTimeout(() => { this.output.appendLine('\nProcess exceeded the five-minute time limit.'); this.stop(); }, 5 * 60 * 1000);
  }
  stop() {
    const child = this.active;
    if (!child?.pid) return;
    if (process.platform === 'win32') {
      const systemRoot = process.env.SystemRoot ?? 'C:\\Windows';
      const result = spawnSync(join(systemRoot, 'System32', 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 1500 });
      if (result.status !== 0) child.kill();
    } else {
      try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
    }
  }
  dispose() { this.closed = true; clearTimeout(this.timer); this.stop(); }
}
const gitOperations = [
  { label: 'Status', args: ['status', '--short', '--branch', '--ignore-submodules=all'] },
  { label: 'Commit history', args: ['log', '-n', '100', '--graph', '--decorate', '--format=%h %s [%an, %as]'] },
  { label: 'Recent branches', args: ['branch', '--all', '--no-color', '--sort=-committerdate'] },
  { label: 'Stashes', args: ['stash', 'list', '-n', '100'] },
  { label: 'Tags', args: ['tag', '--list'] },
  { label: 'Contributors', args: ['shortlog', '-sn', 'HEAD'] },
  { label: 'Unstaged diff', args: ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--ignore-submodules=all'] },
  { label: 'Staged diff', args: ['diff', '--cached', '--no-ext-diff', '--no-textconv', '--no-color', '--ignore-submodules=all'] },
];
export async function gitInspect() {
  requireTrust();
  const folders = (vscode.workspace.workspaceFolders ?? []).filter(folder => folder.uri.scheme === 'file');
  const active = vscode.window.activeTextEditor?.document.uri;
  const current = active && vscode.workspace.getWorkspaceFolder(active);
  const selection = current?.uri.scheme === 'file' ? current : folders.length === 1 ? folders[0] :
    (await vscode.window.showQuickPick(folders.map(folder => ({ label: folder.name, folder })), { placeHolder: 'Select a local workspace folder' }))?.folder;
  if (!selection) throw new Error('Open a local Git workspace first.');
  const option = await vscode.window.showQuickPick(gitOperations, { placeHolder: 'Inspect Git' });
  if (!option) return;
  const cwd = selection.uri.fsPath;
  const git = await resolveExecutable('git', cwd);
  if (!git) throw new Error('Git was not found on PATH.');
  requireTrust();
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Devsill · Git ' + option.label, cancellable: true }, async (_progress, token) => {
    const controller = new AbortController();
    const subscription = token.onCancellationRequested(() => controller.abort());
    if (token.isCancellationRequested) controller.abort();
    try {
      const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_')));
      const nullFile = process.platform === 'win32' ? 'NUL' : '/dev/null';
      Object.assign(env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: nullFile, GIT_NO_REPLACE_OBJECTS: '1' });
      const run = (args: string[]) => new Promise<string>((resolve, reject) => {
        execFile(git, ['--no-pager', '-c', 'color.ui=false', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=' + nullFile, ...args],
          { cwd, env, timeout: 10000, maxBuffer: 1024 * 1024, windowsHide: true, signal: controller.signal }, (error, stdout) => {
            if (error) reject(new Error('Git command failed, exceeded its output limit, or timed out. Check the repository and its history.'));
            else resolve(stdout);
          });
      });
      const config = await run(['config', '--null', '--name-only', '--list']);
      const drivers = new Set<string>();
      for (const key of config.split('\0')) {
        const driver = key.match(/^filter\.(.+)\.(?:clean|process|required|smudge)$/i)?.[1];
        if (driver) drivers.add(driver);
      }
      if (drivers.size > 100 || [...drivers].some(driver => !/^[A-Za-z0-9._-]{1,100}$/.test(driver))) throw new Error('This repository uses an unsupported Git filter configuration.');
      const overrides = [...drivers].flatMap(driver => ['-c', 'filter.' + driver + '.clean=', '-c', 'filter.' + driver + '.process=', '-c', 'filter.' + driver + '.required=false']);
      const result = await run([...overrides, ...option.args]);
      if (!controller.signal.aborted) await untitled(result || 'No entries.\n', option.label.endsWith('diff') ? 'diff' : 'plaintext');
    } catch (error) { if (!controller.signal.aborted) throw error; }
    finally { subscription.dispose(); }
  });
}
