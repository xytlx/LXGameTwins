import {lx,lxInstall} from './locale.mjs';
let drafts = [], busy = false;
const editor = $('importer');
const fields = () => ({title:lx("Title column","游戏名称列"),source:lx("Store column","来源平台列"),edition:lx("Edition column","版本列"),kind:lx("Type column","类型列")});
function issue(message = '') {
  $('error').textContent = message;
  $('error').hidden = !message;
  if (message) $('error').focus();
}
function makeChoice(label,options,value,change) {
  const control = el('select');
  for (const [id,name] of options) control.add(new Option(name,id));
  control.value = value;
  control.onchange = () => change(control.value);
  const box = el('label','',label);
  box.append(control);
  return box;
}
function draft(file = null,bytes = null,problem = '') {
  const panel = el('section','draft');
  const item = {file,bytes,problem,panel,format:'auto',encoding:'auto',platform:'',mapping:null};
  if (file) {
    const head = el('div','flex');
    const remove = button(lx("Remove","移除"),()=>{
      drafts = drafts.filter(d=>d!==item);
      panel.remove();
      issue();
    },'bare push','x');
    head.append(el('bdi','filename',file.name),remove);
    panel.append(head);
  }
  const options = el('div','options');
  const content = el('div');
  function updateFormat(key,value) {
    item[key] = value;
    item.mapping = null;
    preview(item);
  }
  if (!problem) {
    options.append(makeChoice(lx("List format","清单格式"),[
      ['auto',lx("Detect automatically","自动识别")],['csv',lx("CSV (comma)","CSV（逗号）")],['tsv',lx("TSV (tab)","TSV（制表符）")],['lines',lx("One title per line","每行一个名称")]
    ],'auto',v=>updateFormat('format',v)));
    if (file) options.append(makeChoice(lx("Text encoding","文件编码"),[
      ['auto',lx("Automatic (UTF-8 or marked UTF-16)","自动（UTF-8 或带标记的 UTF-16）")],['gb18030','GB18030 / GBK']
    ],'auto',v=>updateFormat('encoding',v)));
  }
  panel.append(options,content);
  item.content = content;
  drafts.push(item);
  $('configs').append(panel);
  preview(item);
}
function inspectInput(item) {
  if (item.problem) throw Error(item.problem);
  const raw = item.file ? decode(item.bytes,item.encoding) : $('paste').value;
  const format = item.format === 'auto' && /\.tsv$/i.test(item.file?.name) ? 'tsv' : item.format;
  return parseList(raw,format);
}
function platformInput(item, onEdit = () => {}) {
  const manual = el('input','manual');
  manual.placeholder = lx("For example, Starport","例如 星港商店");
  manual.autocomplete = 'off';
  manual.spellcheck = false;
  manual.maxLength = 512;
  manual.value = item.platform;
  const label = el('label','wide',lx("Store (required)","来源平台（必填）"));
  label.append(manual);
  manual.oninput = () => { item.platform = manual.value; issue(); onEdit(); };
  return label;
}
function preview(item) {
  issue();
  const area = item.content;
  const restoreOpen = area.querySelector('details')?.open;
  area.replaceChildren();
  if (!item.file && !$('paste').value.trim()) {
    area.append(el('p','muted',lx("If your table includes a store column, you can select it after pasting.","如果清单已包含平台列，粘贴后可以直接使用该列。")),platformInput(item));
    return;
  }
  let table;
  try {
    table = inspectInput(item);
  } catch (e) {
    area.append(el('p','problem',e.message));
    return;
  }
  const m = item.mapping ||= {...table.mapping};
  const controls = el('div','options');
  const header = el('label','toggle');
  const check = el('input');
  check.type = 'checkbox';
  check.checked = m.header;
  check.onchange = () => {
    m.header = check.checked;
    preview(item);
    area.querySelector('[type=checkbox]').focus({preventScroll:true});
  };
  header.append(check,lx("First row has headers","首行是表头"));
  area.append(header,controls);
  const options = table.rows[0].cells.map((s,i)=>[i,(i+1)+' · '+(s.slice(0,44)||lx("Blank","空"))]);
  for (const [key,name] of Object.entries(fields())) {
    if (key!=='title' && key!=='source') continue;
    const choices = key==='title'?options:[[-1,lx("Enter manually","手动填写")],...options];
    controls.append(makeChoice(name,choices,m[key],v=>{
      m[key] = Number(v);
      preview(item);
      area.querySelectorAll('select')[key==='title'?0:1].focus({preventScroll:true});
    }));
  }
  if (m.source < 0) controls.append(platformInput(item,showRows));
  const details = el('details');
  details.open = restoreOpen || false;
  const sub = el('div','options');
  for (const key of ['edition','kind']) {
    sub.append(makeChoice(fields()[key],[[-1,lx("Skip","忽略")],...options],m[key],v=>{
      m[key] = Number(v);
      issue();
      showRows();
    }));
  }
  details.append(el('summary','',lx("Edition and type (optional)","版本与类型列（可选）")),sub);
  const summary = el('div','preview');
  area.append(details,summary);
  function showRows() {
    const first = Number(m.header);
    const sample = table.rows.slice(first,first+2);
    const count = table.rows.length-first;
    summary.replaceChildren(el('strong','',count+lx(" entries · previewing "," 条 · 预览前 ")+sample.length+lx(" entries"," 条")));
    for (const {cells} of sample) {
      const text = [cells[m.title]||lx("Missing title","缺少名称"),m.source<0 ? item.platform || lx("Enter store","待填平台") : cells[m.source]||lx("Missing store","缺少平台"),
        cells[m.edition],cells[m.kind]].filter(Boolean).join('　/　');
      summary.append(el('div','',text));
    }
  }
  showRows();
}

async function addFiles(list) {
  if (!list.length || busy) return;
  if (drafts.length + list.length > 20) return issue(lx("Import up to 20 files at once. Split your selection.","一次最多 20 份，请减少选择或分批导入。"));
  const files = [...list];
  busy = true;
  $('pick').disabled = $('submit').disabled = true;
  $('pick').textContent = lx("Reading…","读取中…");
  try {
    for (const file of files) {
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) draft(file,null,lx("Unsupported format. Remove this file and choose CSV, TSV or TXT.","不支持此格式，请移除后换用 CSV、TSV 或 TXT。"));
      else if (file.size > maxBytes) draft(file,null,lx("File too large. Remove this file and split it into files of 2 MiB or less.","文件太大，请移除后拆成不超过 2 MiB 的文件。"));
      else {
        let bytes;
        try { bytes = new Uint8Array(await file.arrayBuffer()); }
        catch { draft(file,null,lx("Could not read this file. Remove it and select it again.","读取失败，请移除后重新选择文件。")); continue; }
        draft(file,bytes);
      }
    }
  } finally {
    busy = false;
    $('pick').disabled = $('submit').disabled = false;
    $('pick').replaceChildren(glyph('upload'),lx("Add more files","继续选择文件"));
    $('files').value = '';
  }
}

function openImport(files) {
  $('configs').replaceChildren();
  drafts = [];
  issue();
  $('import-heading').textContent = files?lx("Import files","导入文件"):lx("Paste a list","粘贴清单");
  $('file-panel').hidden = !files;
  $('paste-panel').hidden = files;
  $('pick').replaceChildren(glyph('upload'),lx("Choose files","选择文件"));
  $('import-tip').textContent = lx("Check the preview and stores. The total limit is 10,000 rows.","请核对预览与平台。累计最多 10000 条。") +
    (personal.size ? lx("Adding to a list with ","将追加到你的 ")+personal.size+lx(" rows."," 行清单。") : lx("Demo entries stay separate.","演示数据不会混入你的清单。"));
  if (!files) draft();
  editor.showModal();
  (files ? $('pick') : $('paste')).focus();
  $('import-body').scrollTop = 0;
}
editor.oncancel = event => { if (busy) event.preventDefault(); };
editor.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { if (!busy) editor.close(); });
editor.addEventListener('close',()=>{
  drafts = [];
  $('configs').replaceChildren();
  $('paste').value = '';
  $('files').value = '';
});
$('upload').onclick = () => openImport(true);
$('write').onclick = () => openImport(false);
$('pick').onclick = () => $('files').click();
$('files').onchange = () => addFiles($('files').files);
editor.ondragover = e => { if (!$('file-panel').hidden) e.preventDefault(); };
editor.ondrop = e => {
  if (e.dataTransfer.files.length) {
    e.preventDefault();
    if (!$('file-panel').hidden) addFiles(e.dataTransfer.files);
  }
};
$('paste').oninput = () => {
  drafts[0].mapping = null;
  preview(drafts[0]);
};
$('submit').onclick = () => {
  if (busy) return;
  if (!drafts.length) return issue(lx("Choose files to import.","请先选择要导入的文件。"));
  const entries = [];
  let current;
  try {
    for (current of drafts) {
      const table = inspectInput(current);
      const batch = readRows(table,{...current.mapping,platform:current.platform});
      if (entries.length + batch.length + personal.size > maxRows)
        throw Error(lx("Over 10,000 rows. Import fewer files or export and clear your list first.","累计超过 10000 条。请减少文件，或先导出再清空旧清单。"));
      entries.push(...batch);
    }
    current = null;
    personal.append(entries);
  } catch (e) {
    issue((current?.file ? current.file.name+' · ' : '')+e.message);
    current?.panel.scrollIntoView({block:'nearest'});
    return;
  }
  book = personal;
  editor.close();
  refresh(true);
  notify(lx("Imported ","已导入 ")+entries.length+lx(" rows. Found "," 行，共找到 ")+book.pairs.length+lx(" possible matches."," 对候选。"));
};
lxInstall(()=>{
  $('toast').hidden=true;
  if (book!==personal) book.relabelDemo(demoRows());
  refresh();
});
refresh();
