const { runTests } = require('@vscode/test-electron');
const { mkdtemp, mkdir, rm, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { tmpdir } = require('node:os');

(async () => {
  const root = resolve(__dirname, '..');
  const path = await mkdtemp(join(tmpdir(), 'devsill-host-'));
  const fixture = join(root, 'test/fixtures/workspace');
  const launchArgs = [fixture, '--skip-welcome', '--skip-release-notes', '--disable-updates', '--disable-telemetry', '--disable-gpu', '--no-sandbox', '--user-data-dir', join(path,'data'), '--extensions-dir', join(path,'extensions')];
  if (process.env.DEVSILL_HEADLESS === '1') launchArgs.push('--ozone-platform=headless');
  await mkdir(join(path, 'extensions'));
  try {
    for (const restricted of [false, true]) {
      const args = [...launchArgs];
      const index = args.indexOf('--user-data-dir') + 1;
      args[index] += restricted ? '-restricted' : '-trusted';
      if (!restricted) args.push('--disable-workspace-trust');
      else {
        const userDir = join(args[index], 'User');
        await mkdir(userDir, { recursive: true });
        await writeFile(join(userDir, 'settings.json'), JSON.stringify({ 'security.workspace.trust.startupPrompt': 'never' }));
      }
      await runTests({
        vscodeExecutablePath: process.env.DEVSILL_CODE || undefined,
        version: '1.104.3',
        extensionDevelopmentPath: root,
        extensionTestsPath: join(root, 'test/extension-host.cjs'),
        launchArgs: args,
        extensionTestsEnv: { DEVSILL_EXPECT_RESTRICTED: restricted ? '1' : '0' },
      });
    }
  } finally { await rm(path, { force: true, recursive: true, maxRetries: 5 }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
