import * as vscode from 'vscode';
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

export const untitled = async (content: string, language = 'plaintext') => {
  const document = await vscode.workspace.openTextDocument({ content, language });
  return vscode.window.showTextDocument(document, { preview: false });
};
export { object } from './shared-safety';
export function requireTrust() {
  if (!vscode.workspace.isTrusted) throw new Error('This operation requires a trusted workspace.');
}
export function work(context: vscode.ExtensionContext, message: object, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('Cancelled.'));
    const worker = new Worker(context.asAbsolutePath(join('dist', 'worker.js')), {
      workerData: message, resourceLimits: { maxOldGenerationSizeMb: 64, stackSizeMb: 4 },
    });
    const finish = (error?: Error, result?: string) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      void worker.terminate().catch(() => {});
      if (error) reject(error);
      else resolve(result!);
    };
    const cancel = () => finish(new Error('Cancelled.'));
    const timer = setTimeout(() => finish(new Error('Operation exceeded its three-second time limit.')), 3000);
    signal.addEventListener('abort', cancel, { once: true });
    worker.once('message', payload => {
      if (typeof payload?.result === 'string') finish(undefined, payload.result);
      else finish(new Error(typeof payload?.error === 'string' ? payload.error : 'Operation failed.'));
    });
    worker.once('error', () => finish(new Error('The operation exceeded worker limits or could not start.')));
    worker.once('exit', () => finish(new Error('The operation ended before producing a result.')));
  });
}
export function timer(log: vscode.OutputChannel, label: string) {
  const start = performance.now();
  return () => log.appendLine(label + ' completed in ' + (performance.now() - start).toFixed(1) + ' ms');
}
