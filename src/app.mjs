import {lx} from './locale.mjs';
import { decode, parseList, readRows, maxBytes, maxRows } from './import.mjs';
import { createBook, labels, normalize, toCsv } from './library.mjs';
import { glyph, stamp } from './art.mjs';

const $ = id => document.getElementById(id);
function el(tag, cls = '', text = '') {
  const elem = document.createElement(tag);
  elem.className = cls;
  elem.textContent = text;
  return elem;
}
function button(text, handler, cls = '', icon = '') {
  const b = el('button',cls,text);
  if (icon) b.prepend(glyph(icon));
  b.onclick = handler;
  return b;
}
document.querySelectorAll('[data-icon]').forEach(e => e.prepend(glyph(e.dataset.icon)));
document.querySelectorAll('[data-close]').forEach(e => e.onclick = () => e.closest('dialog').close());
let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  $('toast').hidden = false;
  $('toast').textContent = message;
  toastTimer = setTimeout(()=>{ $('toast').hidden = true; },3500);
}

function demoRows() {
  const sets = [
    [lx("Starport","星港商店"),lx("Cloud Courier","浮岛邮差"),lx("Pine Expedition","松林远征"),lx("Orange Sails","橙帆日记"),lx("Dusk Radio","暮色电台"),lx("Neon Vale","霓灯山谷"),lx("Sky Patrol II","云鲸小队 II"),lx("Dusk Radio DLC","暮色电台 DLC"),lx("Far Harbor Collection","远月港合集")],
    [lx("Spruce","云杉游戏"),lx("Cloud Courier","浮岛邮差"),lx("Pine Expedition Deluxe","松林远征 豪华版"),lx("Orange Sails","橙帆日记"),lx("Dusk Radio","暮色电台"),lx("Kite Lines","风筝线路"),lx("Sky Patrol","云鲸小队"),lx("Far Harbor","远月港")],
    [lx("Moon Bay","月湾平台"),lx("Neon Vale","霓灯山谷"),lx("Sky Patrol ＩＩ","云鲸小队 ＩＩ"),lx("Kite Lines: Eve","风筝线路：前夜"),lx("Pine Expedition 2","松林远征 2"),lx("Dusk Radio Soundtrack","暮色电台 原声带"),lx("Coral Channel","珊瑚航道")]
  ];
  return sets.flatMap(([platform,...names]) =>
    names.map(title => ({title,platform,edition:'',kind:''})));
}
const personal = createBook();
let book = createBook(demoRows());
let tab = 'pending', page = 0, sources, filtered = [];
const pageSize = 24;
const palette = ['sun','peak','moon','gem'];

function info(title,...nodes) {
  $('info-title').textContent = title;
  $('info-body').replaceChildren(...nodes);
  $('info').showModal();
  $('info-body').scrollTop = 0;
}
$('help').onclick = () => info(lx("Help","使用帮助"),$('guide').content.cloneNode(true));
function inspect(source) {
  const tip = el('p','muted',source.list.length+lx(" entries. Rows for the same title, edition and type are combined."," 条记录。重复导入的同名同版本记录合并计数。"));
  const entries = el('div','inventory');
  const more = button(lx("Show more","显示更多"),draw);
  let offset = 0;
  function draw() {
    for (const item of source.list.slice(offset,offset+60)) {
      const line = el('div','entry');
      line.append(el('bdi','',item.title), el('span','muted',extra(item)));
      entries.append(line);
    }
    offset += 60;
    more.hidden = offset >= source.list.length;
  }
  draw();
  info(source.name,tip,entries,more);
}
function extra(entry) {
  return [entry.edition,entry.kind,entry.count>1 ? entry.count+lx(" rows"," 行") : ''].filter(Boolean).join(' · ');
}
function drawSources() {
  sources = new Map();
  for (const item of book.entries) {
    if (!sources.has(item.origin)) sources.set(item.origin,{index:sources.size,name:item.platform,list:[]});
    sources.get(item.origin).list.push(item);
  }
  $('total').textContent = book.entries.length + lx(" entries"," 条");
  const box = $('platforms');
  box.replaceChildren();
  if (!sources.size) box.append(el('p','muted',lx("Import a list to see your games by store.","导入清单后，在这里查看各平台的游戏。")));
  const items = Array.from(sources.values());
  let offset = 0;
  const more = button(lx("More stores","更多平台"),next,'bare');
  function next() {
    for (const s of items.slice(offset,offset+12)) {
      const b = button('',()=>inspect(s),'source bare');
      const badge = el('span','emblem tint'+s.index%4);
      badge.append(glyph(palette[s.index%4]));
      b.append(badge,el('bdi','',s.name),el('span','push muted',s.list.length),glyph('next'));
      box.insertBefore(b,more);
    }
    offset += 12;
    more.hidden = offset >= items.length;
  }
  box.append(more);
  next();
  $('clear').hidden = book !== personal || !book.size;
}
function resetFilters() {
  $('search').value = '';
  $('confidence').value = 'all';
  tab = 'pending';
  page = 0;
}
function refresh(reset = false) {
  if (reset) resetFilters();
  const demo = book !== personal;
  $('sample').hidden = !demo;
  $('switch').hidden = demo && !personal.size && !personal.canUndo;
  $('switch').textContent = demo ? lx("Back to my games","返回我的清单") : lx("Try demo","查看演示");
  $('hint').textContent = demo
    ? lx("Try a few matches below. Your first import replaces the demo.","用虚构清单体验查重，导入自己的清单后自动退出演示。")
    : lx("Add lists from different stores. Review each pair and export before closing.","添加不同平台的游戏清单，逐对核对同名游戏。刷新或关闭前请导出。");
  $('save').disabled = !book.pairs.length;
  $('pairs').textContent = book.pairs.length + lx(" pairs"," 对");
  drawSources();
  update();
}
$('switch').onclick = () => {
  book = book === personal ? createBook(demoRows()) : personal;
  refresh(true);
};
$('clear').onclick = () => {
  const actions = el('div','flex');
  actions.append(button(lx("Cancel","取消"),()=>$('info').close(),'push'),button(lx("Clear now","确认清空"),()=>{
    book.clear();
    $('info').close();
    refresh(true);
    notify(lx("Lists cleared. Choose Undo to restore them.","已清空当前清单，可点击撤销找回。"));
  },'danger'));
  info(lx("Clear your lists?","清空清单？"),el('p','',lx("This removes the current list and decisions. Files stay unchanged. You can undo the last clear.","本页的游戏和核对状态将清空，原文件不受影响。可撤销最近一次清空。")),actions);
};
$('undo').onclick = () => {
  book.undo();
  refresh(true);
  notify(lx("Last change undone. Filters cleared.","已撤销上一步，筛选已重置。"));
};
$('save').onclick = () => {
  const a = el('a');
  const url = URL.createObjectURL(new Blob([toCsv(book)],{type:'text/csv;charset=utf-8'}));
  a.href = url;
  a.download = 'LXGameTwins-'+(book===personal?lx("Report","对照表"):lx("Demo","虚构演示"))+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notify(lx("Export requested for all ","已请求导出全部 ")+book.pairs.length+lx(" pairs. Check your downloads."," 对，请在浏览器下载记录中查看。"));
};

function update() {
  $('undo').disabled = !book.canUndo;
  const totals = {pending:0,yes:0,no:0};
  const n = book.pairs.length;
  for (const pair of book.pairs) totals[book.status(pair.id)]++;
  $('tabs').replaceChildren();
  $('counts').replaceChildren();
  for (const [key,label] of Object.entries(labels)) {
    const b = button(label,()=>{
      tab = key;
      page = 0;
      update();
      $('tabs').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    },'bare');
    b.append(el('span','',totals[key]));
    b.setAttribute('aria-pressed', String(tab === key));
    $('tabs').append(b);
    const row = el('div','flex '+key,label);
    row.append(el('strong','push',totals[key]));
    $('counts').append(row);
  }
  const done = n-totals.pending;
  $('percent').textContent = (n ? Math.floor(100*done/n) : 0)+'%';
  $('done').textContent = lx("Reviewed ","已核对 ")+done+' / '+n+lx(" pairs"," 对");
  $('bar').max = n || 1;
  $('bar').value = done;
  filter();
}

function filter() {
  const q = normalize($('search').value);
  const mode = $('confidence').value;
  filtered = book.pairs.filter(p =>
    book.status(p.id) === tab &&
    (mode === 'all' || p.low === (mode === 'low')) &&
    (!q || [p.a,p.b].some(e=>e.full.includes(q) || e.origin.includes(q) || e.version.includes(q))));
  page = Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
  drawPairs();
}
$('search').oninput = $('confidence').onchange = () => { page = 0; filter(); };

function emptyList() {
  const empty = el('div','empty');
  let heading, detail;
  if (!book.pairs.length) {
    heading = sources.size < 2 ? lx("Add a list from a different store","请再导入另一个平台的清单") : lx("No matching titles across stores","没有找到跨平台同名候选");
    detail = !book.size ? lx("Import or paste lists for at least two stores.","从上方导入或粘贴至少两个平台的清单。") :
      lx("Select a store to check the titles. Undo the import to correct column or store choices.","点击来源平台检查名称。若选错了列或平台，撤销导入后重试。");
    if (!book.size) heading = lx("Ready for your first list?","准备好第一份清单了吗？");
  } else if ($('search').value || $('confidence').value !== 'all') {
    heading = lx("Nothing matches these filters","筛选条件下没有结果");
    detail = lx("Try another keyword or return to all pending matches.","试试其他关键词，或返回全部待核对项。");
    empty.append(button(lx("Reset filters","重置筛选"),()=>refresh(true)));
  } else {
    heading = tab==='pending' ? lx("All pairs reviewed","所有候选已核对") : lx("No matches in ","暂无")+labels[tab]+lx("","的候选");
    detail = tab==='pending' ? lx("Export the report to keep your decisions.","请导出对照表，保留本次判断。") : lx("Choose Confirm or Dismiss in the pending queue.","在待核对中选择「确认重复」或「排除」。");
  }
  empty.prepend(glyph('search'), el('h3','',heading),el('p','muted',detail));
  $('list').append(empty);
}
function side(entry) {
  const block = el('div','side');
  const origin = el('span','origin tint'+sources.get(entry.origin).index%4);
  origin.append(el('bdi','',entry.platform));
  block.append(el('bdi','title',entry.title));
  if (extra(entry)) block.append(el('small','muted',extra(entry)));
  block.append(origin);
  return block;
}
function pairRow(pair) {
  const article = el('article','pair');
  const match = el('div','match');
  const tag = el('span',pair.low?'badge warn':'badge good', pair.low?lx("Check details","低置信"):lx("Same title","同名"));
  tag.prepend(glyph(pair.low?'alert':'check'));
  match.append(tag,el('small','muted',pair.reason));
  const actions = el('div','actions');
  function decide(status,event) {
    const focus = !event.detail;
    const i = [...$('list').children].indexOf(article);
    book.decide(pair.id,status);
    update();
    if (focus) {
      const next = $('list').children[Math.min(i,$('list').childElementCount-1)];
      (next?.querySelector('button') || $('undo')).focus();
    }
    notify((status==='pending'?lx("Returned to pending","已恢复待核对"):labels[status])+lx(". Choose Undo to reverse this.","，如有误可撤销。"));
  }
  if (tab === 'pending') {
    actions.append(button(lx("Confirm","确认重复"),e=>decide('yes',e),'accept','check'),
      button(lx("Dismiss","排除"),e=>decide('no',e),'reject','x'));
  } else actions.append(button(lx("Return to pending","恢复待核对"),e=>decide('pending',e),'','undo'));
  const titles = el('div','titles');
  titles.append(side(pair.a),glyph('compare'),side(pair.b));
  article.append(stamp(pair.a.index),titles,match,actions);
  return article;
}
function drawPairs() {
  const start = page*pageSize;
  $('list').replaceChildren(...filtered.slice(start,start+pageSize).map(pairRow));
  if (!filtered.length) emptyList();
  const pages = $('pages');
  pages.replaceChildren();
  if (filtered.length <= pageSize) return;
  function turn(delta) {
    page += delta;
    drawPairs();
    $('results').focus();
    $('results').scrollIntoView();
  }
  const prev = button(lx("Previous","上一页"),()=>turn(-1));
  const next = button(lx("Next","下一页"),()=>turn(1));
  prev.disabled = !page;
  next.disabled = start+pageSize>=filtered.length;
  pages.append(prev,el('span','muted',(page+1)+' / '+Math.ceil(filtered.length/pageSize)),next);
}
