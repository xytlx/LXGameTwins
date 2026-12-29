const lxKey='LXGameTwins.language';
function firstLanguage() {
  try { return localStorage.getItem(lxKey)==='zh-CN'?'zh-CN':'en' } catch { return 'en' }
}
function rememberLanguage(code) {
  try { localStorage.setItem(lxKey,code) } catch { /* Storage is optional, including for local files. */ }
}
function updateSwitch(english) {
  document.documentElement.lang=english?'en':'zh-CN';
  document.getElementById('en').setAttribute('aria-pressed',String(english));
  document.getElementById('zh').setAttribute('aria-pressed',String(!english));
  document.querySelector('.lx-languages').setAttribute('aria-label',english?'Language':'语言');
}

// Bind only the initial page copy. User text, imported files and generated results are never traversed.
const lxPage={
  "LXGameTwins · 跨平台游戏库查重助手": "LXGameTwins · Compare game libraries",
  "跳到查重结果": "Skip to matches",
  "离线运行": "Offline",
  "查看演示": "Try demo",
  "使用帮助": "Help",
  "请用启用 JavaScript 的新版浏览器打开本文件。": "Open this file in a modern browser with JavaScript enabled.",
  "跨平台游戏库查重": "Compare your game libraries",
  "虚构演示": "Demo",
  "导入不同平台的游戏清单，逐对核对同名游戏。导入成功后自动退出演示。": "Compare titles from different stores. Your first import replaces the demo.",
  "导入文件": "Import files",
  "粘贴清单": "Paste a list",
  "来源平台": "Libraries",
  "清空清单": "Clear lists",
  "核对进度": "Review progress",
  "只在本页处理，不修改原文件。刷新或关闭前请导出对照表。": "Your files stay unchanged. Export before closing or refreshing.",
  "查重结果": "Matches",
  "撤销": "Undo",
  "导出对照表": "Export CSV",
  "处理状态": "Review status",
  "搜索名称或平台": "Title or store",
  "匹配提示": "Match type",
  "全部匹配": "All matches",
  "仅同名": "Same title",
  "仅低置信": "Check details",
  "仅作名称对照，无法核实购买或授权。": "Titles are clues. They cannot prove purchases or licensing.",
  "关闭导入": "Close import",
  "选择文件": "Choose files",
  "可多选或拖入 CSV、TSV、TXT。单份不超过 2 MiB，一次最多 20 份。": "Drop up to 20 CSV, TSV or TXT files here. Limit 2 MiB per file.",
  "游戏清单": "Game list",
  "每行一个游戏名，也可以粘贴带表头的表格。\n例如\n浮岛邮差\n暮色电台": "Paste a table with headers or enter one title per line.\nFor example\nCloud Courier\nDusk Radio",
  "取消": "Cancel",
  "导入并查重": "Import and compare",
  "关闭": "Close",
  "1　导入两个或更多平台": "1　Add two or more libraries",
  "点击「导入文件」多选清单，或「粘贴清单」每行写一个游戏名。没有平台列时，每份填一个来源平台，再次导入会追加。首次打开的演示使用虚构清单，与你的清单分开。": "Choose Import files, or Paste a list with one title per line. Specify a store when the list has no store column. Each import adds to your library. Demo data stays separate.",
  "也可直接粘贴下方示例。预览里若有表头被当作游戏，请勾选首行表头。标题内有逗号时可选「每行一个名称」，表格文件则用双引号包住该字段。": "Try pasting this sample. If headings appear as games, select First row has headers. For titles with commas use One title per line or enclose the field in double quotes in CSV.",
  "游戏名称,平台,版本\n浮岛邮差,云杉游戏,\n浮岛邮差,暮帆馆,豪华版": "Title,Platform,Edition\nCloud Courier,Spruce,\nCloud Courier,Sunset Sail,Deluxe",
  "2　看依据，逐对决定": "2　Check both sides of a match",
  "只比较不同平台。统一全半角、大小写和空白，保留续集编号。常见版本、分隔符等差异会提示低置信。识别出的附加内容、合集、原声和试玩与本体分开。名称相同也可能是不同游戏，请核对内容后再确认。": "Only different stores are compared. Letter case, spacing and character widths are normalized. Sequel numbers stay. Editions and separators may need checking. Recognized expansions, bundles, soundtracks and demos stay separate. Check even exact title matches.",
  "点击平台可看其清单。平台内同名且版本和类型相同的重复行合并计数。不同语言译名、别名或未识别的版本可能漏报。低置信标签只作提示。": "Select a store for its list. Rows with the same title, edition and type in one store count as one entry. Translations, aliases and unusual editions may be missed. Check details flags a potential discrepancy.",
  "3　保存与恢复": "3　Save and recover",
  "「撤销」可以回退核对、导入或最近一次清空。也能在已确认、已排除中恢复单对。没有候选时，请检查平台名、列选项、原始标题和筛选条件。": "Undo reverses a decision, import or the latest clear. Restore individual matches in Confirmed or Dismissed. If the queue is empty, check your store names, selected columns, original titles and filters.",
  "「导出对照表」把所有候选及状态保存为 CSV，包含原名称、平台、版本、类型和行数，与筛选无关。请到浏览器下载记录中查看，分享前检查私人信息。": "Export CSV includes all matches and their decisions, original titles, stores, editions, types and counts regardless of filters. Look in browser downloads and review private data before sharing.",
  "页面离线运行，不连接商店，不修改文件、账号或授权。刷新和关闭会丢失本页进度，CSV 仅供查看，不能还原会话。": "This offline tool has no access to stores or accounts. Refreshing or closing clears the session. The report cannot restore a session.",
  "关于 LXGameTwins v0.2.1 · MIT 许可": "About LXGameTwins v0.2.1 · MIT license"
};
let lxEnglish=typeof document!=='undefined' && firstLanguage()==='en';
export function lx(english,chinese) { return lxEnglish?english:chinese }
export function lxInstall(onChange) {
  const setters=[];
  function bind(value,put) {
    const key=value.trim();
    if (!Object.hasOwn(lxPage,key)) return;
    const target=value.replace(key,()=>lxPage[key]);
    setters.push(()=>put(lx(target,value)));
  }
  for (const root of [document.documentElement,document.getElementById('guide').content]) {
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;
  while ((node=tree.nextNode())) {
    const ref=node;
    if (!ref.parentElement?.closest('svg,script,style,code,textarea,[contenteditable],.lx-languages'))
      bind(ref.data,v=>ref.data=v);
  }
  }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt],[label],[aria-description],[data-tip],[data-title]')) {
    for(const key of ['title','aria-label','placeholder','alt','label','aria-description','data-tip','data-title']) {
      if (el.hasAttribute(key)) bind(el.getAttribute(key),v=>el.setAttribute(key,v));
    }
  }
  function apply() {
    updateSwitch(lxEnglish);
    for(const set of setters) set();
  }
  apply();
  for (const id of ['en','zh']) {
    document.getElementById(id).addEventListener('click',()=>{
      if (lxEnglish===(id==='en')) return;
      lxEnglish=id==='en';
      rememberLanguage(lx('en','zh-CN'));
      apply();
      onChange();
    });
  }
}
