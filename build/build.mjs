// /src(読み取り専用)のサイトをまとめて小さくし、空の/outへ書き出す。既存のファイルは消さない
import { build } from 'esbuild';
import { english } from './english.mjs';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
const S = '/src/', O = '/out/', opt = { bundle: true, minify: true, charset: 'utf8', legalComments: 'eof', target: ['es2022', 'safari16.4', 'chrome108', 'firefox115'], logLevel: 'info' };
if ((await readdir(O)).length) throw new Error('出力先が空ではありません。新しいフォルダを指定してください。');
const r = await build({ ...opt, entryPoints: ['landing', 'build'].map(n => `${S}js/${n}.js`), outdir: O + 'js', format: 'esm', splitting: true, chunkNames: 'shared-[hash]', metafile: true });
await build({ ...opt, entryPoints: [S + 'js/lang.js', S + 'js/page.js'], outdir: O + 'js', format: 'iife' }); // 描画の前に動く、小さな普通のスクリプト
await build({ ...opt, entryPoints: [S + 'css/style.css'], outdir: O + 'css' });
const outs = Object.values(r.metafile.outputs), pre = n => outs.find(o => o.entryPoint?.endsWith(`js/${n}.js`)).imports.filter(i => i.kind === 'import-statement').map(i => `<link rel="modulepreload" href="js/${i.path.split('/').pop()}">\n`).join('');
for (const [h, n] of [['index', 'landing'], ['build', 'build']]) {
  const t = await readFile(`${S}${h}.html`, 'utf8'), k = '<script type="module"'; if (t.split(k).length !== 2) throw new Error(h);
  await writeFile(`${O}${h}.html`, t.replace(k, pre(n) + k));
}
await mkdir(O + 'vendor/three', { recursive: true }); for (const f of ['icon.svg', 'logo.svg', 'touch.png', 'og.jpg', 'sitemap.xml']) await cp(S + f, O + f);
for (const f of ['LICENSE', 'VERSION.txt']) await cp(S + 'vendor/three/' + f, O + 'vendor/three/' + f);
await mkdir(O + 'en'); await writeFile(O + 'en/index.html', english(await readFile(O + 'index.html', 'utf8'), 'https://nishimura-yuki.github.io/toki-amu/'));
await writeFile(O + '.nojekyll', '');
