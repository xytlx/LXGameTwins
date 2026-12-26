import {lx} from './locale.mjs';
export const maxBytes = 2 * 1024 * 1024;
export const maxRows = 10000;

export function decode(bytes, encoding = 'auto') {
  if (encoding === 'auto') {
    const mark = bytes[0] * 256 + bytes[1];
    encoding = mark === 0xfffe ? 'utf-16le' : mark === 0xfeff ? 'utf-16be' : 'utf-8';
  }
  try {
    return new TextDecoder(encoding, { fatal:true }).decode(bytes);
  } catch {
    throw Error(lx("Cannot read this text. Select another encoding or save it as UTF-8.","无法按当前编码读取。请切换编码或另存为 UTF-8 后重试。"));
  }
}

function guessFormat(text) {
  let quoted = false, comma = false;
  for (const char of text.trimStart()) {
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (char === '\n') break;
    if (char === '\t') return 'tsv';
    if (char === ',') comma = true;
  }
  return comma || text.trimStart().startsWith('"') ? 'csv' : 'lines';
}

// Keep physical line numbers, even if one record occupies multiple lines.
function records(text, format) {
  const rows = [];
  const sep = format === 'tsv' ? '\t' : ',';
  let row = [], value = '', quoted = false, closed = false, line = 1, start = 1;
  function endField() {
    if (row.length >= 128) throw Error(lx("Row ","第 ") + start + lx(" has more than 128 columns. Keep only the necessary columns."," 行超过 128 列，请只保留需要的列。"));
    row.push(value.trim());
    value = '';
    closed = false;
  }
  function endRow() {
    endField();
    if (row.length > 1 || row[0]) rows.push({ cells:row, line:start });
    if (rows.length > maxRows + 1) throw Error(lx("More than 10,000 rows. Split your list.","清单超过 10000 条，请分批处理。"));
    row = [];
    start = ++line;
  }
  for (let i = 0; i <= text.length; i++) {
    const char = text[i] ?? '\n';
    if (format === 'lines') {
      if (char === '\n') endRow();
      else value += char;
    } else if (quoted) {
      if (char === '"') {
        if (text[i+1] === '"') { value += '"'; i++; }
        else { quoted = false; closed = true; }
      } else {
        if (char === '\n') line++;
        value += char;
      }
    } else if (char === '\n') endRow();
    else if (char === sep) endField();
    else if (closed && char === ' ') continue;
    else if (char === '"' && !value.trim() && !closed) {
      quoted = true;
      value = '';
    } else if (closed || char === '"') {
      throw Error(lx("Row ","第 ") + line + lx(" has a misplaced quote. Double quotes within fields or choose one title per line."," 行引号位置有误。字段内的双引号请写两次，或改选「每行一个名称」。"));
    } else value += char;
  }
  if (quoted) throw Error(lx("Row ","第 ") + start + lx(" has an unclosed quote. Add the closing double quote."," 行引号没有闭合，请补上末尾双引号。"));
  return rows;
}

const headings = {
  title: ['游戏名称','游戏名','游戏标题','名称','标题','游戏','title','game','name','gametitle','gamename'],
  source: ['来源',lx("Libraries","来源平台"),'平台','游戏平台','平台名称','商店','商店名称','source','platform','store','library'],
  edition: ['版本','游戏版本','edition','version'],
  kind: ['类型','内容类型','产品类型','type','kind','producttype']
};

export function parseList(text, format = 'auto') {
  if (text.length > maxBytes) throw Error(lx("List too large. Split it into smaller files.","清单太大，请分成更小的文件。"));
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(text))
    throw Error(lx("Unreadable characters. Check the encoding or save as UTF-8.","含有无法识别的字符。请检查编码或另存为 UTF-8 文本。"));
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  if (format === 'auto') format = guessFormat(text);
  const rows = records(text, format);
  if (!rows.length) throw Error(lx("Empty list. Add game titles.","清单为空，请添加游戏名称。"));
  const first = rows[0].cells.map(cell => cell.normalize('NFKC').toLowerCase().replace(/[\s_-]/g,''));
  const mapping = {};
  for (const [key, names] of Object.entries(headings))
    mapping[key] = first.findIndex(cell => names.includes(cell));
  mapping.header = mapping.title !== -1 || (first.length > 1 && mapping.source !== -1);
  if (mapping.title === -1) mapping.title = mapping.source === 0 && first.length > 1 ? 1 : 0;
  if (!mapping.header) mapping.source = mapping.edition = mapping.kind = -1;
  return { rows, mapping, format };
}

export function readRows({rows}, {header, title, source, edition, kind, platform = ''}) {
  const columns = [title, source, edition, kind].filter(i => i >= 0);
  if (new Set(columns).size !== columns.length) throw Error(lx("A column was selected twice. Choose a different column for each field.","同一列被选了两次，请分别选择需要的列。"));
  const entries = header ? rows.slice(1) : rows;
  if (!entries.length) throw Error(lx("No data rows. If the first row is a game, clear First row has headers.","没有数据行。若首行也是游戏，请取消勾选表头。"));
  if (entries.length > maxRows) throw Error(lx("More than 10,000 rows. Split your list.","清单超过 10000 条，请分批处理。"));
  return entries.map(({cells, line}) => {
    const at = lx("Row ","第 ") + line + lx(' ', ' 行');
    if (cells.length !== rows[0].cells.length)
      throw Error(at + lx("has a different column count. Check delimiters and quotes or choose one title per line.","列数与首行不同。请检查分隔符和引号，或改选「每行一个名称」。"));
    const origin = source < 0 ? platform.trim() : cells[source];
    if (!cells[title]) throw Error(at + lx("needs a title. Fill it in or select the right column.","缺少游戏名称，请补齐或修改名称列。"));
    if (!origin) throw Error(at + lx("needs a store. Specify it manually or complete the store column.","缺少来源平台，请指定平台或补全平台列。"));
    const entry = { title:cells[title], platform:origin, edition:cells[edition] || '', kind:cells[kind] || '' };
    if (Object.values(entry).some(v => v.length > 512)) throw Error(at + lx("has a field over 512 characters. Shorten it or check delimiters.","字段超过 512 个字符，请缩短或检查分隔符。"));
    return entry;
  });
}
