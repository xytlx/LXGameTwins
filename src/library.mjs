import {lx} from './locale.mjs';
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

function explain(a,b) {
  const flags = [];
  if (a.marked || b.marked || a.version !== b.version) flags.push(lx("check editions","核对版本"));
  if (a.type) flags.push(lx("check ","请核实") + lx(({'合集':'bundle','原声':'soundtrack','试玩':'demo','附加内容':'expansion'})[a.type],a.type+'类型'));
  if (a.category !== b.category) flags.push(lx("check types","核对类型"));
  if (a.full !== b.full && !(a.marked || b.marked)) flags.push(lx("different separators or spaces","分隔符或空格不同"));
  const exact = a.title === b.title ? lx("Identical titles","名称完全相同") : lx("Same after normalizing case, spacing and width","统一全半角、大小写和空白后同名");
  return {
    id:a.index + '-' + b.index, a, b, low:flags.length > 0,
    reason:flags.length ? (a.full === b.full ? lx("Same title, ","同名，") : lx("Same base title, ","主标题相同，")) + flags.join(lx(', ','、')) : exact
  };
}

function link(a,b) {
  const {id,low} = explain(a,b);
  return {id, low, a, b, get reason() { return explain(a,b).reason; }};
}
export function compare(rows) {
  if (rows.length > maxRows) throw Error(lx("More than 10,000 rows. Reduce your list.","总计超过 10000 条，请减少清单后再导入。"));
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
        if (pairs.length >= 20000) throw Error(lx("More than 20,000 matches. Check the title column or compare fewer libraries at once.","候选超过 20000 对，请检查名称列或将平台分批比较。"));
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
    // Re-render only the fixed demo titles. Never rewrite the user's records.
    relabelDemo(localized) {
      const updated = compare(localized);
      if (JSON.stringify(updated.pairs.map(p=>p.id))!==JSON.stringify(result.pairs.map(p=>p.id))) {
        throw Error('The two demos must have the same matches.');
      }
      rows = localized;
      result = updated;
    },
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
        throw Error(lx("Select a match again.","请重新选择候选。"));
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

export const labels = { get pending() { return lx("Pending","待核对"); }, get yes() { return lx("Confirmed","已确认"); }, get no() { return lx("Dismissed","已排除"); } };

function escapeCell(text) {
  let clean = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu,' ')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  if (/^[\s\p{Cf}]*[=+@-]/u.test(clean.normalize('NFKC'))) clean = "'" + clean;
  return '"' + clean.replace(/"/g,'""') + '"';
}

export function toCsv(book) {
  const columns = [lx("Review status","处理状态"),lx("Match type","匹配提示"),lx("Reason","依据"),lx("Store A","平台 A"),lx("Title A","游戏名称 A"),lx("Edition A","版本 A"),lx("Type A","类型 A"),lx("Rows A","行数 A"),
    lx("Store B","平台 B"),lx("Title B","游戏名称 B"),lx("Edition B","版本 B"),lx("Type B","类型 B"),lx("Rows B","行数 B")];
  const side = item => [item.platform,item.title,item.edition,item.kind,String(item.count)];
  const lines = [columns,...book.pairs.map(p => [labels[book.status(p.id)],p.low ? lx("Check details","低置信") : lx("Same title","同名"),
    p.reason, ...side(p.a), ...side(p.b)])];
  return '\ufeff' + lines.map(row => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}
