import * as vscode from 'vscode';
import { PositionEncoding, Workspace } from '@astral-sh/ruff-wasm-nodejs';

export function pythonFormattingEdits(document: vscode.TextDocument): vscode.TextEdit[] {
  const source = document.getText();
  const formatter = new Workspace({}, PositionEncoding.Utf16);
  try {
    const formatted = formatter.format(source).replace(
      /\r?\n/g, document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n',
    );
    if (formatted === source) return [];
    return [vscode.TextEdit.replace(
      new vscode.Range(document.positionAt(0), document.positionAt(source.length)),
      formatted,
    )];
  } catch (error) {
    throw new Error('Ruff could not format this Python document: ' + String(error));
  } finally {
    formatter.free();
  }
}
