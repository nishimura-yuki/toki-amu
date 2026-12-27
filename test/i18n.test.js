import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { EN } from '../site/js/en.js';
import { translate } from '../site/js/i18n.js';

const S = new URL('../site/', import.meta.url), JA = /[\u3040-\u30ff\u4e00-\u9fff]/, holes = s => (s.match(/\{\d\}/g) || []).sort().join();
const src = {}; for (const f of await readdir(new URL('js/', S))) if (!['en.js', 'page.js', 'lang.js', 'i18n.js'].includes(f)) src[f] = (await readFile(new URL('js/' + f, S), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(),])\/\/[^\n]*/g, '$1');
const strings = Object.entries(src).flatMap(([f, s]) => [...s.matchAll(/`(?:[^`\\]|\\.)*`|'(?:[^'\\]|\\.)*'/g)].map(m => [f, m[0]]).filter(([, m]) => JA.test(m)));

test('プログラム中の日本語には、すべて英語がある', () => { assert.ok(strings.length > 150); for (const [f, m] of strings) assert.ok(m.slice(1, -1) in EN, `${f}: ${m}`); });
test('使っていない訳が残っていない', () => { const used = new Set(strings.map(([, m]) => m.slice(1, -1))); assert.deepEqual(Object.keys(EN).filter(k => !used.has(k)), []); });
test('英語に日本語が混ざらず、値の入る場所もそろっている', () => { for (const [k, v] of Object.entries(EN)) { assert.ok(v.trim() && !JA.test(v), k); assert.equal(holes(v), holes(k), k); } });
test('値を入れて訳せる', () => { assert.equal(translate('en', '残り{0}時間', [8]), '8 h left'); assert.equal(translate('ja', '残り{0}時間', [8]), '残り8時間'); });
for (const f of ['index.html', 'build.html']) test(`${f}の日本語には、すべて英語がある`, async () => {
  const h = await readFile(new URL(f, S), 'utf8');
  for (const [m, tag, attrs, text] of h.matchAll(/<(\w+)([^<>]*)>([^<]+)/g)) if (JA.test(text) && !['br', 'wbr'].includes(tag)) assert.match(attrs, /data-en="[^"]+"/, m);
  for (const [m] of h.matchAll(/<[^<>]*(?:aria-label|content)="[^"]*[\u3040-\u30ff\u4e00-\u9fff][^"]*"[^<>]*>/g)) assert.match(m, /data-en(-label)?="[^"]+"/);
  for (const [, v] of h.matchAll(/data-en(?:-label)?="([^"]*)"/g)) assert.ok(v && !JA.test(v), v);
});
