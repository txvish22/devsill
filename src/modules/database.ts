import * as vscode from 'vscode';
import { ToolPanels, controls, output } from '../ui/views';
import { localFile } from './workspace';
import { open } from 'node:fs/promises';
import { work } from '../core/shared';
export async function inspectDatabase(context: vscode.ExtensionContext, panels: ToolPanels) {
  const uris = await vscode.window.showOpenDialog({ canSelectFiles: true, canSelectFolders: false, canSelectMany: false, openLabel: 'Inspect read-only SQLite database' });
  if (!uris) return;
  const uri = uris[0];
  const args = async (action: string, table?: string, page?: number) => {
    const path = await localFile(uri, false);
    const file = await open(path, 'r');
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.size > 1024 * 1024 * 1024) throw new Error('Select a regular database no larger than 1 GiB.');
      const header = Buffer.alloc(16);
      await file.read(header, 0, header.length, 0);
      if (header.toString('ascii') !== 'SQLite format 3\0') throw new Error('The file does not have a SQLite database header.');
    } finally { await file.close(); }
    return { kind: 'sqlite', path, action, table, page };
  };
  panels.open({
    kind: 'database', title: 'Devsill · SQLite',
    body: `<main><h1>SQLite inspector</h1><p>Read-only. List tables first, then enter a table name to browse 25 rows per page. Long text and binary values are abbreviated.</p>
      <form id="form"><div class="grid"><div class="field"><label for="table">Table name (empty to list)</label><input name="table" id="table" maxlength="512" spellcheck="false"></div><div class="field"><label for="page">Page</label><input id="page" name="page" type="number" min="1" max="10000" value="1"></div></div>
      ${controls('Inspect')}${output}</form></main>`,
    async execute(msg, signal) {
      if (typeof msg.table !== 'string' || msg.table.length > 512 || typeof msg.page !== 'string' || !/^\d{1,5}$/.test(msg.page)) throw new Error('Enter a valid table and page.');
      return { result: await work(context, await args(msg.table ? 'rows' : 'list', msg.table, Number(msg.page)), signal), language: 'json' };
    },
  });
}
