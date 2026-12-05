const assert = require('node:assert/strict');
const vscode = require('vscode');
const { join } = require('node:path');
const { execFile } = require('node:child_process');

exports.run = async () => {
  const extension = vscode.extensions.getExtension('txvish.devsill');
  assert.ok(extension, 'Dev extension is visible from an empty extensions profile');
  const memoryBefore = process.memoryUsage().rss;
  const before = performance.now();
  const { activationMs } = await extension.activate();
  const wall = performance.now() - before;
  const commands = await vscode.commands.getCommands(true);
  for (const item of extension.packageJSON.contributes.commands) {
    assert.ok(commands.includes(item.command), 'Missing command ' + item.command);
  }
  for (const item of ['editor.action.formatDocument','editor.action.formatSelection','editor.action.organizeImports','workbench.action.gotoSymbol','workbench.view.scm','workbench.view.testing.focus','workbench.view.debug']) assert.ok(commands.includes(item), 'Missing native command ' + item);
  const trusted = process.env.DEVSILL_EXPECT_RESTRICTED !== '1';
  assert.equal(vscode.workspace.isTrusted, trusted);
  if (!trusted) {
    const fixture = vscode.workspace.workspaceFolders[0].uri;
    const file = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(fixture, 'sample.js'));
    await vscode.window.showTextDocument(file);
    await vscode.commands.executeCommand('devsill.run');
    assert.equal(vscode.window.activeTextEditor.document, file);
  }
  console.log('host check: workspaceTrusted=' + vscode.workspace.isTrusted + ', expectedRestricted=' + !trusted);
  console.log('host measurements: activation ' + activationMs.toFixed(2) + ' ms; activation request ' + wall.toFixed(2) + ' ms; RSS delta ' + ((process.memoryUsage().rss - memoryBefore) / 1048576).toFixed(2) + ' MiB');
  const python = await vscode.workspace.openTextDocument({ language: 'python', content: 'def add(a,b):\n return a+b\n' });
  await vscode.window.showTextDocument(python);
  const edits = await vscode.commands.executeCommand('vscode.executeFormatDocumentProvider', python.uri, { tabSize: 4, insertSpaces: true });
  const expectedPython = 'def add(a, b):\n    return a + b\n';
  assert.equal(edits[0].newText.replace(/\r\n/g, '\n'), expectedPython);
  await vscode.commands.executeCommand('devsill.format');
  assert.equal(python.getText().replace(/\r\n/g, '\n'), expectedPython);
  const markdown = await vscode.workspace.openTextDocument({ language: 'markdown', content: '# Devsill smoke test\n' });
  await vscode.window.showTextDocument(markdown);
  const markdownExtension = vscode.extensions.getExtension('vscode.markdown-language-features');
  if (markdownExtension) {
    await markdownExtension.activate();
    assert.ok((await vscode.commands.getCommands(true)).includes('markdown.showPreviewToSide'));
  }
  await vscode.commands.executeCommand('devsill.editorConfig');
  assert.match(vscode.window.activeTextEditor.document.getText(), /^root = true\n/);
  await vscode.commands.executeCommand('devsill.credits');
  assert.match(vscode.window.activeTextEditor.document.getText(), /Feature inspirations/);
  await vscode.commands.executeCommand('devsill.boilerplate');
  assert.match(vscode.window.activeTextEditor.document.getText(), /^<!doctype html>/);
  assert.equal(vscode.window.activeTextEditor.document.languageId, 'html');
  await vscode.commands.executeCommand('devsill.preview');
  assert.ok(vscode.window.tabGroups.all.some(group => group.tabs.some(tab => tab.label.includes('Static HTML'))));
  const fixture = vscode.workspace.workspaceFolders[0].uri;
  const document = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(fixture, 'sample.json'));
  const editor = await vscode.window.showTextDocument(document);
  editor.selection = new vscode.Selection(document.positionAt(0), document.positionAt(document.getText().length));
  await vscode.commands.executeCommand('devsill.workbench');
  assert.ok(vscode.window.tabGroups.all.some(group => group.tabs.some(tab => tab.label.includes('Workbench'))));
  await vscode.commands.executeCommand('workbench.view.extension.devsill');
  if (process.env.DEVSILL_CAPTURE && trusted) {
    await vscode.commands.executeCommand('workbench.action.editorLayoutSingle');
    await vscode.commands.executeCommand('workbench.action.closeAuxiliaryBar');
    await vscode.commands.executeCommand('workbench.view.extension.devsill');
    await new Promise(resolve => setTimeout(resolve, 950));
    const capturePath = join(process.env.DEVSILL_CAPTURE, 'devsill-workbench.png');
    const capture = 'from PIL import ImageGrab; import os,sys; ImageGrab.grab(xdisplay=os.environ["DISPLAY"]).save(sys.argv[1])';
    await new Promise((resolve, reject) => execFile(process.env.DEVSILL_CAPTURE_PYTHON || 'python3', ['-c', capture, capturePath], error => error ? reject(error) : resolve()));

  }
  console.log('host smoke: command registration, sidebar, generated HTML, static preview, workbench');
};
