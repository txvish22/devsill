const { downloadAndUnzipVSCode } = require('@vscode/test-electron');
const { mkdtemp, mkdir, rm, writeFile } = require('node:fs/promises');
const { spawn } = require('node:child_process');
const { join, resolve } = require('node:path');
const { tmpdir } = require('node:os');

function launch(executable, args, expectedRestricted) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, DEVSILL_EXPECT_RESTRICTED: expectedRestricted ? '1' : '0' };
    const child = spawn(executable, args, { stdio: 'inherit', env, timeout: 120000, windowsHide: true });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error('VS Code extension-host smoke test exited with ' + (signal ?? code)));
    });
  });
}

(async () => {
  const root = resolve(__dirname, '..');
  const executable = process.env.DEVSILL_CODE || await downloadAndUnzipVSCode({ version: '1.104.3' });
  const path = await mkdtemp(join(tmpdir(), 'devsill-host-'));
  const fixture = join(root, 'test/fixtures/workspace');
  const launchArgs = [
    fixture, '--skip-welcome', '--skip-release-notes', '--disable-updates', '--disable-telemetry',
    '--disable-gpu', '--no-sandbox', '--disable-gpu-sandbox', '--extensions-dir', join(path, 'extensions'),
    '--extensionDevelopmentPath=' + root, '--extensionTestsPath=' + join(root, 'test/extension-host.cjs'),
  ];
  if (process.env.DEVSILL_HEADLESS === '1') launchArgs.push('--ozone-platform=headless');
  await mkdir(join(path, 'extensions'));
  try {
    // Launch directly because runTests() always adds --disable-workspace-trust.
    for (const restricted of [false, true]) {
      const profile = join(path, restricted ? 'restricted' : 'trusted');
      const args = [...launchArgs, '--user-data-dir', profile];
      const userDir = join(profile, 'User');
      await mkdir(userDir, { recursive: true });
      await writeFile(join(userDir, 'settings.json'), JSON.stringify({
        'security.workspace.trust.startupPrompt': 'never',
        'workbench.startupEditor': 'none',
        'workbench.colorTheme': 'Dark Modern',
        'git.openRepositoryInParentFolders': 'never',
      }));
      if (!restricted) args.push('--disable-workspace-trust');
      await launch(executable, args, restricted);
    }
  } finally { await rm(path, { force: true, recursive: true, maxRetries: 5 }); }
})().catch(error => { console.error(error); process.exitCode = 1; });
