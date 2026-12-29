import addFinder from '../workspace.cjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const path = name => new URL('../' + name, import.meta.url);
const read = name => readFileSync(path(name),'utf8').replace(/\r\n/g,'\n').trim();
const icon = read('icon.svg');
const modules = ['locale','import','library','art','app','dialog'].map(name =>
  read('src/' + name + '.mjs').replace(/^import .+;$/gm,'').replace(/^export /gm,''));
const parts = {
  version:JSON.parse(read('package.json')).version, license:read('LICENSE'),
  style:read('src/style.css'), icon, favicon:encodeURIComponent(icon).replace(/'/g,'%27'),
  banner:read('src/banner.svg'), script:modules.join('\n\n')
};
parts.hash = createHash('sha256').update(parts.script).digest('base64');
let result= read('src/index.html').replace(/\{\{(\w+)\}\}/g, (_,key) => {
  if (!parts[key]) throw Error('Missing build input: ' + key);
  return parts[key];
});
result = addFinder(result);
writeFileSync(path('LXGameTwins.html'),result+'\n','utf8');
