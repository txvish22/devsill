import * as vscode from 'vscode';
import sanitizeHtml from 'sanitize-html';
import { viewHtml } from '../ui/views';
import { untitled } from '../core/shared';

export function sanitizePreview(source: string) {
  return sanitizeHtml(source, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'header', 'footer', 'main', 'details', 'summary', 'figure', 'figcaption', 'kbd', 'samp', 'mark', 'progress'],
    allowedAttributes: { '*': ['class', 'title', 'lang', 'dir'], progress: ['value', 'max'] },
    allowedSchemes: [],
    disallowedTagsMode: 'discard',
    nonTextTags: ['script', 'style', 'textarea', 'option', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'head', 'noscript'],
  });
}
export function preview(context: vscode.ExtensionContext) {
  const document = vscode.window.activeTextEditor?.document;
  if (!document || document.languageId !== 'html') throw new Error('Open an HTML document first.');
  const panel = vscode.window.createWebviewPanel('devsill.preview', 'Devsill · Static HTML', vscode.ViewColumn.Beside, {
    enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
  });
  const update = () => {
    const source = document.getText();
    let content: string;
    try { content = Buffer.byteLength(source) <= 256 * 1024 ? sanitizePreview(source) : '<p>The document exceeds the 256 KiB preview limit.</p>'; }
    catch { content = '<p>The HTML could not be rendered safely.</p>'; }
    const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'">${content}`;
    void panel.webview.postMessage({ type: 'preview', html });
  };
  let timer: NodeJS.Timeout | undefined;
  const messages = panel.webview.onDidReceiveMessage(msg => { if (msg?.type === 'ready') update(); });
  const edits = vscode.workspace.onDidChangeTextDocument(event => {
    if (event.document !== document) return;
    clearTimeout(timer);
    timer = setTimeout(update, 200);
  });
  panel.onDidDispose(() => { messages.dispose(); edits.dispose(); clearTimeout(timer); });
  panel.webview.html = viewHtml(context, panel.webview, 'Devsill · Static HTML', 'preview', `<main><h1>Static HTML preview</h1><p>Renders document structure with browser defaults. Scripts, styles, links, images and external resources are stripped.</p><label for="width">Viewport width</label><select id="width"><option value="full">Fit panel</option><option value="phone">390 px</option><option value="tablet">768 px</option></select><iframe title="Sanitized HTML preview" id="frame" class="full" sandbox></iframe></main>`);
}
export const boilerplate = () => untitled('<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Untitled site</title>\n</head>\n<body>\n  <main>\n    <h1>Welcome</h1>\n  </main>\n</body>\n</html>\n', 'html');
export const robots = () => untitled('User-agent: *\nAllow: /\n\n# Add your published sitemap URL below.\n# Sitemap: https://example.com/sitemap.xml\n');
