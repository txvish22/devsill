import * as vscode from 'vscode';
import { actions } from './core/catalog';
import { requireTrust, timer, untitled } from './core/shared';
import { Dashboard } from './ui/dashboard';
import { ToolPanels } from './ui/views';

type Command = () => unknown;
export function activate(context: vscode.ExtensionContext) {
  const started = performance.now();
  const log = vscode.window.createOutputChannel('Devsill');
  const processOutput = vscode.window.createOutputChannel('Devsill Run');
  const panels = new ToolPanels(context);
  let runner: import('./modules/process').Runner | undefined;
  const engine = async () => {
    const { Runner } = await import('./modules/process.js');
    return runner ??= new Runner(processOutput);
  };
  const native = (id: string, ...args: unknown[]) => () => vscode.commands.executeCommand(id, ...args);
  const formatEditor = async (selectionOnly: boolean) => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) throw new Error('Open a document to format.');
    if (selectionOnly && editor.selection.isEmpty) throw new Error('Select code to format first.');
    const version = editor.document.version;
    const edits = editor.document.languageId === 'python' && !selectionOnly
      ? (await import('./modules/python-format.js')).pythonFormattingEdits(editor.document)
      : await (await import('./modules/document-format.js')).bundledFormattingEdits(editor, selectionOnly);
    if (!edits) {
      throw new Error('Devsill has no built-in ' + (selectionOnly ? 'selection' : 'document') + ' formatter for ' + editor.document.languageId + '.');
    }
    if (editor.document.version !== version || (edits.length && !await editor.edit(builder => {
      for (const edit of edits) builder.replace(edit.range, edit.newText);
    }))) throw new Error('The document changed while formatting. Try again.');
    if (!edits.length) void vscode.window.setStatusBarMessage('Devsill · Already formatted', 3000);
  };
  const routes: Record<string, Command> = {
    workbench: async () => (await import('./modules/tools.js')).workbench(context, panels),
    compareText: async () => (await import('./modules/tools.js')).compareText(panels),
    edit: async () => (await import('./modules/editor.js')).edit(),
    format: () => formatEditor(false),
    formatSelection: () => formatEditor(true),
    imports: native('editor.action.organizeImports'),
    symbols: native('workbench.action.gotoSymbol'),
    todos: async () => (await import('./modules/editor.js')).todos(),
    workspaceTasks: async () => (await import('./modules/workspace.js')).workspaceTasks(),
    diagnostics: async () => (await import('./modules/editor.js')).diagnostics(),
    bookmark: async () => (await import('./modules/editor.js')).toggleBookmark(context),
    bookmarks: async () => (await import('./modules/editor.js')).bookmarks(context),
    run: async () => (await engine()).file(),
    scripts: async () => (await engine()).scripts(),
    stop: () => runner?.stop(),
    git: async () => (await import('./modules/process.js')).gitInspect(),
    changes: native('workbench.view.scm'),
    ignore: async () => (await import('./modules/editor.js')).ignore(),
    api: async () => (await import('./modules/tools.js')).apiClient(context, panels),
    database: async () => (await import('./modules/database.js')).inspectDatabase(context, panels),
    preview: async () => (await import('./modules/web.js')).preview(context),
    boilerplate: async () => (await import('./modules/web.js')).boilerplate(),
    robots: async () => (await import('./modules/web.js')).robots(),
    overview: async () => (await import('./modules/workspace.js')).overview(),
    editorConfig: async () => (await import('./modules/editor.js')).editorConfig(),
    compare: async () => (await import('./modules/workspace.js')).compareFiles(),
    checksum: async () => (await import('./modules/workspace.js')).checksum(),
    redact: async () => (await import('./modules/tools.js')).redactSelection(panels),
    invisiscan: async () => (await import('./modules/discovery.js')).invisiscan(),
    testing: native('workbench.view.testing.focus'),
    debug: native('workbench.view.debug'),
    readme: async () => (await import('./modules/editor.js')).readme(),
    toc: async () => (await import('./modules/editor.js')).toc(),
    markdown: native('markdown.showPreviewToSide'),
    infra: async () => (await import('./modules/workspace.js')).infrastructure(),
    prompt: async () => (await import('./modules/tools.js')).promptTools(panels),
    extensions: async () => (await import('./modules/discovery.js')).discover(context),
    newExtensions: async () => (await import('./modules/discovery.js')).discover(context, 'new'),
    recommendations: async () => (await import('./modules/discovery.js')).discover(context, 'recommendations'),
    credits: async () => (await import('./modules/discovery.js')).credits(context),
    companions: async () => (await import('./modules/companions.js')).launchCompanion(),
    installed: async () => (await import('./modules/discovery.js')).installed(),
    scratch: () => untitled(''),
    settings: native('workbench.action.openSettings', '@ext:txvish.devsill'),
  };
  const run = async (id: string) => {
    const action = actions.find(candidate => candidate.id === id);
    const route = routes[id];
    if (!action || !route) return;
    const end = timer(log, id);
    try {
      if ('trust' in action && action.trust) requireTrust();
      await route();
      await dashboard.record(id);
      end();
    } catch (error) {
      log.appendLine(id + ' failed');
      void vscode.window.showErrorMessage('Devsill · ' + (error instanceof Error ? error.message : 'Operation failed.'));
    }
  };
  const dashboard = new Dashboard(context, run);
  context.subscriptions.push(log, processOutput, panels, { dispose: () => runner?.dispose() },
    vscode.languages.registerDocumentFormattingEditProvider('python', {
      async provideDocumentFormattingEdits(document, _options, token) {
        const { pythonFormattingEdits } = await import('./modules/python-format.js');
        return token.isCancellationRequested ? [] : pythonFormattingEdits(document);
      },
    }),
    vscode.window.registerWebviewViewProvider('devsill.sidebar', dashboard),
    vscode.commands.registerCommand('devsill.search', async () => {
      const chosen = await vscode.window.showQuickPick(actions.filter(action => !('trust' in action && action.trust) || vscode.workspace.isTrusted).map(action => ({
        label: action.label, description: action.category, detail: action.keywords, id: action.id,
      })), { placeHolder: 'Search Devsill tools', matchOnDescription: true, matchOnDetail: true });
      if (chosen) await run(chosen.id);
    }));
  for (const action of actions) context.subscriptions.push(vscode.commands.registerCommand('devsill.' + action.id, () => run(action.id)));
  const activationMs = performance.now() - started;
  log.appendLine('Activated in ' + activationMs.toFixed(1) + ' ms');
  return { activationMs };
}
