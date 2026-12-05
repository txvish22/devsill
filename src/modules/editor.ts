import * as vscode from 'vscode';
import { transformations } from './text';
import { untitled } from '../core/shared';

function active() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) throw new Error('Open a text document first.');
  return editor;
}
export async function edit() {
  const editor = active();
  const version = editor.document.version;
  const selection = editor.selection;
  const range = selection.isEmpty ? new vscode.Range(editor.document.positionAt(0), editor.document.positionAt(editor.document.getText().length)) : selection;
  const original = editor.document.getText(range);
  if (Buffer.byteLength(original) > 256 * 1024) throw new Error('Select at most 256 KiB of text.');
  const choice = await vscode.window.showQuickPick(Object.keys(transformations), { placeHolder: selection.isEmpty ? 'Transform the active document' : 'Transform the primary selection' });
  if (!choice || !Object.hasOwn(transformations, choice)) return;
  if (editor.document.version !== version) throw new Error('The document changed. Select the text and try again.');
  const transformed = transformations[choice as keyof typeof transformations](original);
  if (original !== transformed && !await editor.edit(builder => builder.replace(range, transformed))) throw new Error('Could not edit this document.');
}
export function commentTask(line: string) {
  const match = line.slice(0, 4000).match(/(?:^|\s)(?:\/\/|#|\/\*|\*|<!--|--)\s*(TODO|FIXME|HACK)\b\s*:?\s*(.*)/i);
  if (!match) return;
  const message = match[2].replace(/\s*(?:\*\/|-->)\s*$/, '').trim().slice(0, 140);
  return match[1].toUpperCase() + (message ? ' · ' + message : '');
}
export async function todos() {
  const editor = active();
  const doc = editor.document;
  const matches = [];
  for (let i = 0; i < Math.min(doc.lineCount, 20000) && matches.length < 500; i++) {
    const line = doc.lineAt(i).text;
    const task = commentTask(line);
    if (task) matches.push({ label: task, description: 'Line ' + (i + 1), line: i });
  }
  if (!matches.length) { void vscode.window.showInformationMessage('No TODO, FIXME or HACK comments found in the first 20,000 lines.'); return; }
  const chosen = await vscode.window.showQuickPick(matches, { placeHolder: 'Jump to a comment (up to 500 matches)' });
  if (chosen) {
    const position = new vscode.Position(Math.min(chosen.line, doc.lineCount - 1), 0);
    await vscode.window.showTextDocument(doc, { selection: new vscode.Range(position, position) });
  }
}
type Bookmark = { uri: string; line: number };
export async function toggleBookmark(context: vscode.ExtensionContext) {
  const editor = active();
  if (editor.document.uri.scheme !== 'file') throw new Error('Bookmarks require a saved local document.');
  const uri = editor.document.uri.toString(), line = editor.selection.active.line;
  const list = context.workspaceState.get<Bookmark[]>('bookmarks', []);
  const removing = list.some(item => item.uri === uri && item.line === line);
  if (!removing && list.length >= 200) throw new Error('This workspace already has 200 bookmarks.');
  await context.workspaceState.update('bookmarks', removing ? list.filter(item => item.uri !== uri || item.line !== line) : [...list, { uri, line }]);
  vscode.window.setStatusBarMessage(removing ? 'Devsill bookmark removed' : 'Devsill bookmark added', 1800);
}
export async function bookmarks(context: vscode.ExtensionContext) {
  const list = context.workspaceState.get<Bookmark[]>('bookmarks', []);
  if (!list.length) { void vscode.window.showInformationMessage('This workspace has no Devsill bookmarks yet.'); return; }
  const chosen = await vscode.window.showQuickPick(list.map(bookmark => ({
    label: vscode.workspace.asRelativePath(vscode.Uri.parse(bookmark.uri), true),
    description: 'Line ' + (bookmark.line + 1), bookmark,
  })), { placeHolder: 'Jump to a bookmarked line' });
  if (!chosen) return;
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(chosen.bookmark.uri));
  const position = new vscode.Position(Math.min(chosen.bookmark.line, doc.lineCount - 1), 0);
  await vscode.window.showTextDocument(doc, { selection: new vscode.Range(position, position) });
}
export function outline(markdown: string) {
  const ids = new Map<string, number>();
  const claimed = new Set<string>();
  let fence: { char: string; length: number } | undefined;
  const lines: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const boundary = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (boundary && boundary[1][0] === fence.char && boundary[1].length >= fence.length && !boundary[2].trim()) fence = undefined;
      continue;
    }
    if (boundary) { fence = { char: boundary[1][0], length: boundary[1].length }; continue; }
    const match = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)\s*$/);
    if (!match || match[1].length === 1) continue;
    const heading = match[2].replace(/[ \t]+#+$/, '');
    const slug = heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    if (!slug) continue;
    let index = ids.get(slug) ?? 0;
    let id = index ? slug + '-' + index : slug;
    while (claimed.has(id)) id = slug + '-' + ++index;
    ids.set(slug, index + 1);
    claimed.add(id);
    lines.push(' '.repeat((match[1].length - 2) * 2) + '- [' + heading.replace(/[\[\]\\]/g, '\\$&') + '](#' + encodeURIComponent(id) + ')');
  }
  return lines.join('\n');
}
export async function toc() {
  const document = active().document;
  if (document.languageId !== 'markdown') throw new Error('Open a Markdown file first.');
  const markdown = document.getText();
  if (Buffer.byteLength(markdown) > 256 * 1024) throw new Error('Markdown exceeds 256 KiB.');
  const result = outline(markdown);
  if (!result) throw new Error('Add level 2–6 ATX headings first (for example, ## Installation).');
  await untitled(result, 'markdown');
}
export async function readme() {
  const input = await vscode.window.showInputBox({ prompt: 'Project name', value: vscode.workspace.workspaceFolders?.[0]?.name ?? '', validateInput: name => name.trim() && name.length <= 100 ? undefined : 'Enter a project name up to 100 characters.' });
  if (!input) return;
  const name = input.trim().replace(/[#*<>\[\]]/g, '');
  await untitled('# ' + name + '\n\nDescribe what the project does.\n\n## Install\n\nList the requirements and installation steps.\n\n## Usage\n\nShow a working example.\n\n## Contributing\n\nDescribe how to report issues and submit changes.\n\n## License\n\nLink to the project license.\n', 'markdown');
}
export async function ignore() {
  const profiles = {
    General: ['.DS_Store', 'Thumbs.db', '.env', '.env.*', '!.env.example'],
    Node: ['node_modules/', 'dist/', 'coverage/', '*.log'],
    Python: ['__pycache__/', '*.py[cod]', '.venv/', '.pytest_cache/', '*.egg-info/'],
    Rust: ['target/'],
    Java: ['*.class', 'target/', '.gradle/', 'build/'],
  };
  const pick = await vscode.window.showQuickPick(Object.keys(profiles), { canPickMany: true, placeHolder: 'Select .gitignore profiles' });
  if (pick) await untitled([...new Set(pick.flatMap(name => profiles[name as keyof typeof profiles]))].join('\n') + '\n', 'ignore');
}

export async function editorConfig() {
  const document = vscode.window.activeTextEditor?.document;
  const settings = vscode.workspace.getConfiguration('editor', document?.uri);
  const spaces = settings.get('insertSpaces', true);
  const size = settings.get('tabSize', 4);
  const indent = Number.isInteger(size) && size >= 1 && size <= 16 ? size : 4;
  const eol = document?.eol === vscode.EndOfLine.CRLF ? 'crlf' : 'lf';
  await untitled([
    'root = true', '', '[*]', 'charset = utf-8',
    'indent_style = ' + (spaces ? 'space' : 'tab'),
    'indent_size = ' + indent, 'end_of_line = ' + eol,
    'insert_final_newline = true', '',
    '[*.md]', 'trim_trailing_whitespace = false', '',
  ].join('\n'), 'ini');
}

export async function diagnostics() {
  const all = vscode.languages.getDiagnostics();
  const active = vscode.window.activeTextEditor?.document.uri.toString();
  const severity = ['Error', 'Warning', 'Information', 'Hint'];
  const picks = all.flatMap(([uri, diagnostics]) => {
    if (uri.toString() !== active && !vscode.workspace.getWorkspaceFolder(uri)) return [];
    const file = vscode.workspace.asRelativePath(uri, true);
    return diagnostics.slice(0, 100).map(diagnostic => ({
      uri, diagnostic, label: diagnostic.message.replace(/\s+/g, ' ').slice(0, 160),
      description: severity[diagnostic.severity],
      detail: file + ':' + (diagnostic.range.start.line + 1) + ' · ' + (diagnostic.source ?? 'VS Code'),
    }));
  }).sort((a, b) => a.diagnostic.severity - b.diagnostic.severity || a.detail.localeCompare(b.detail)).slice(0, 500);
  if (!picks.length) { void vscode.window.showInformationMessage('No active-editor or workspace diagnostics reported by VS Code.'); return; }
  const pick = await vscode.window.showQuickPick(picks, { matchOnDescription: true, matchOnDetail: true, placeHolder: 'Filter editor diagnostics by message, severity or file' });
  if (pick) {
    const document = await vscode.workspace.openTextDocument(pick.uri);
    await vscode.window.showTextDocument(document, { selection: document.validateRange(pick.diagnostic.range) });
  }
}
