let drafts = [], busy = false;
const editor = $('importer');
const fields = {title:'游戏名称列',source:'来源平台列',edition:'版本列',kind:'类型列'};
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
    const remove = button('移除',()=>{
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
    options.append(makeChoice('清单格式',[
      ['auto','自动识别'],['csv','CSV（逗号）'],['tsv','TSV（制表符）'],['lines','每行一个名称']
    ],'auto',v=>updateFormat('format',v)));
    if (file) options.append(makeChoice('文件编码',[
      ['auto','自动（UTF-8 或带标记的 UTF-16）'],['gb18030','GB18030 / GBK']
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
  manual.placeholder = '例如 星港商店';
  manual.autocomplete = 'off';
  manual.spellcheck = false;
  manual.maxLength = 512;
  manual.value = item.platform;
  const label = el('label','wide','来源平台（必填）');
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
    area.append(el('p','muted','如果清单已包含平台列，粘贴后可以直接使用该列。'),platformInput(item));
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
  header.append(check,'首行是表头');
  area.append(header,controls);
  const options = table.rows[0].cells.map((s,i)=>[i,(i+1)+' · '+(s.slice(0,44)||'空')]);
  for (const [key,name] of Object.entries(fields)) {
    if (key!=='title' && key!=='source') continue;
    const choices = key==='title'?options:[[-1,'手动填写'],...options];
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
    sub.append(makeChoice(fields[key],[[-1,'忽略'],...options],m[key],v=>{
      m[key] = Number(v);
      issue();
      showRows();
    }));
  }
  details.append(el('summary','','版本与类型列（可选）'),sub);
  const summary = el('div','preview');
  area.append(details,summary);
  function showRows() {
    const first = Number(m.header);
    const sample = table.rows.slice(first,first+2);
    const count = table.rows.length-first;
    summary.replaceChildren(el('strong','',count+' 条 · 预览前 '+sample.length+' 条'));
    for (const {cells} of sample) {
      const text = [cells[m.title]||'缺少名称',m.source<0 ? item.platform || '待填平台' : cells[m.source]||'缺少平台',
        cells[m.edition],cells[m.kind]].filter(Boolean).join('　/　');
      summary.append(el('div','',text));
    }
  }
  showRows();
}

async function addFiles(list) {
  if (!list.length || busy) return;
  if (drafts.length + list.length > 20) return issue('一次最多 20 份，请减少选择或分批导入。');
  const files = [...list];
  busy = true;
  $('pick').disabled = $('submit').disabled = true;
  $('pick').textContent = '读取中…';
  try {
    for (const file of files) {
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) draft(file,null,'不支持此格式，请移除后换用 CSV、TSV 或 TXT。');
      else if (file.size > maxBytes) draft(file,null,'文件太大，请移除后拆成不超过 2 MiB 的文件。');
      else {
        let bytes;
        try { bytes = new Uint8Array(await file.arrayBuffer()); }
        catch { draft(file,null,'读取失败，请移除后重新选择文件。'); continue; }
        draft(file,bytes);
      }
    }
  } finally {
    busy = false;
    $('pick').disabled = $('submit').disabled = false;
    $('pick').replaceChildren(glyph('upload'),'继续选择文件');
    $('files').value = '';
  }
}

function openImport(files) {
  $('configs').replaceChildren();
  drafts = [];
  issue();
  $('import-heading').textContent = files?'导入文件':'粘贴清单';
  $('file-panel').hidden = !files;
  $('paste-panel').hidden = files;
  $('pick').replaceChildren(glyph('upload'),'选择文件');
  $('import-tip').textContent = '请核对预览与平台。累计最多 10000 条。' +
    (personal.size ? '将追加到你的 '+personal.size+' 行清单。' : '演示数据不会混入你的清单。');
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
  if (!drafts.length) return issue('请先选择要导入的文件。');
  const entries = [];
  let current;
  try {
    for (current of drafts) {
      const table = inspectInput(current);
      const batch = readRows(table,{...current.mapping,platform:current.platform});
      if (entries.length + batch.length + personal.size > maxRows)
        throw Error('累计超过 10000 条。请减少文件，或先导出再清空旧清单。');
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
  notify('已导入 '+entries.length+' 行，共找到 '+book.pairs.length+' 对候选。');
};
refresh();
