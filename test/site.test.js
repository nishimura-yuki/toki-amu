import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile, readdir } from 'node:fs/promises';
const S = new URL('../site/', import.meta.url), text = f => readFile(new URL(f, S), 'utf8');
const own = (await readdir(S, { recursive: true })).filter(f => /\.(js|css|html|svg)$/.test(f) && !f.startsWith('vendor'));

test('公開するファイルに、鍵やメールアドレスの形がない', async () => {
  for (const f of own) assert.doesNotMatch(await text(f), /AKIA[0-9A-Z]{16}|gh[pousr]_\w{20}|github_pat_|PRIVATE KEY|[\w.+-]+@[\w-]+\.[a-z]{2,}|\/Users\//, f);
});
test('外部のサイトから何も読み込まない', async () => { for (const f of own) assert.doesNotMatch((await text(f)).replaceAll('http://www.w3.org/', ''), /(https?:)?\/\/[\w-]+\.[a-z]{2,}\//, f); });
test('どちらの画面も、最初に合言葉を確かめる', async () => { for (const f of ['js/landing.js', 'js/build.js']) assert.match(await text(f), /^(\/\/[^\n]*\n)*import '\.\/gate\.js';/, f); });
test('解説映像は、輪列の向きを自分で決めない', async () => { assert.doesNotMatch(await text('js/landing.js'), /turn\('(center|third|fourth)'/); });
test('HTMLが読み込むファイルは、すべてある', async () => { for (const f of ['index.html', 'build.html']) for (const [, u] of (await text(f)).matchAll(/(?:src|href)="([^"#?:]+)/g)) await access(new URL(u, S)); });
test('Three.jsは、記録したハッシュと一致する', async () => {
  for (const [, sum, f] of (await text('vendor/three/VERSION.txt')).matchAll(/^([0-9a-f]{64})\s+(\S+)$/gm)) assert.equal(createHash('sha256').update(await readFile(new URL('vendor/three/' + f, S))).digest('hex'), sum, f);
});
test('ロゴは、最初の画面とほかの画面で同じ形をしている', async () => { const d = s => [...s.matchAll(/ d="([^"]+)"/g)].map(m => m[1]); const l = d(await text('logo.svg')); assert.equal(l.length, 3); const h = (await text('index.html')).match(/<p class="brand">.*?<\/p>/)[0]; assert.deepEqual(d(h), l); });
