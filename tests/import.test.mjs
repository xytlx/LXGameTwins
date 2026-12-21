import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../src/import.mjs';

const read = (text, platform, overrides) => {
  const table = data.parseList(text, overrides?.format);
  return data.readRows(table, { ...table.mapping, platform, ...overrides });
};

test('中文与乱序表头、BOM、全角列名及 CSV 引号', () => {
  const text = '\ufeff编号,来源平台,游戏名称,版本,类型\r\n1,星架,"弦桥, ""前夜""",豪华版,本体\r\n';
  assert.deepEqual(read(text), [
    { title: '弦桥, "前夜"', platform:'星架', edition:'豪华版', kind:'本体' }
  ]);
  assert.equal(read('ＮＡＭＥ,Store\n光井,云桥')[0].title, '光井');
});

test('TSV 多行字段保留内容并忽略空行与无关列', () => {
  const rows = read('Game Title\tPlatform\tMemo\n"蓝雾,\n天桥"\t甲\t""\n\n夏眠\t乙\t0');
  assert.deepEqual(rows.map(r => [r.title,r.platform]), [['蓝雾,\n天桥','甲'],['夏眠','乙']]);
});

test('按行粘贴不吞标题里的逗号和引号，允许强制不识别表头', () => {
  const rows = read('Name\n风, 雾\n原野"小屋"\n', '乙', {format:'lines',header:false});
  assert.deepEqual(rows.map(r => r.title), ['Name','风, 雾','原野"小屋"']);
});

test('可改选列、指定固定平台或覆盖表格中的平台', () => {
  const rows = read('id,作品,平台\n1,云意,错', '甲', { header:true,title:1,source:-1 });
  assert.deepEqual(rows[0], {title:'云意',platform:'甲',edition:'',kind:''});
  assert.equal(read('光井\n折月', '乙')[1].platform,'乙');
});

test('拒绝缺失平台、标题、空清单与无数据的列头', () => {
  assert.throws(() => read('晴钟'), /平台/);
  assert.throws(() => read('游戏名,平台\n晴钟,甲\n,乙'), /3.*名称/);
  assert.throws(() => read('游戏名,平台\n晴钟,'), /2.*平台/);
  for (const text of ['\n \n', '标题,来源']) assert.throws(() => read(text,'乙'),/没有|空/);
});

test('列错位、引号未闭合和引号后多余字符会给出可定位的错误', () => {
  for (const line of ['"秋潮,甲','"秋"潮,甲','秋"潮,甲','秋潮,甲,乙','秋潮']) {
    assert.throws(() => read('标题,平台\n'+line), /2.*(引号|列)/);
  }
});

test('拒绝二进制、超大输入、过宽行与过长名称', () => {
  assert.throws(() => read('a\0b','甲'), /文本/);
  assert.throws(() => read('风'.repeat(513),'乙'), /512/);
  assert.throws(() => read(','.repeat(150),'甲'), /列/);
  assert.throws(() => read('光井\n'.repeat(10001),'甲'), /10000/);
  assert.throws(() => read('a'.repeat(2200000),'甲'), /太大/);
});

test('解码 UTF-8、带标记 UTF-16 和显式选择的 GB18030，乱码不静默导入', () => {
  assert.equal(data.decode(new TextEncoder().encode('雾河')), '雾河');
  assert.equal(data.decode(Uint8Array.of(255,254,65,0)), 'A');
  const legacy = Uint8Array.of(0xd6,0xd0);
  assert.throws(() => data.decode(legacy), /编码/);
  assert.equal(data.decode(legacy,'gb18030'), '中');
});
