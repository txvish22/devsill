const assert = require('node:assert/strict');
const { Worker } = require('node:worker_threads');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { test, before, after } = require('node:test');
const { build } = require('esbuild');

let temp, data, text, editor, tools, web, companions;
before(async () => {
  temp = await mkdtemp(join(tmpdir(), 'devsill-unit-'));
  await build({
    entryPoints: ['src/modules/data.ts','src/modules/text.ts','src/modules/editor.ts','src/modules/tools.ts','src/modules/web.ts','src/modules/companions.ts'],
    bundle: true, target: 'node22', platform: 'node', format: 'cjs', outdir: temp,
    plugins: [{ name: 'vscode-mock', setup(build) {
      build.onResolve({ filter: /^vscode$/ }, () => ({ path: 'vscode', namespace: 'test' }));
      build.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'for (const key of ["workspace", "window", "commands", "extensions"]) Object.defineProperty(exports, key, { enumerable: true, get() { return globalThis.devsillMockVSCode?.[key]; } });' }));
    }}],
  });
  data = require(join(temp, 'data.js'));
  text = require(join(temp, 'text.js'));
  editor = require(join(temp, 'editor.js'));
  tools = require(join(temp, 'tools.js'));
  web = require(join(temp, 'web.js'));
  companions = require(join(temp, 'companions.js'));
});
after(async () => { if (temp) await rm(temp, { recursive: true, force: true }); });

test('JSON format, minify and error handling', () => {
  assert.equal(data.runOperation('json', '{"a":1}'), '{\n  "a": 1\n}');
  assert.equal(data.runOperation('minify', '{ "a": 1 }'), '{"a":1}');
  assert.throws(() => data.runOperation('validate', '{'));
  assert.throws(() => data.runOperation('__proto__', ''));
  assert.throws(() => data.runOperation('json', ' '.repeat(data.limit + 1)));
});
test('JSON pointers escape path separators and bound large results', () => {
  const output = JSON.parse(data.runOperation('jsonPaths', '{"a/b":{"~name":[null]}}'));
  assert.deepEqual(output.entries, [
    { pointer: '', type: 'object' },
    { pointer: '/a~1b', type: 'object' },
    { pointer: '/a~1b/~0name', type: 'array' },
    { pointer: '/a~1b/~0name/0', type: 'null' },
  ]);
  const large = JSON.parse(data.runOperation('jsonPaths', JSON.stringify(Array(600).fill(0))));
  assert.equal(large.entries.length, 512);
  assert.equal(large.truncated, true);
});
test('package reports group names without emitting dependency URLs', () => {
  const output = data.runOperation('packageDeps', '{"dependencies":{"b":"https://credential.example","a":"1.2.3"},"devDependencies":{"dev":"latest"}}');
  assert.deepEqual(JSON.parse(output), { dependencies: ['a', 'b'], devDependencies: ['dev'], peerDependencies: [], optionalDependencies: [] });
  assert.doesNotMatch(output, /credential|https/);
  assert.throws(() => data.runOperation('packageDeps', '{"dependencies":[]}'));
});
test('companion launcher requires an installed declared action and Workspace Trust', async () => {
  let installed, trusted = true, executed = [];
  globalThis.devsillMockVSCode = {
    workspace: { get isTrusted() { return trusted; } },
    extensions: { getExtension: () => installed },
    window: { showQuickPick: async picks => picks[0], showInformationMessage: async () => 'Open in Extensions' },
    commands: { executeCommand: async (...args) => { executed.push(args); } },
  };
  try {
    await companions.launchCompanion();
    assert.deepEqual(executed, [['workbench.extensions.search', '@id:mhutchie.git-graph']]);
    installed = { packageJSON: { contributes: { commands: [{ command: 'git-graph.view' }] } } };
    executed = [];
    trusted = false;
    await assert.rejects(() => companions.launchCompanion(), /trusted workspace/i);
    assert.deepEqual(executed, []);
    trusted = true;
    await companions.launchCompanion();
    assert.deepEqual(executed, [['git-graph.view']]);
  } finally {
    delete globalThis.devsillMockVSCode;
  }
});
test('CSV supports escaped quotes, CRLF, embedded lines and safe keys', () => {
  const source = '__proto__,message\r\nx,"line one\n""line two"""\r\n';
  assert.deepEqual(JSON.parse(data.runOperation('csv', source)), [JSON.parse('{"__proto__":"x","message":"line one\\n\\"line two\\""}')]);
  assert.equal(data.runOperation('toCsv', '[{"a":"Hi, Bob","b":1},{"b":null}]'), 'a,b\n"Hi, Bob",1\n,');
  assert.throws(() => data.runOperation('csv', 'a,a\n1,2'));
  assert.throws(() => data.runOperation('csv', 'a,b\n"never ends'));
});
test('YAML, TOML and XML converters use controlled parsing', () => {
  assert.deepEqual(JSON.parse(data.runOperation('yaml', 'root:\n  isReady: true')), { root: { isReady: true } });
  assert.throws(() => data.runOperation('yaml', 'a: &a [x]\nb: *a'));
  assert.deepEqual(JSON.parse(data.runOperation('toml', '[db]\nport = 3000')), { db: { port: 3000 } });
  assert.match(data.runOperation('xml', '<r><n>x</n></r>'), /<n>x<\/n>/);
  assert.throws(() => data.runOperation('xml', '<!DOCTYPE r><r/>'));
  assert.throws(() => data.runOperation('xml', '<r></x>'));
});
test('Base64 and Unicode round trips with strict decoding', () => {
  assert.equal(data.runOperation('unb64', data.runOperation('b64', 'café 𝄞')), 'café 𝄞');
  assert.throws(() => data.runOperation('unb64', 'a='));
  assert.throws(() => data.runOperation('unb64', '/w=='));
  assert.equal(data.runOperation('unhtml', '&amp; &apos; &#x1F642; &#0;'), "& ' 🙂 &#0;");
});
test('Hashes, password lengths, colors and timestamps', () => {
  assert.equal(data.runOperation('sha256', ''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.match(data.runOperation('uuid', ''), /^[0-9a-f-]{36}$/);
  assert.equal(data.runOperation('password', '50').length, 50);
  assert.throws(() => data.runOperation('password', '0'));
  assert.match(data.runOperation('color', '#abc'), /#aabbcc/);
  assert.throws(() => data.runOperation('color', 'rgb(999,0,0)'));
  assert.match(data.runOperation('timestamp', '0'), /^1970-01-01T00:00:00.000Z/);
  assert.throws(() => data.runOperation('timestamp', 'tomorrow'));
});
test('JWT reports signature status and validates boundaries', () => {
  const enc = s => Buffer.from(s).toString('base64url');
  assert.match(data.runOperation('jwt', enc('{"alg":"none"}') + '.' + enc('{"test":true}') + '.'), /Signature unverified/);
  assert.throws(() => data.runOperation('jwt', 'bad'));
});
test('Line transformations preserve CRLF and final newline', () => {
  const t = text.transformations;
  assert.equal(t['Sort lines']('c\r\na\r\nb\r\n'), 'a\r\nb\r\nc\r\n');
  assert.equal(t['Remove duplicate lines']('a\nb\na'), 'a\nb');
  assert.equal(t['snake_case']('HTTPExampleResponse'), 'http_example_response');
});
test('Redaction masks tokens, private keys and quoted assignments', () => {
  const source = 'password = "synthetic passphrase"\nTOKEN=ghp_' + 'A'.repeat(36) + '\nBearer exampletoken123\n-----BEGIN PRIVATE KEY-----\nFAKE\n-----END PRIVATE KEY-----\nsecret=process.env.SECRET';
  const result = text.redact(source);
  for (const sensitive of ['synthetic passphrase', 'ghp_', 'exampletoken123', '\nFAKE\n']) assert.ok(!result.includes(sensitive));
  assert.match(result, /secret=process\.env\.SECRET/);
});
test('task comment labels cover common comment styles and limit text', () => {
  assert.equal(editor.commentTask('  /* FIXME: handle partial reads */'), 'FIXME · handle partial reads');
  assert.equal(editor.commentTask('<!-- TODO document usage -->'), 'TODO · document usage');
  assert.equal(editor.commentTask('const task = TODO_VALUE'), undefined);
  assert.equal(editor.commentTask('  # HACK'), 'HACK');
  assert.equal(editor.commentTask('// TODO ' + 'x'.repeat(500)).length, 147);
});
test('Markdown outline skips fences and disambiguates headings', () => {
  const markdown = '# Title\n## Intro\n~~~md\n## Skip\n~~~\n### API\n## Intro\n## Intro-1';
  assert.equal(editor.outline(markdown), '- [Intro](#intro)\n  - [API](#api)\n- [Intro](#intro-1)\n- [Intro-1](#intro-1-1)');
});
test('HTML sanitizer strips URL-bearing markup and active content', () => {
  const document = '<main><h1>Works</h1><base href="https://example.test/"><meta http-equiv="refresh" content="0;url=x"><a href="https://example.test/">Visible</a><img src=x onerror=alert(1)><script>SHOULDNOTSHOW</script><svg>UNSAFE</svg><iframe src=x></iframe></main>';
  const clean = web.sanitizePreview(document);
  assert.match(clean, /<h1>Works<\/h1>/);
  assert.match(clean, /Visible/);
  assert.doesNotMatch(clean, /https|alert|SHOULDNOTSHOW|UNSAFE|iframe|http-equiv| onerror/i);
});
test('HTTP request URL and header validation', () => {
  assert.equal(tools.requestUrl('https://example.test/a?q=1').origin, 'https://example.test');
  assert.throws(() => tools.requestUrl('file:///etc/example'));
  assert.throws(() => tools.requestUrl('https://a:b@example.test'));
  assert.throws(() => tools.requestUrl('http://example.test/\nx'));
  assert.equal(tools.requestHeaders('Accept: application/json').get('accept'), 'application/json');
  assert.throws(() => tools.requestHeaders('Host: elsewhere'));
  assert.throws(() => tools.requestHeaders('Content-Length: 120'));
});
test('HTTP action reports status without following redirects or leaking cookie headers', async () => {
  let client, captured;
  const original = global.fetch;
  global.fetch = async (url, options) => {
    captured = { url, options };
    return new Response('{"ok":true}', { status: 302, statusText: 'Found', headers: { 'content-type': 'application/json', 'set-cookie': 'session=demo', location: 'https://elsewhere.test' } });
  };
  try {
    tools.apiClient({ secrets: { get: async () => 'synthetic-token' } }, { open(tool) { client = tool; } });
    const result = await client.execute({ url: 'https://example.test/api', method: 'POST', body: '{}', headers: 'Content-Type: application/json', token: 'yes' }, new AbortController().signal);
    assert.equal(captured.options.redirect, 'manual');
    assert.equal(captured.options.headers.get('authorization'), 'Bearer synthetic-token');
    assert.match(result.result, /^302 Found/);
    assert.match(result.result, /set-cookie: \[masked\]/);
    assert.match(result.result, /"ok": true/);
    assert.doesNotMatch(result.result, /session=demo|synthetic-token/);
    await assert.rejects(() => client.execute({ url: 'http://example.test', method: 'GET', body: '', headers: 'Authorization: Bearer demo' }, new AbortController().signal), /HTTPS/);
  } finally { global.fetch = original; }
});
test('HTTP action caps response bodies and rejects failed requests', async () => {
  let client;
  const original = global.fetch;
  const msg = { url: 'https://example.test', method: 'GET', body: '', headers: '' };
  try {
    tools.apiClient({}, { open(tool) { client = tool; } });
    global.fetch = async () => new Response('x'.repeat(1024 * 1024 + 1));
    await assert.rejects(client.execute(msg, new AbortController().signal), /exceeded 1 MiB/);
    global.fetch = async () => { throw new Error('internal error'); };
    await assert.rejects(client.execute(msg, new AbortController().signal), /Request failed/);
  } finally { global.fetch = original; }
});
function worker(data) {
  return new Promise((resolve, reject) => {
    const child = new Worker(join(__dirname, '../dist/worker.js'), { workerData: data });
    const timer = setTimeout(() => { void child.terminate(); reject(new Error('Worker timeout')); }, 3000);
    child.once('message', message => { clearTimeout(timer); void child.terminate(); resolve(message); });
    child.once('error', error => { clearTimeout(timer); reject(error); });
  });
}
test('Worker entry point handles valid, invalid and malformed inputs', async () => {
  assert.deepEqual(await worker({ kind: 'data', action: 'minify', input: '[1, 2, 3]' }), { result: '[1,2,3]' });
  assert.equal(typeof (await worker({ kind: 'data', action: 'missing', input: '' })).error, 'string');
  const matches = JSON.parse((await worker({ kind: 'regex', input: 'abc def', pattern: '(\\w+)', flags: 'g' })).result);
  assert.equal(matches.shown, 2);
  assert.deepEqual(await worker({ kind: 'regex', input: 'abc def', pattern: '\\w+', flags: 'g', replacement: 'x' }), { result: 'x x' });
  assert.equal(typeof (await worker({ kind: 'regex', input: 'abc', pattern: '[', flags: 'g' })).error, 'string');
});
test('SQLite worker lists ordinary tables, preserves big integers, and validates selection', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const path = join(temp, 'demo.db');
  const database = new DatabaseSync(path);
  database.exec('CREATE TABLE "with space" (id INTEGER PRIMARY KEY, label TEXT, sample BLOB); CREATE VIEW v AS SELECT * FROM "with space"; INSERT INTO "with space" VALUES (9007199254740993, \'hello\', x\'4a\');');
  database.close();
  const initial = await readFile(path);
  const list = await worker({ kind: 'sqlite', path, action: 'list' });
  assert.deepEqual(JSON.parse(list.result).tables, [{ name: 'with space', columns: 3 }]);
  const result = await worker({ kind: 'sqlite', path, action: 'rows', table: 'with space', page: 1 });
  assert.deepEqual(JSON.parse(result.result).rows, [{ id: '9007199254740993', label: 'hello', sample: '[1 byte BLOB]' }]);
  assert.equal(typeof (await worker({ kind: 'sqlite', path, action: 'rows', table: 'v', page: 1 })).error, 'string');
  assert.deepEqual(await readFile(path), initial);
});
