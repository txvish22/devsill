import * as vscode from 'vscode';
import { ToolPanels, controls, output } from '../ui/views';
import { operations, limit } from './data';
import { untitled, work } from '../core/shared';
import { redact } from './text';

const textField = (id: string, label: string, attributes = '') => `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" name="${id}" ${attributes}></textarea></div>`;
const inputField = (id: string, label: string, attributes = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attributes}></div>`;
const button = (id: string, label: string) => `<button type="button" class="secondary" id="${id}">${label}</button>`;

export function workbench(context: vscode.ExtensionContext, panels: ToolPanels) {
  const editor = vscode.window.activeTextEditor;
  const selected = editor?.document.getText(editor.selection) ?? '';
  panels.open({
    kind: 'workbench', title: 'Devsill · Workbench',
    init: { operations: [...Object.entries(operations).map(([id, op]) => [id, op.label]), ['regex', 'Regex matching and replacement']], input: Buffer.byteLength(selected) <= limit ? selected : '' },
    body: `<main><h1>Text and data workbench</h1><form id="form">
      <div class="bar field"><div><label for="operation">Operation</label><select id="operation" name="operation"></select></div>${button('selection', 'Use selection')}</div>
      ${textField('input', 'Input', 'maxlength="262144" spellcheck="false" rows="8"')}
      <div id="regex" hidden><div class="grid">${inputField('pattern','Regex pattern','disabled maxlength="2048" spellcheck="false"')}${inputField('flags','Flags','disabled value="g" maxlength="7" spellcheck="false"')}</div>
      <label class="inline-option"><input type="checkbox" name="replace" value="yes" disabled> Preview replacement</label>
      ${inputField('replacement','Replacement','disabled maxlength="1024" spellcheck="false"')}</div>
      ${controls('Run')}${output}</form></main>`,
    async execute(msg, signal) {
      const { operation, input } = msg;
      if (typeof operation !== 'string' || typeof input !== 'string' || Buffer.byteLength(input) > limit) throw new Error('Enter up to 256 KiB of text.');
      if (operation === 'regex') {
        if (typeof msg.pattern !== 'string' || msg.pattern.length > 2048 || typeof msg.flags !== 'string' || msg.flags.length > 7 ||
          (msg.replace === 'yes' && (typeof msg.replacement !== 'string' || msg.replacement.length > 1024))) throw new Error('Check the pattern, flags and replacement limits.');
        return { result: await work(context, { kind: 'regex', input, pattern: msg.pattern, flags: msg.flags, replacement: msg.replace === 'yes' ? msg.replacement : undefined }, signal) };
      }
      if (!Object.hasOwn(operations, operation)) throw new Error('Select a supported operation.');
      return { result: await work(context, { kind: 'data', action: operation, input }, signal), language: operations[operation].language };
    },
  });
}

export async function redactSelection(panels: ToolPanels) {
  const editor = vscode.window.activeTextEditor;
  const selected = editor?.document.getText(editor.selection.isEmpty ? undefined : editor.selection);
  if (selected === undefined) throw new Error('Open a text document first.');
  if (Buffer.byteLength(selected) > limit) throw new Error('Select up to 256 KiB of text to redact.');
  const masked = redact(selected);
  if (masked === selected) { void vscode.window.showInformationMessage('Devsill found no match in its built-in redaction rules.'); return; }
  panels.open({
    kind: 'redact', title: 'Devsill · Redaction',
    body: `<main><h1>Redaction preview</h1><p>Review the output for secrets before copying. Detection uses built-in patterns.</p><form id="form">${controls('Show masked text')}${output}</form></main>`,
    async execute() { return { result: masked }; },
  });
}

export function promptTools(panels: ToolPanels) {
  panels.open({
    kind: 'prompt', title: 'Devsill · Prompts',
    body: `<main><h1>Prompt template</h1><p>Use {{variable}} fields. Provide variable values as a JSON object. The template runs locally.</p><form id="form">
      ${textField('input','Template','rows="7" maxlength="65536" placeholder="Explain {{topic}} with a short example."')}
      ${textField('variables','Variables','rows="4" maxlength="16384" placeholder=\'{"topic":"recursion"}\'')}
      <label class="inline-option"><input type="checkbox" name="redact" value="yes" checked> Apply built-in redaction patterns</label>
      ${controls('Render')}${output}</form></main>`,
    async execute(msg) {
      if (typeof msg.input !== 'string' || msg.input.length > 65536 || typeof msg.variables !== 'string' || msg.variables.length > 16384) throw new Error('Template or variables exceed the input limit.');
      let vars: Record<string, unknown>;
      try { vars = JSON.parse(msg.variables || '{}'); } catch { throw new Error('Variables must be valid JSON.'); }
      if (!vars || typeof vars !== 'object' || Array.isArray(vars) || Object.values(vars).some(value => typeof value !== 'string')) throw new Error('Use a JSON object with string values.');
      const missing = new Set<string>();
      const pattern = /\{\{([A-Za-z_][\w.-]*)\}\}/g;
      let length = msg.input.length;
      for (const match of msg.input.matchAll(pattern)) {
        if (!Object.hasOwn(vars, match[1])) { missing.add(match[1]); continue; }
        length += (vars[match[1]] as string).length - match[0].length;
        if (length > limit) throw new Error('Rendered template exceeds the text limit.');
      }
      if (missing.size) throw new Error('Missing variables: ' + [...missing].slice(0, 10).join(', '));
      const rendered = msg.input.replace(pattern, (_match, name) => vars[name] as string);
      if (Buffer.byteLength(rendered) > limit) throw new Error('Rendered template exceeds the text limit.');
      return { result: msg.redact === 'yes' ? redact(rendered) : rendered };
    },
  });
}

export function compareText(panels: ToolPanels) {
  panels.open({
    kind: 'compareText', title: 'Devsill · Compare text',
    body: `<main><h1>Compare text</h1><form id="form"><div class="grid">${textField('left','Original','maxlength="262144" rows="10"')}${textField('right','Modified','maxlength="262144" rows="10"')}</div>
    ${controls('Open diff')}${output}</form></main>`,
    async execute(msg) {
      if (typeof msg.left !== 'string' || typeof msg.right !== 'string' || [msg.left, msg.right].some(s => Buffer.byteLength(s) > limit)) throw new Error('Each text must be at most 256 KiB.');
      const left = await vscode.workspace.openTextDocument({ content: msg.left });
      const right = await vscode.workspace.openTextDocument({ content: msg.right });
      await vscode.commands.executeCommand('vscode.diff', left.uri, right.uri, 'Devsill · Text comparison');
      return { result: msg.left === msg.right ? 'The texts are identical.' : 'The texts differ. See the diff editor.' };
    },
  });
}

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;
const requestLimit = 256 * 1024;
const responseLimit = 1024 * 1024;
type Draft = { method: string; url: string };
export function requestUrl(value: unknown): URL {
  if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u0020\u007f]/.test(value.trim())) throw new Error('Enter a valid HTTP(S) URL.');
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a full URL including http:// or https://.'); }
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use HTTP(S) and enter credentials separately.');
  return url;
}
export function requestHeaders(value: unknown) {
  if (typeof value !== 'string' || value.length > 8192) throw new Error('Headers must be at most 8 KiB.');
  const result = new Headers();
  for (const line of value.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const separator = line.indexOf(':');
    if (separator < 1) throw new Error('Enter headers as Name: value, one per line.');
    const key = line.slice(0, separator).trim().toLowerCase();
    const content = line.slice(separator + 1).trim();
    if (/^(?:host|connection|content-length|transfer-encoding|upgrade|proxy-.*|expect|te|trailer)$/.test(key)) throw new Error('Transport headers are managed by Devsill.');
    try { result.append(key, content); } catch { throw new Error('A header name or value is invalid.'); }
  }
  return result;
}
async function readResponse(response: Response, signal: AbortSignal) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  try {
    while (!signal.aborted) {
      const data = await reader.read();
      if (data.done) break;
      size += data.value.byteLength;
      if (size > responseLimit) throw new Error('Response exceeded 1 MiB.');
      body += decoder.decode(data.value, { stream: true });
    }
    return body + decoder.decode();
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function apiClient(context: vscode.ExtensionContext, panels: ToolPanels) {
  const getKey = (url: URL) => 'bearer:' + url.origin;
  const pickDraft = async () => {
    const list = context.globalState.get<{ name: string; draft: Draft }[]>('requests', []);
    return vscode.window.showQuickPick(list.map(entry => ({ label: entry.name, entry })), { placeHolder: 'Select a saved HTTP endpoint' });
  };
  panels.open({
    kind: 'api', title: 'Devsill · HTTP',
    body: `<main><h1>HTTP client</h1><p>Requests go to the URL you enter. Redirects require a new request.</p><form id="form">
      <div class="bar field"><label for="method">Method</label><div><select id="method" name="method">${methods.map(m => '<option>' + m + '</option>').join('')}</select></div></div>
      ${inputField('url','URL','required maxlength="4096" spellcheck="false" placeholder="http://localhost:3000/api"')}
      ${textField('headers','Headers (one Name: value per line)','maxlength="8192" spellcheck="false" rows="3"')}
      ${textField('body','Request body','maxlength="262144" spellcheck="false" rows="5"')}
      <label class="inline-option"><input type="checkbox" name="token" value="yes"> Include saved Bearer token for this HTTPS origin</label>
      <details><summary>Collections and credentials</summary><div class="bar">${button('saveRequest','Save endpoint')}${button('loadRequest','Load endpoint')}${button('deleteRequest','Delete saved endpoint')}${button('saveToken','Set token for origin')}${button('clearToken','Clear token for origin')}</div>
      <p>Saved endpoints keep the method and path. Query strings, headers and bodies stay in this tab.</p></details>
      ${controls('Send request')}${output}</form></main>`,
    actions: {
      async saveToken(msg) {
        const url = requestUrl(msg.url);
        if (url.protocol !== 'https:') throw new Error('Saved credentials require HTTPS.');
        const secret = await vscode.window.showInputBox({ prompt: 'Bearer token for ' + url.origin, password: true, validateInput: value => /^[A-Za-z0-9._~+\/-]+=*$/.test(value) && value.length <= 8192 ? undefined : 'Enter a valid Bearer token, up to 8 KiB.' });
        if (!secret) return;
        await context.secrets.store(getKey(url), secret);
        return 'Token stored for ' + url.origin + '.';
      },
      async clearToken(msg) { const url = requestUrl(msg.url); await context.secrets.delete(getKey(url)); return 'Token cleared for ' + url.origin + '.'; },
      async saveRequest(msg) {
        const url = requestUrl(msg.url);
        if (!methods.some(m => m === msg.method)) throw new Error('Select a supported method.');
        const name = (await vscode.window.showInputBox({ prompt: 'Endpoint name', validateInput: s => s.trim() && s.length <= 80 ? undefined : 'Enter a name up to 80 characters.' }))?.trim();
        if (!name) return;
        const current = context.globalState.get<{ name: string; draft: Draft }[]>('requests', []);
        if (current.some(row => row.name === name)) throw new Error('An endpoint with that name already exists.');
        if (current.length >= 50) throw new Error('Saved endpoints are limited to 50.');
        const setting = await vscode.window.showWarningMessage('Save this endpoint path in local extension settings?', { modal: true }, 'Save');
        if (setting !== 'Save') return;
        const latest = context.globalState.get<{ name: string; draft: Draft }[]>('requests', []);
        if (latest.length >= 50 || latest.some(row => row.name === name)) throw new Error('Endpoint collection changed. Try again.');
        await context.globalState.update('requests', [...latest, { name, draft: { method: msg.method as string, url: url.origin + url.pathname } }]);
        return 'Endpoint saved.';
      },
      async loadRequest() { const chosen = await pickDraft(); return chosen ? { ...chosen.entry.draft, body: '', headers: '', token: '' } : undefined; },
      async deleteRequest() {
        const chosen = await pickDraft();
        if (!chosen) return;
        const confirm = await vscode.window.showWarningMessage('Delete saved endpoint ' + chosen.label + '?', { modal: true }, 'Delete');
        if (confirm !== 'Delete') return;
        const current = context.globalState.get<{ name: string; draft: Draft }[]>('requests', []);
        await context.globalState.update('requests', current.filter(entry => entry.name !== chosen.label));
        return 'Endpoint deleted.';
      },
    },
    async execute(msg, signal) {
      const url = requestUrl(msg.url);
      const method = methods.find(m => m === msg.method);
      if (!method) throw new Error('Select a supported HTTP method.');
      if (typeof msg.body !== 'string' || Buffer.byteLength(msg.body) > requestLimit) throw new Error('Request body exceeds 256 KiB.');
      if (msg.body && (method === 'GET' || method === 'HEAD')) throw new Error(method + ' requests need an empty body.');
      const headers = requestHeaders(msg.headers);
      if (url.protocol === 'http:' && (msg.token === 'yes' || headers.has('authorization') || headers.has('cookie'))) throw new Error('Use HTTPS for authentication headers or cookies.');
      if (msg.token === 'yes') {
        const bearer = await context.secrets.get(getKey(url));
        if (!bearer) throw new Error('Set a Bearer token for this origin first.');
        if (headers.has('authorization')) throw new Error('Use one authorization method per request.');
        headers.set('Authorization', 'Bearer ' + bearer);
      }
      const timeout = AbortSignal.timeout(10000);
      const requestSignal = AbortSignal.any([signal, timeout]);
      const start = performance.now();
      let response: Response;
      try { response = await fetch(url, { method, headers, body: msg.body || undefined, redirect: 'manual', signal: requestSignal, credentials: 'omit' }); }
      catch { throw new Error(signal.aborted ? 'Cancelled.' : timeout.aborted ? 'Request timed out after 10 seconds.' : 'Request failed. Check the URL, connectivity and server certificate.'); }
      let body: string;
      try { body = await readResponse(response, requestSignal); }
      catch (error) {
        if (requestSignal.aborted) throw new Error(signal.aborted ? 'Cancelled.' : 'Request timed out after 10 seconds.');
        throw new Error(error instanceof Error && error.message === 'Response exceeded 1 MiB.' ? error.message : 'Could not read the response.');
      }
      if (response.headers.get('content-type')?.toLowerCase().includes('json')) {
        try { const pretty = JSON.stringify(JSON.parse(body), null, 2); if (pretty.length <= responseLimit) body = pretty; } catch { /* Show original response text. */ }
      }
      const fields = [...response.headers].map(([name, value]) => name + ': ' + (['set-cookie', 'set-cookie2'].includes(name) ? '[masked]' : value));
      return { result: response.status + ' ' + response.statusText + ' · ' + Math.round(performance.now() - start) + ' ms\n' + fields.join('\n') + '\n\n' + body };
    },
  });
}
