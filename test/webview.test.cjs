const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { parseHTML } = require('linkedom');

const script = readFileSync('media/view.js', 'utf8');
function testView(body) {
  const { document, window } = parseHTML('<html>' + body + '</html>');
  const messages = [];
  const webview = { postMessage: data => messages.push(JSON.parse(JSON.stringify(data))) };
  runInNewContext(script, { document, window, acquireVsCodeApi: () => webview, Option: function(label, value) {
    const option = document.createElement('option');
    option.textContent = label;
    option.value = value;
    return option;
  }, FormData: function() { return []; } });
  const emit = data => { const event = new window.Event('message'); event.data = data; window.dispatchEvent(event); };
  return { document, messages, emit };
}

test('Dashboard initializes, searches, favorites and handles a restricted action', () => {
  const { document, messages, emit } = testView(`<body data-view="dashboard"><p id="workspace"></p><input id="search"><select id="category"><option value="" selected>All</option></select><button id="favorites"></button><button id="recent"></button><p id="status"></p><ul id="actions"></ul></body>`);
  assert.deepEqual(messages[0], { type: 'ready' });
  emit({ type: 'dashboard', workspace: '<img src=x>', language: 'json', trusted: false, favorites: ['workbench'], recent: [], actions: [
    { id: 'workbench', label: 'Text tools', keywords: 'format json', category: 'Data' },
    { id: 'run', label: 'Run file', keywords: 'execute', category: 'Run', trust: true },
  ] });
  assert.equal(document.querySelector('#workspace img'), null);
  const search = document.querySelector('#search');
  search.value = 'format json';
  search.oninput();
  assert.equal(document.querySelectorAll('li').length, 1);
  document.querySelector('.action').onclick();
  document.querySelector('.star').onclick();
  assert.deepEqual(messages.slice(1), [{ type: 'run', id: 'workbench' }, { type: 'favorite', id: 'workbench' }]);
  search.value = 'run';
  search.oninput();
  assert.equal(document.querySelector('.action').disabled, true);
});
test('Workbench posts an explicit request and escapes displayed output', () => {
  const { document, messages, emit } = testView(`<body data-view="workbench"><form id="form"><button id="execute"></button><button id="cancel"></button><button id="copy"></button><button id="open"></button><textarea id="input"></textarea><select id="operation"></select><div id="regex"><input></div><span id="status"></span><pre id="output"></pre></form></body>`);
  emit({ type: 'init', value: { operations: [['json', 'Format JSON']], input: '{"ok":true}' } });
  assert.equal(document.querySelector('#input').value, '{"ok":true}');
  document.querySelector('#form').onsubmit({ preventDefault() {} });
  assert.equal(messages.at(-1).type, 'execute');
  emit({ type: 'busy', value: true });
  assert.equal(document.querySelector('#execute').disabled, true);
  emit({ type: 'result', text: '<img src=secret>' });
  assert.equal(document.querySelector('#output').textContent, '<img src=secret>');
  assert.equal(document.querySelector('#output img'), null);
  assert.equal(document.querySelector('#copy').disabled, false);
});
