import { createHash, randomInt, randomUUID } from 'node:crypto';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { parse as parseToml } from 'smol-toml';
import { XMLParser, XMLValidator, XMLBuilder } from 'fast-xml-parser';

export const limit = 256 * 1024;
export const maxOutput = 1024 * 1024;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const json = (value: unknown) => JSON.stringify(value, null, 2);
function base64(input: string) {
  const normalized = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Buffer.from(normalized, 'base64');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || bytes.toString('base64').replace(/=+$/, '') !== normalized.replace(/=+$/, '') || (normalized.includes('=') && bytes.toString('base64') !== normalized)) {
    throw new Error('Enter valid Base64 or Base64URL.');
  }
  return utf8.decode(bytes);
}
function readCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false, closed = false;
  const finishField = () => { row.push(field); field = ''; closed = false; };
  const finishRow = () => { finishField(); rows.push(row); row = []; if (rows.length > 10000) throw new Error('CSV exceeds 10,000 rows.'); };
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else field += ch;
    } else if (ch === ',') finishField();
    else if (ch === '\r' || ch === '\n') { if (ch === '\r' && input[i + 1] === '\n') i++; finishRow(); }
    else if (closed) throw new Error('Unexpected text after a quoted CSV field.');
    else if (ch === '"') { if (field) throw new Error('Quote inside an unquoted CSV field.'); quoted = true; }
    else field += ch;
  }
  if (quoted) throw new Error('Unclosed CSV field.');
  if (row.length || field || closed) finishRow();
  return rows;
}
function csvToJson(input: string): string {
  const [headers, ...rows] = readCsv(input.replace(/^\uFEFF/, ''));
  if (!headers?.length || headers.some(h => !h) || new Set(headers).size !== headers.length) throw new Error('CSV requires distinct, nonempty column names.');
  return json(rows.map((row, i) => {
    if (row.length !== headers.length) throw new Error('CSV column count differs on data row ' + (i + 1) + '.');
    return Object.fromEntries(headers.map((key, index) => [key, row[index]]));
  }));
}
function jsonToCsv(input: string) {
  const rows: unknown = JSON.parse(input);
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error('Enter a JSON array of objects.');
  const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
  if (!keys.length) return '';
  if (keys.length * rows.length > 100000) throw new Error('CSV would exceed 100,000 cells.');
  const escape = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [keys.map(escape).join(','), ...rows.map(row => keys.map(key => escape(Object.hasOwn(row, key) ? row[key] : '')).join(','))].join('\n');
}
function parseColor(input: string) {
  const hex = input.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  const rgb = input.trim().match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  const values = hex ? (hex.length === 3 ? [...hex].map(c => c + c) : hex.match(/../g)!).map(c => parseInt(c, 16)) : rgb?.slice(1).map(Number);
  if (!values || values.some(v => v > 255)) throw new Error('Use #RGB, #RRGGBB, or rgb(0, 0, 0).');
  const [r,g,b] = values;
  const [red,green,blue] = values.map(v => v / 255);
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const hue = d === 0 ? 0 : max === red ? (green - blue) / d : max === green ? (blue - red) / d + 2 : (red - green) / d + 4;
  return { hex: '#' + values.map(v => v.toString(16).padStart(2, '0')).join(''), rgb: 'rgb(' + [r,g,b].join(', ') + ')', hsl: 'hsl(' + Math.round((60 * hue + 360) % 360) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)' };
}
const passwordChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*_-+';
function randomText(input: string, alphabet: string) {
  const n = input.trim() === '' ? 24 : Number(input);
  if (!Number.isInteger(n) || n < 1 || n > 512) throw new Error('Enter a length from 1 to 512.');
  return Array.from({ length: n }, () => alphabet[randomInt(alphabet.length)]).join('');
}
function jsonPathIndex(source: string) {
  const root: unknown = JSON.parse(source);
  const entries: { pointer: string; type: string }[] = [];
  const maxEntries = 512;
  let truncated = false;
  function visit(value: unknown, pointer: string, depth: number) {
    if (depth > 32 || entries.length >= maxEntries || pointer.length > 512) {
      truncated = true;
      return;
    }
    const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
    entries.push({ pointer, type });
    if (value === null || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      if (entries.length === maxEntries) { truncated = true; break; }
      visit(item, pointer + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1'), depth + 1);
    }
  }
  visit(root, '', 0);
  return json({ entries, truncated });
}

function packageDependencyIndex(source: string) {
  const manifest: unknown = JSON.parse(source);
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('Expected a package.json object.');
  }
  const fields = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
  const result = Object.fromEntries(fields.map(field => {
    const values = (manifest as Record<string, unknown>)[field];
    if (values === undefined) return [field, []];
    if (values === null || typeof values !== 'object' || Array.isArray(values)) {
      throw new Error('Expected a dependency map in ' + field + '.');
    }
    return [field, Object.keys(values).sort()];
  }));
  return json(result);
}

export const operations: Record<string, { label: string; language?: string; run(input: string): string }> = {
  json: { label: 'Format JSON', language: 'json', run: s => json(JSON.parse(s)) },
  validate: { label: 'Validate JSON', run: s => { JSON.parse(s); return 'Valid JSON'; } },
  minify: { label: 'Minify JSON', language: 'json', run: s => JSON.stringify(JSON.parse(s)) },
  jsonPaths: { label: 'List JSON paths and value types', language: 'json', run: jsonPathIndex },
  packageDeps: { label: 'List package.json dependencies by group', language: 'json', run: packageDependencyIndex },
  yaml: { label: 'YAML to JSON', language: 'json', run: s => json(parseYaml(s, { maxAliasCount: 0 })) },
  toYaml: { label: 'JSON to YAML', language: 'yaml', run: s => stringifyYaml(JSON.parse(s)) },
  toml: { label: 'Inspect TOML as JSON', language: 'json', run: s => json(parseToml(s)) },
  xml: { label: 'Format XML', language: 'xml', run: s => {
    if (/<!DOCTYPE|<!ENTITY/i.test(s)) throw new Error('XML declarations for DTDs and entities are unavailable.');
    const result = XMLValidator.validate(s);
    if (result !== true) throw new Error(result.err.msg);
    const settings = { preserveOrder: true, ignoreAttributes: false, processEntities: false };
    return new XMLBuilder({ ...settings, format: true }).build(new XMLParser({ ...settings, parseTagValue: false, trimValues: false, commentPropName: '#comment', cdataPropName: '#cdata' }).parse(s));
  } },
  csv: { label: 'CSV to JSON', language: 'json', run: csvToJson },
  toCsv: { label: 'JSON to CSV', language: 'csv', run: jsonToCsv },
  b64: { label: 'Encode Base64', run: s => Buffer.from(s).toString('base64') },
  unb64: { label: 'Decode Base64', run: base64 },
  url: { label: 'Encode URL component', run: encodeURIComponent },
  unurl: { label: 'Decode URL component', run: decodeURIComponent },
  html: { label: 'Escape HTML', run: s => s.replace(/[&<>"']/g, c => entities[c]) },
  unhtml: { label: 'Unescape HTML (common and numeric entities)', run: s => s.replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi, match => {
    if (match.toLowerCase() === '&apos;') return "'";
    if (!match.startsWith('&#')) return Object.keys(entities).find(c => entities[c] === match.toLowerCase()) ?? match;
    const number = match.slice(2, -1); const value = /^x/i.test(number) ? parseInt(number.slice(1), 16) : Number(number);
    return value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : match;
  }) },
  unicode: { label: 'Show Unicode code points', run: s => [...s].map(c => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ') },
  timestamp: { label: 'Convert timestamp (ISO or Unix seconds)', run: s => {
    const input = s.trim();
    if (!/^-?\d+(?:\.\d+)?$/.test(input) && !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?(?:Z|[+-]\d\d:\d\d))?$/.test(input)) throw new Error('Enter ISO 8601 with a timezone, a date, or Unix seconds.');
    const date = /^-?\d+(?:\.\d+)?$/.test(input) ? new Date(Number(input) * 1000) : new Date(input);
    return date.toISOString() + '\nUnix seconds: ' + date.getTime() / 1000 + '\nUnix milliseconds: ' + date.getTime();
  } },
  uuid: { label: 'Generate UUID', run: () => randomUUID() },
  random: { label: 'Generate random string (length)', run: s => randomText(s, passwordChars.slice(0, 62)) },
  password: { label: 'Generate password (length)', run: s => randomText(s, passwordChars) },
  sha256: { label: 'SHA-256 hash', run: s => createHash('sha256').update(s).digest('hex') },
  sha512: { label: 'SHA-512 hash', run: s => createHash('sha512').update(s).digest('hex') },
  hex: { label: 'Show UTF-8 bytes as hex', run: s => Buffer.from(s).toString('hex').match(/../g)?.join(' ') ?? '' },
  binary: { label: 'Show UTF-8 bytes as binary', run: s => [...Buffer.from(s)].map(b => b.toString(2).padStart(8, '0')).join(' ') },
  base: { label: 'Convert integer to binary, octal and hex', run: s => {
    const value = s.trim();
    if (!/^(?:[+-]?\d+|0x[\da-f]+|0b[01]+|0o[0-7]+)$/i.test(value) || value.length > 1024) throw new Error('Enter an integer or a 0x, 0b, or 0o value of up to 1,024 characters.');
    const n = BigInt(value);
    return [2, 8, 10, 16].map(radix => 'Base ' + radix + ': ' + n.toString(radix)).join('\n');
  } },
  color: { label: 'Convert color (hex or rgb)', language: 'json', run: s => json(parseColor(s)) },
  gradient: { label: 'Generate CSS gradient (two colors, one per line)', language: 'css', run: s => {
    const colors = s.trim().split(/\r?\n/);
    if (colors.length !== 2) throw new Error('Enter exactly two colors, one per line.');
    return 'background: linear-gradient(135deg, ' + colors.map(c => parseColor(c).hex).join(', ') + ');';
  } },
  jwt: { label: 'Inspect JWT (signature unverified)', run: s => {
    const parts = s.trim().split('.');
    if (parts.length !== 3 || parts.some(p => !/^[\w-]*$/.test(p))) throw new Error('Enter a three-part JWT.');
    return 'Signature unverified. Treat claims as untrusted.\n\n' + json({ header: JSON.parse(base64(parts[0])), payload: JSON.parse(base64(parts[1])) });
  } },
  stats: { label: 'Count characters, words, lines and bytes', language: 'json', run: s => json({ codePoints: [...s].length, words: s.trim() ? s.trim().split(/\s+/).length : 0, lines: s ? s.split(/\r\n|\n|\r/).length : 0, bytes: Buffer.byteLength(s) }) },
  lf: { label: 'Convert line endings to LF', run: s => s.replace(/\r\n|\r/g, '\n') },
  crlf: { label: 'Convert line endings to CRLF', run: s => s.replace(/\r\n|\r|\n/g, '\r\n') },
  quote: { label: 'Escape as JSON string', run: s => JSON.stringify(s) },
  unquote: { label: 'Unescape JSON string', run: s => { const value: unknown = JSON.parse(s); if (typeof value !== 'string') throw new Error('Enter a quoted JSON string.'); return value; } },
  table: { label: 'CSV to Markdown table', language: 'markdown', run: s => {
    const [headers, ...rows] = readCsv(s);
    if (!headers?.length || rows.some(row => row.length !== headers.length)) throw new Error('Enter CSV with consistent columns.');
    const line = (cells: string[]) => '| ' + cells.map(c => c.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, ' ')).join(' | ') + ' |';
    return [line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n');
  } },
  lorem: { label: 'Generate placeholder text (paragraph count)', run: s => {
    const count = s.trim() ? Number(s) : 1;
    if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error('Enter a paragraph count from 1 to 50.');
    return Array(count).fill('Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer fermentum velit nec massa tincidunt, id facilisis turpis luctus.').join('\n\n');
  } },
};
export function runOperation(id: string, input: string): string {
  if (!Object.hasOwn(operations, id) || Buffer.byteLength(input) > limit) throw new Error('Unknown operation or input exceeds 256 KiB.');
  const result = operations[id].run(input);
  if (Buffer.byteLength(result) > maxOutput) throw new Error('Output exceeds 1 MiB.');
  return result;
}
