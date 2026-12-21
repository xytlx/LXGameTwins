import test from 'node:test';
import assert from 'node:assert/strict';
import * as lib from '../src/library.mjs';
import { parseList } from '../src/import.mjs';

const row = (title,platform='甲',edition='',kind='') => ({title,platform,edition,kind});
const compare = (a,b) => lib.compare([row(a),row(b,'乙')]).pairs;

test('跨平台逐对比较，合并平台内重复行，保留来源和首次拼写', () => {
  const result = lib.compare([row('风 AX','Ａ'),row('风　ａｘ','a'),row('风 AX','云'),row('风 AX','岛')]);
  assert.equal(result.entries.length,3);
  assert.equal(result.entries[0].count,2);
  assert.equal(result.pairs.length,3);
  assert.equal(result.pairs[0].a.platform,'Ａ');
  assert.match(result.pairs[0].reason,/完全/);
});

test('宽度和大小写差异有明确依据，不丢弃数字和符号', () => {
  const [pair] = compare('Ｅｃｈｏ　湾 ２','echo 湾 2');
  assert.equal(pair.low,false);
  assert.match(pair.reason,/全半角/);
  for (const title of ['漫旅2','漫旅 II','漫旅Ⅱ','漫旅：前章','漫旅+','漫旅#','漫旅 2025'])
    assert.deepEqual(compare('漫旅', title),[]);
  assert.equal(compare('漫旅Ⅱ', '漫旅Ⅲ').length,0);
});

test('分隔符差异只列低置信，不能将不同内容类别当本体', () => {
  assert.equal(compare('雾影站：海湾', '雾影站 - 海湾')[0].low,true);
  for (const suffix of [' DLC',' 资料片','：扩展包',' Bundle',' 合集',' Soundtrack',' 原声带',' Demo',' 试玩版'])
    assert.deepEqual(compare('晴钟', '晴钟'+suffix),[]);
for (const kind of ['DLC','资料片','附加内容','扩展内容','合集','Bundle','原声','试玩版','Add-on']) {
    assert.equal(lib.compare([row('晴钟'), row('晴钟','乙','',kind)]).pairs.length,0);
    const [p] = lib.compare([row('晴钟','甲','',kind),row('晴钟','乙','',kind)]).pairs;
    assert.equal(p.low,true);
assert.match(p.reason,/内容|类型/);
    assert.doesNotMatch(p.reason,/内容内容/);
  }
  assert.equal(compare('晴钟 DLC','晴钟 DLC')[0].low,true);
});

test('版本标记只降低置信，不误删续集序号', () => {
  for (const suffix of [' 豪华版','（终极版）',' - Deluxe Edition',' GOTY',' Remastered',' Complete Edition','重制版']) {
    const [pair] = compare('云鲸', '云鲸'+suffix);
    assert.ok(pair.low, suffix);
    assert.match(pair.reason,/版本/);
    assert.deepEqual(compare('云鲸 2','云鲸'+suffix),[]);
  }
  assert.equal(lib.compare([row('云鲸','甲','豪华版'),row('云鲸','乙','普通版')]).pairs[0].low,true);
  assert.deepEqual(lib.compare([row('云鲸'),row('云鲸','乙','DLC')]).pairs,[]);
});

test('初始演示不进入撤销栈，演示中的核对仍可撤销', () => {
  const book = lib.createBook([row('舟'),row('舟','乙')]);
  assert.equal(book.pairs.length,1);
  assert.equal(book.canUndo,false);
  book.decide(book.pairs[0].id,'yes');
  book.undo();
  assert.equal(book.canUndo,false);
  assert.equal(book.status(book.pairs[0].id),'pending');
});

test('历史按对隔离，不推断第三对，追加和清空均可撤销', () => {
  const book = lib.createBook();
  book.append([row('光井'),row('光井','乙'),row('光井','丙')]);
  const [a,b,c] = book.pairs;
  book.decide(a.id,'yes');
  book.decide(b.id,'no');
  assert.equal(book.status(c.id),'pending');
  book.append([row('光井','丁')]);
  assert.equal(book.pairs.length,6);
  assert.equal(book.status(a.id),'yes');
  book.clear();
  assert.equal(book.entries.length,0);
  book.undo();
  assert.equal(book.pairs.length,6);
  assert.equal(book.status(b.id),'no');
  book.undo();
  assert.equal(book.pairs.length,3);
  book.undo();
  assert.equal(book.status(b.id),'pending');
  assert.equal(book.status(a.id),'yes');
  book.undo();
  assert.equal(book.status(a.id),'pending');
  book.undo();
  assert.equal(book.entries.length,0);
  assert.equal(book.canUndo,false);
});

test('超限追加原子回退，不挤掉上一条可撤销操作', () => {
  const book = lib.createBook();
  book.append([row('a')]);
  assert.throws(() => book.append(Array.from({length:210},(_,i)=>row('b',String(i)))),/候选/);
  assert.throws(() => book.append(Array(10000).fill(row('c'))), /10000/);
  assert.equal(book.entries.length,1);
  book.undo();
  assert.equal(book.entries.length,0);
});

test('导出保留所有状态，逗号和双引号可回读，公式和控制符作文本处理', () => {
  const book = lib.createBook();
  for (const prefix of ['=','@','+','-','\t＝','\u200b+','\u202e@']) {
    const title = prefix+'A,"云"\n桥';
    book.append([row(title,'+甲','@版'),row(title,'-乙','=版')]);
  }
  book.decide(book.pairs[0].id,'no');
  book.decide(book.pairs[1].id,'yes');
  const csv = lib.toCsv(book);
  assert.ok(csv.startsWith('\ufeff'));
  const {rows} = parseList(csv,'csv');
  assert.equal(rows.length,book.pairs.length+1);
  assert.equal(rows[1].cells[0],'已排除');
  assert.equal(rows[2].cells[0],'已确认');
  assert.equal(rows.at(-1).cells[0],'待核对');
  assert.ok(rows[1].cells.includes('\'=A,"云" 桥'));
  for (const {cells} of rows.slice(1)) {
    assert.ok(cells.includes("'+甲"));
    assert.ok(cells.includes("'=版"));
    assert.ok(cells.every(v=>!(/^[\s\p{Cf}]*[=+@＝-]|[\r\n\t\u202e]/u.test(v))));
  }
});
