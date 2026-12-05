import { object as isObject } from '../core/shared-safety';
type Table = { name: string; type: string; schema: string; ncol: number };
const quote = (name: string) => '"' + name.replace(/"/g, '""') + '"';
function stringify(value: unknown) {
  return JSON.stringify(value, (_key, col) => {
    if (typeof col === 'bigint') return col <= Number.MAX_SAFE_INTEGER && col >= Number.MIN_SAFE_INTEGER ? Number(col) : col.toString();
    if (col instanceof Uint8Array) return '[BLOB · ' + col.byteLength + ' bytes]';
    return col;
  }, 2);
}
export async function sqlite(path: string, action: string, table?: string, page = 1) {
  const { DatabaseSync } = await import('node:sqlite').catch(() => { throw new Error('This VS Code build does not provide the SQLite module.'); });
  const db = new DatabaseSync(path, { readOnly: true, enableForeignKeyConstraints: false, allowExtension: false, enableDoubleQuotedStringLiterals: false });
  try {
    db.exec('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA busy_timeout=250;');
    const tables = (db.prepare("SELECT name,type,schema,ncol FROM pragma_table_list WHERE schema='main' AND type='table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name LIMIT 1001").all() as unknown as Table[]);
    if (action === 'list') return stringify({ tables: tables.slice(0, 1000).map(({ name, ncol }) => ({ name, columns: ncol })), truncated: tables.length > 1000 });
    if (action !== 'rows' || typeof table !== 'string' || table.length > 512 || !Number.isSafeInteger(page) || page < 1 || page > 10000 ||
      !tables.slice(0,1000).some(row => isObject(row) && row.name === table)) throw new Error('Choose a listed table and a page between 1 and 10,000.');
    const columns = db.prepare('SELECT name,type,"notnull",pk FROM pragma_table_xinfo(?) WHERE hidden=0 ORDER BY cid').all(table) as unknown as { name: string; type: string; pk: number }[];
    if (!columns.length || columns.length > 100) throw new Error('This inspector supports tables with up to 100 visible columns.');
    const select = columns.map(col => {
      const name = quote(col.name);
      return 'CASE typeof(' + name + ") WHEN 'text' THEN substr(" + name + ",1,2048) WHEN 'blob' THEN '[' || length(" + name + ") || ' byte BLOB]' ELSE " + name + ' END AS ' + name;
    }).join(', ');
    const keys = columns.filter(col => col.pk).sort((a,b) => a.pk - b.pk).map(col => quote(col.name));
    const rowId = ['rowid','_rowid_','oid'].find(name => !columns.some(col => col.name.toLowerCase() === name));
    const order = keys.length ? keys.join(', ') : rowId ? rowId : columns.map(col => quote(col.name)).join(', ');
    const statement = db.prepare('SELECT ' + select + ' FROM main.' + quote(table) + ' ORDER BY ' + order + ' LIMIT 26 OFFSET ?');
    statement.setReadBigInts(true);
    const rows = statement.all((page - 1) * 25);
    const output = stringify({ table, page, hasNext: rows.length > 25, columns, rows: rows.slice(0, 25) });
    if (Buffer.byteLength(output) > 1024 * 1024) throw new Error('Page exceeds 1 MiB.');
    return output;
  } finally { db.close(); }
}
