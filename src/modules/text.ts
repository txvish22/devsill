import { randomInt } from 'node:crypto';
const sameLines = (text: string, transform: (lines: string[]) => string[]) => {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const trailing = lines.length > 1 && lines.at(-1) === '';
  if (trailing) lines.pop();
  return transform(lines).join(eol) + (trailing ? eol : '');
};
function words(text: string) {
  return text.replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2').replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2').match(/[\p{L}\d]+/gu) ?? [];
}
export const transformations = {
  'Sort lines': (s: string) => sameLines(s, lines => lines.sort((a, b) => a.localeCompare(b))),
  'Reverse lines': (s: string) => sameLines(s, lines => lines.reverse()),
  'Shuffle lines': (s: string) => sameLines(s, lines => {
    for (let i = lines.length - 1; i > 0; i--) { const j = randomInt(i + 1); [lines[i], lines[j]] = [lines[j], lines[i]]; }
    return lines;
  }),
  'Remove duplicate lines': (s: string) => sameLines(s, lines => [...new Set(lines)]),
  'Remove blank lines': (s: string) => sameLines(s, lines => lines.filter(line => line.trim())),
  'Trim trailing spaces': (s: string) => s.replace(/[\t ]+(?=\r?$)/gm, ''),
  'Uppercase': (s: string) => s.toUpperCase(),
  'Lowercase': (s: string) => s.toLowerCase(),
  'snake_case': (s: string) => words(s).map(w => w.toLowerCase()).join('_'),
  'kebab-case': (s: string) => words(s).map(w => w.toLowerCase()).join('-'),
  'camelCase': (s: string) => words(s).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(''),
  'Surround with parentheses': (s: string) => '(' + s + ')',
  'Surround with brackets': (s: string) => '[' + s + ']',
  'Surround with braces': (s: string) => '{' + s + '}',
};
export function redact(text: string) {
  const rules: [RegExp, string | ((match: string, prefix: string, quote: string, value: string) => string)][] = [
    [/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z]+ )*PRIVATE KEY-----/g, '[REDACTED PRIVATE KEY]'],
    [/\b(?:gh[pousr]_[A-Za-z0-9]{24,}|github_pat_[A-Za-z0-9_]{22,}|AKIA[A-Z0-9]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{20,})\b/g, '[REDACTED TOKEN]'],
    [/((?:["']?\b(?:password|passwd|api[_-]?key|client[_-]?secret|access[_-]?token|token|secret)["']?)\s*[:=]\s*)(["']?)([^\s"',;\x60]+)\2/gi,
      (_m, prefix, quote, value) => /^(?:\$\{|process\.env\.|os\.environ)/.test(value) ? prefix + quote + value + quote : prefix + quote + '[REDACTED]' + quote],
    [/((?:["']?\b(?:password|passwd|api[_-]?key|client[_-]?secret|access[_-]?token|token|secret)["']?)\s*[:=]\s*)(["'])([^\r\n]+?)\2/gi,
      (_m, prefix, quote, value) => /^(?:\$\{|process\.env\.|os\.environ)/.test(value) ? prefix + quote + value + quote : prefix + quote + '[REDACTED]' + quote],
    [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[REDACTED]'],
  ];
  for (const [pattern, replacement] of rules) {
    text = typeof replacement === 'string' ? text.replace(pattern, replacement) : text.replace(pattern, replacement);
  }
  return text;
}
