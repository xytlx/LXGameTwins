import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = name => readFileSync(new URL('../'+name, import.meta.url),'utf8');
const html = existsSync(new URL('../LXGameTwins.html',import.meta.url)) ? read('LXGameTwins.html') : '';

test('离线文件包含完整 MIT 许可和当前版本', () => {
  assert.ok(html.includes(read('LICENSE').trim()));
  assert.ok(html.includes(JSON.parse(read('package.json')).version));
});
test('页面内嵌图标，拒绝外部资源与网络连接', () => {
  assert.ok(html.includes('data:image/svg+xml,'));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(html,/<(?:script|img|link)\b[^>]*(?:src|href)="(?!data:)/i);
  assert.doesNotMatch(read('icon.svg'),/<(?:script|image|foreignObject)|\bhref=/i);
});
