import * as vscode from 'vscode';
import { randomBytes } from 'node:crypto';
import { object, untitled } from '../core/shared';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function viewHtml(context: vscode.ExtensionContext, webview: vscode.Webview, title: string, kind: string, body: string) {
  const nonce = randomBytes(18).toString('base64url');
  const uri = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'media', file)).toString();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title><link rel="stylesheet" href="${uri('view.css')}"></head>
<body data-view="${kind}">${body}<script nonce="${nonce}" src="${uri('view.js')}"></script></body></html>`;
}
type Tool = {
  kind: string;
  title: string;
  body: string;
  init?: unknown;
  execute(msg: Record<string, unknown>, signal: AbortSignal): Promise<{ result: string; language?: string }>;
  actions?: Record<string, (msg: Record<string, unknown>) => Promise<unknown>>;
};
export class ToolPanels implements vscode.Disposable {
  private panels = new Map<string, vscode.WebviewPanel>();
  constructor(private context: vscode.ExtensionContext) {}
  dispose() { for (const panel of this.panels.values()) panel.dispose(); }
  open(tool: Tool) {
    const existing = this.panels.get(tool.kind);
    if (existing) { existing.reveal(vscode.ViewColumn.Active); return; }
    const inputEditor = vscode.window.activeTextEditor;
    const panel = vscode.window.createWebviewPanel('devsill.' + tool.kind, tool.title, vscode.ViewColumn.Active, {
      enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
    });
    this.panels.set(tool.kind, panel);
    let pending: AbortController | undefined;
    let output: { result: string; language?: string } | undefined;
    let disposed = false;
    const post = (msg: unknown) => { if (!disposed) void panel.webview.postMessage(msg); };
    const message = panel.webview.onDidReceiveMessage(async (msg: unknown) => {
      if (!object(msg) || typeof msg.type !== 'string') return;
      try {
        switch (msg.type) {
          case 'ready': post({ type: 'init', value: tool.init }); return;
          case 'cancel': pending?.abort(); return;
          case 'selection': {
            const editor = vscode.window.activeTextEditor ?? inputEditor;
            if (!editor || editor.selection.isEmpty) { post({ type: 'status', text: 'Select text in an editor first.' }); return; }
            const value = editor.document.getText(editor.selection);
            post(Buffer.byteLength(value) <= 256 * 1024 ? { type: 'selection', value } : { type: 'status', text: 'Selection exceeds 256 KiB.' });
            return;
          }
          case 'copy':
            if (output) { await vscode.env.clipboard.writeText(output.result); post({ type: 'status', text: 'Output copied.' }); }
            return;
          case 'open':
            if (output) await untitled(output.result, output.language);
            return;
          case 'execute': {
            if (pending) return;
            output = undefined;
            pending = new AbortController();
            post({ type: 'busy', value: true });
            try {
              const result = await tool.execute(msg, pending.signal);
              if (pending.signal.aborted) throw new Error('Cancelled.');
              output = result;
              post({ type: 'result', text: output.result });
            } finally {
              pending = undefined;
              post({ type: 'busy', value: false });
            }
            return;
          }
          default: {
            const handler = tool.actions && Object.hasOwn(tool.actions, msg.type) ? tool.actions[msg.type] : undefined;
            if (handler) post({ type: 'custom', action: msg.type, value: await handler(msg) });
          }
        }
      } catch (error) { post({ type: 'error', text: error instanceof Error ? error.message : 'Operation failed.' }); }
    });
    panel.onDidDispose(() => { disposed = true; pending?.abort(); message.dispose(); this.panels.delete(tool.kind); });
    panel.webview.html = viewHtml(this.context, panel.webview, tool.title, tool.kind, tool.body);
  }
}
export const output = `<section aria-label="Output">
<div class="bar output-heading"><label for="output">Output</label><button type="button" id="copy" class="secondary" disabled>Copy</button><button type="button" id="open" class="secondary" disabled>Open in editor</button></div>
<pre id="output" tabindex="0"></pre></section>`;
export const controls = (label: string) => `<div class="bar controls"><button id="execute" type="submit">${label}</button><button type="button" class="secondary" id="cancel" disabled>Cancel</button><span id="status" role="status" aria-live="polite"></span></div>`;
