import { parentPort, workerData } from 'node:worker_threads';

async function main(): Promise<string> {
  const { kind, action, input, pattern, flags, replacement, path, table, page } = workerData;
  if (kind === 'sqlite') return (await import('./sqlite.js')).sqlite(path, action, table, page);
  if (kind === 'data') return (await import('./data.js')).runOperation(action, input);
  if (kind === 'regex') {
    if (typeof pattern !== 'string' || pattern.length > 2048 || typeof flags !== 'string' || !/^[dimsugy]*$/.test(flags) || typeof input !== 'string' || input.length > 65536) throw new Error('Regex input or flags are invalid.');
    const expression = new RegExp(pattern, flags);
    if (typeof replacement === 'string') {
      // Bound result growth, including replacement tokens that reference the entire input.
      if (replacement.length > 1024 || /\$[\x60']/.test(replacement) || (replacement.includes('$') && input.length > 1024)) throw new Error('Use a shorter replacement or reduce the input for capture substitutions.');
      const matches = new RegExp(pattern, expression.flags.includes('g') ? expression.flags : expression.flags + 'g');
      let budget = input.length;
      for (const match of input.matchAll(matches)) {
        budget += replacement.includes('$') ? replacement.length * (match[0].length + 1) : replacement.length;
        if (budget > 1024 * 1024) throw new Error('Replacement output exceeds 1 MiB.');
        if (!expression.global) break;
      }
      return input.replace(expression, replacement);
    }
    const all = new RegExp(pattern, expression.flags.includes('g') ? expression.flags : expression.flags + 'g');
    const list = [];
    for (const match of input.matchAll(all)) {
      if (list.length === 100) return JSON.stringify({ shown: 100, truncated: true, matches: list }, null, 2);
      list.push({ index: match.index, text: match[0].slice(0, 200), groups: match.slice(1, 21).map(group => group?.slice(0, 200)) });
      if (!expression.global) break;
    }
    return JSON.stringify({ shown: list.length, truncated: false, matches: list }, null, 2);
  }
  throw new Error('Unknown worker operation.');
}
void main().then(result => parentPort!.postMessage({ result }), error => {
  const message = workerData.kind === 'sqlite' && error instanceof Error && error.message === 'This VS Code build does not provide the SQLite module.' ? error.message : 'Invalid input, unsupported format, or an operation limit was exceeded.';
  parentPort!.postMessage({ error: message });
});
