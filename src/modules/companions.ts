import * as vscode from 'vscode';
import { requireTrust } from '../core/shared';

const companions = [
  { id: 'mhutchie.git-graph', name: 'Git Graph', label: 'View the commit graph', command: 'git-graph.view', credit: 'mhutchie and contributors' },
  { id: 'eamodio.gitlens', name: 'GitLens', label: 'Toggle line blame', command: 'gitlens.toggleLineBlame', credit: 'GitKraken, Eric Amodio and contributors', editor: /.+/ },
  { id: 'mechatroner.rainbow-csv', name: 'Rainbow CSV', label: 'Lint the active CSV', command: 'rainbow-csv.CSVLint', credit: 'mechatroner and contributors', editor: /^(csv|csv_.+|tsv|dynamic csv)$/ },
  { id: 'streetsidesoftware.code-spell-checker', name: 'Code Spell Checker', label: 'Open the spelling issues panel', command: 'cSpell.openIssuesPanel', credit: 'Street Side Software and contributors' },
  { id: 'yzhang.markdown-all-in-one', name: 'Markdown All in One', label: 'Insert a table of contents', command: 'markdown.extension.toc.create', credit: 'Yu Zhang and contributors', editor: /^markdown$/ },
  { id: 'johnpapa.vscode-peacock', name: 'Peacock', label: 'Choose a custom workspace color', command: 'peacock.enterColor', credit: 'John Papa and contributors' },
  { id: 'hediet.vscode-drawio', name: 'Draw.io Integration', label: 'Create a Draw.io diagram', command: 'hediet.vscode-drawio.newDiagram', credit: 'Henning Dieterichs and contributors' },
  { id: 'ms-vscode.hexeditor', name: 'Hex Editor', label: 'Open a binary file in Hex Editor', command: 'hexEditor.openFile', credit: 'Microsoft and contributors' },
  { id: 'janisdd.vscode-edit-csv', name: 'Edit csv', label: 'Open the active CSV in a spreadsheet editor', command: 'edit-csv.edit', credit: 'janisdd and contributors', editor: /^(csv|csv_.+|tsv|dynamic csv|plaintext)$/ },
  { id: 'gruntfuggly.todo-tree', name: 'Todo Tree', label: 'Refresh the task tree', command: 'todo-tree.refresh', credit: 'Gruntfuggly and contributors' },
] satisfies { id: string; name: string; label: string; command: string; credit: string; editor?: RegExp }[];

export async function launchCompanion() {
  const picks = companions.map(companion => ({
    label: companion.label,
    description: companion.name + (vscode.extensions.getExtension(companion.id) ? ' · Installed' : ' · Optional install'),
    detail: companion.credit,
    companion,
  }));

  const pick = await vscode.window.showQuickPick(picks, {
    placeHolder: 'Choose a companion feature',
    matchOnDescription: true,
    matchOnDetail: true,
  });
  if (!pick) return;
  const { companion } = pick;
  const extension = vscode.extensions.getExtension(companion.id);
  const declarations: unknown = extension?.packageJSON.contributes?.commands;
  const declared = Array.isArray(declarations) && declarations.some(entry => entry?.command === companion.command);
  if (!extension || !declared) {
    const message = extension
      ? 'This installed version of ' + companion.name + ' does not advertise the selected command.'
      : 'Install ' + companion.name + ' to use the selected feature.';
    const choice = await vscode.window.showInformationMessage(message, 'Open in Extensions');
    if (choice) await vscode.commands.executeCommand('workbench.extensions.search', '@id:' + companion.id);
    return;
  }

  requireTrust();
  const document = vscode.window.activeTextEditor?.document;
  if ('editor' in companion && companion.editor && !companion.editor.test(document?.languageId ?? '')) {
    throw new Error('Open the relevant file in the editor before launching ' + companion.name + '.');
  }
  await vscode.commands.executeCommand(companion.command);
}
