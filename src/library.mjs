import { maxRows } from './import.mjs';

export const normalize = text => text.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');

function contentType(text) {
  if (/合集|合辑|捆绑|套装|\b(bundle|collection|trilogy|anthology)\b/u.test(text)) return '合集';
  if (/原声|音乐集|\b(ost|soundtrack)\b/u.test(text)) return '原声';
  if (/试玩|体验版|\b(demo|trial)\b/u.test(text)) return '试玩';
  if (/资料片|扩展包|附加内容|扩展内容|追加内容|季票|补充包|\b(dlc|expansion|add-on|season pass)\b/u.test(text)) return '附加内容';
  return '';
}

// Strip only a known trailing edition. Keep sequence numbers and subtitles.
const editionTail = /[\s:·\-–—[(]*(?:豪华版|普通版|标准版|黄金版|典藏版|终极版|年度版|完全版|完整版|决定版|重制版|重置版|重制|加强版|限定版|收藏版|\b(?:(?:digital )?(?:deluxe|ultimate|standard|complete|gold|collector's|definitive|special|enhanced|game of the year|goty) edition|deluxe|goty|remastered|remake))[\s\])]*$/u;

function describe(item, index) {
  const full = normalize(item.title);
  const base = full.replace(editionTail,'') || full;
  const stem = base.replace(/[\s:·\-–—_]+/gu,'') || full;
  const version = normalize(item.edition);
  const kind = normalize(item.kind);
  const type = contentType(full + ' ' + version + ' ' + kind);
  return {
    ...item, index, count:1, full, stem, type, version, origin:normalize(item.platform),
    marked:full !== base, category: /^(本体|游戏|游戏本体|game|base game)$/u.test(kind) ? '' : kind
  };
}

function link(a,b) {
  const flags = [];
  if (a.marked || b.marked || a.version !== b.version) flags.push('核对版本');
  if (a.type) flags.push('请核实' + a.type + '类型');
  if (a.category !== b.category) flags.push('核对类型');
  if (a.full !== b.full && !(a.marked || b.marked)) flags.push('分隔符或空格不同');
  const exact = a.title === b.title ? '名称完全相同' : '统一全半角、大小写和空白后同名';
  return {
    id:a.index + '-' + b.index, a, b, low:flags.length > 0,
    reason:flags.length ? (a.full === b.full ? '同名，' : '主标题相同，') + flags.join('、') : exact
  };
}

export function compare(rows) {
  if (rows.length > maxRows) throw Error('总计超过 10000 条，请减少清单后再导入。');
  const seen = new Map(), groups = new Map(), pairs = [];
  for (const [index,row] of rows.entries()) {
    const b = describe(row, index);
    const key = JSON.stringify([b.origin,b.full,b.version,b.category]);
    if (seen.has(key)) {
      seen.get(key).count++;
      continue;
    }
    seen.set(key,b);
    const family = JSON.stringify([b.stem,b.type]);
    if (!groups.has(family)) groups.set(family,new Map());
    const byPlatform = groups.get(family);
    for (const [origin,others] of byPlatform) {
      if (origin === b.origin) continue;
      for (const a of others) {
        if (pairs.length >= 20000) throw Error('候选超过 20000 对，请检查名称列或将平台分批比较。');
        pairs.push(link(a,b));
      }
    }
    if (!byPlatform.has(b.origin)) byPlatform.set(b.origin,[]);
    byPlatform.get(b.origin).push(b);
  }
  return { entries:[...seen.values()], pairs };
}

export function createBook(initial = []) {
  let rows = initial.slice(), result = compare(rows), decisions = new Map();
  const history = [];
  // Keep one record per operation. Append-only row offsets keep earlier pair IDs stable.
  function remember(action) {
    history.push(action);
    if (history.length > 30000) history.shift();
  }
  return {
    get entries() { return result.entries; },
    get pairs() { return result.pairs; },
    get size() { return rows.length; },
    get canUndo() { return !!history.length; },
    status(id) { return decisions.get(id) || 'pending'; },
    append(items) {
      const next = rows.concat(items);
      const checked = compare(next);
      remember({length:rows.length});
      rows = next;
      result = checked;
    },
    decide(id,status) {
      if (!['yes','no','pending'].includes(status) || !result.pairs.some(p => p.id === id))
        throw Error('请重新选择候选。');
      if (this.status(id) === status) return;
      remember({id, before:this.status(id)});
      decisions.set(id,status);
    },
    clear() {
      // Bound retained source data across repeated resets.
      const oldReset = history.findIndex(op => op.saved);
      if (oldReset >= 0) history.splice(0,oldReset+1);
      remember({saved:rows, decisions});
      rows = [];
      decisions = new Map();
      result = compare(rows);
    },
    undo() {
      const op = history.pop();
      if (!op) return;
      if (op.id) decisions.set(op.id,op.before);
      else {
        if (op.saved) decisions = op.decisions;
        rows = op.saved || rows.slice(0,op.length);
        result = compare(rows);
      }
    }
  };
}

export const labels = { pending:'待核对', yes:'已确认', no:'已排除' };

function escapeCell(text) {
  let clean = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu,' ')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  if (/^[\s\p{Cf}]*[=+@-]/u.test(clean.normalize('NFKC'))) clean = "'" + clean;
  return '"' + clean.replace(/"/g,'""') + '"';
}

export function toCsv(book) {
  const columns = ['处理状态','匹配提示','依据','平台 A','游戏名称 A','版本 A','类型 A','行数 A',
    '平台 B','游戏名称 B','版本 B','类型 B','行数 B'];
  const side = item => [item.platform,item.title,item.edition,item.kind,String(item.count)];
  const lines = [columns,...book.pairs.map(p => [labels[book.status(p.id)],p.low ? '低置信' : '同名',
    p.reason, ...side(p.a), ...side(p.b)])];
  return '\ufeff' + lines.map(row => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}
