import * as vscode from 'vscode';
import { actions } from '../core/catalog';
import { object } from '../core/shared';
import { viewHtml } from './views';

export class Dashboard implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  constructor(private context: vscode.ExtensionContext, private run: (id: string) => Promise<void>) {}
  private post() {
    const folders = vscode.workspace.workspaceFolders ?? [];
    void this.view?.webview.postMessage({
      type: 'dashboard', actions, trusted: vscode.workspace.isTrusted,
      favorites: this.context.globalState.get('favorites', []),
      recent: this.context.globalState.get('recent', []),
      workspace: folders.length ? folders.map(folder => folder.name).join(', ') : 'No workspace open',
      language: vscode.window.activeTextEditor?.document.languageId ?? '',
    });
  }
  async record(id: string) {
    const old = this.context.globalState.get<string[]>('recent', []);
    await this.context.globalState.update('recent', [id, ...old.filter(item => item !== id)].slice(0, 8));
    this.post();
  }
  resolveWebviewView(view: vscode.WebviewView) {
    this.view = view;
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')] };
    const subs = [
      view.webview.onDidReceiveMessage(async (msg: unknown) => {
        if (!object(msg)) return;
        if (msg.type === 'ready') { this.post(); return; }
        if (typeof msg.id !== 'string' || !actions.some(action => action.id === msg.id)) return;
        if (msg.type === 'run') await this.run(msg.id);
        if (msg.type === 'favorite') {
          const old = this.context.globalState.get<string[]>('favorites', []);
          const id = msg.id;
          await this.context.globalState.update('favorites', old.includes(id) ? old.filter(item => item !== id) : [...old, id]);
          this.post();
        }
      }),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.post()),
      vscode.workspace.onDidGrantWorkspaceTrust(() => this.post()),
      vscode.window.onDidChangeActiveTextEditor(() => this.post()),
    ];
    view.onDidDispose(() => { subs.forEach(sub => sub.dispose()); if (view === this.view) this.view = undefined; });
    view.webview.html = viewHtml(this.context, view.webview, 'Devsill', 'dashboard', `
      <main class="sidebar"><p id="workspace" aria-live="polite"></p>
      <label class="sr" for="search">Search tools</label><input type="search" placeholder="Search tools" id="search">
      <div class="bar filter"><label class="sr" for="category">Category</label><select id="category"><option value="">All categories</option></select>
      <button id="favorites" type="button" class="secondary" aria-pressed="false" aria-label="Filter favorites" title="Filter favorites">☆</button>
      <button id="recent" type="button" class="secondary" aria-pressed="false">Recent</button></div>
      <p id="status" role="status"></p><ul id="actions"></ul></main>`);
  }
}
