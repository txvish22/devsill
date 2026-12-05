import * as vscode from 'vscode';
import { format } from 'prettier/standalone';
import babel from 'prettier/plugins/babel';
import estree from 'prettier/plugins/estree';
import typescript from 'prettier/plugins/typescript';
import html from 'prettier/plugins/html';
import postcss from 'prettier/plugins/postcss';
import markdown from 'prettier/plugins/markdown';
import yaml from 'prettier/plugins/yaml';
import graphql from 'prettier/plugins/graphql';

const parsers = new Map([
  ['javascript', 'babel'], ['javascriptreact', 'babel'],
  ['typescript', 'typescript'], ['typescriptreact', 'typescript'],
  ['json', 'json'], ['jsonc', 'jsonc'], ['html', 'html'], ['vue', 'vue'],
  ['css', 'css'], ['scss', 'scss'], ['less', 'less'],
  ['markdown', 'markdown'], ['yaml', 'yaml'], ['graphql', 'graphql'],
]);

export async function bundledFormattingEdits(editor: vscode.TextEditor, selectionOnly: boolean) {
  const { document, selection, options } = editor;
  const parser = parsers.get(document.languageId);
  if (!parser) return undefined;
  const source = document.getText();
  const formatted = await format(source, {
    parser,
    plugins: [babel, estree, typescript, html, postcss, markdown, yaml, graphql],
    tabWidth: typeof options.tabSize === 'number' ? options.tabSize : 2,
    useTabs: options.insertSpaces === false,
    endOfLine: document.eol === vscode.EndOfLine.CRLF ? 'crlf' : 'lf',
    ...(selectionOnly && {
      rangeStart: document.offsetAt(selection.start),
      rangeEnd: document.offsetAt(selection.end),
    }),
  });
  return formatted === source ? [] : [vscode.TextEdit.replace(
    new vscode.Range(document.positionAt(0), document.positionAt(source.length)), formatted,
  )];
}
