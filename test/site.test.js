import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { english } from '../build/english.mjs';
import { access, readFile, readdir } from 'node:fs/promises';
const S = new URL('../site/', import.meta.url), text = f => readFile(new URL(f, S), 'utf8');
const own = (await readdir(S, { recursive: true })).filter(f => /\.(js|css|html|svg)$/.test(f) && !f.startsWith('vendor'));

test('公開するファイルに、鍵やメールアドレスの形がない', async () => {
  for (const f of own) assert.doesNotMatch(await text(f), /AKIA[0-9A-Z]{16}|gh[pousr]_\w{20}|github_pat_|PRIVATE KEY|[\w.+-]+@[\w-]+\.[a-z]{2,}|\/Users\//, f);
});
test('外部のサイトから何も読み込まない', async () => { for (const f of own) assert.doesNotMatch((await text(f)).replaceAll('http://www.w3.org/', '').replaceAll('https://nishimura-yuki.github.io/toki-amu/', ''), /(https?:)?\/\/[\w-]+\.[a-z]{2,}\//, f); });
test('トップページは検索に載せ、組み立て画面は載せない', async () => { assert.doesNotMatch(await text('index.html'), /noindex/); assert.match(await text('build.html'), /noindex, follow/); });
test('検索用の英語ページに、日本語が残らない', async () => {
  const U = 'https://nishimura-yuki.github.io/toki-amu/', h = english(await text('index.html'), U); assert.doesNotMatch(h, /[\u3040-\u30ff\u4e00-\u9fff]/); assert.doesNotMatch(h.match(/<html[^>]*>/)[0], /data-lang/, '切り替えボタンの目印と重なると、画面が消える'); assert.ok(h.includes(`<link rel="canonical" href="${U}en/">`)); assert.ok(h.includes(`hreflang="ja" href="${U}"`));
  for (const [, u] of h.matchAll(/(?:src|href)="(?!https?:|#)([^"#?]+)/g)) await access(new URL('en/' + u, S));
});
test('解説映像は、輪列の向きを自分で決めない', async () => { assert.doesNotMatch(await text('js/landing.js'), /turn\('(center|third|fourth)'/); });
test('HTMLが読み込むファイルは、すべてある', async () => { for (const f of ['index.html', 'build.html']) for (const [, u] of (await text(f)).matchAll(/(?:src|href)="(?!https?:)([^"#?:]+)/g)) await access(new URL(u, S)); });
test('Three.jsは、記録したハッシュと一致する', async () => {
  for (const [, sum, f] of (await text('vendor/three/VERSION.txt')).matchAll(/^([0-9a-f]{64})\s+(\S+)$/gm)) assert.equal(createHash('sha256').update(await readFile(new URL('vendor/three/' + f, S))).digest('hex'), sum, f);
});
test('ロゴは、最初の画面、ほかの画面、文字盤で同じ形をしている', async () => {
  const d = s => [...s.matchAll(/ d="([^"]+)"/g)].map(m => m[1]), l = d(await text('logo.svg')), m = await import('../site/js/mark.js');
  assert.deepEqual(d((await text('index.html')).match(/<p class="brand">.*?<\/p>/)[0]), l); for (const p of [m.SPIRAL, m.THREAD, m.GAP]) assert.ok(l.includes(p));
});
