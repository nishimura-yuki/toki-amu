# Toki - Amu

「時を編む」。自分の手で組み上げる、機械式時計。

https://nishimura-yuki.github.io/toki-amu/

静的サイトです。ソースは `site/` にあり、手元ではビルドなしでそのまま動きます。

## 公開する
`main` に送ると、GitHub Actions(`.github/workflows/pages.yml`)がテスト、圧縮、公開まで行います。テストが1件でも失敗すると公開しません。

`git add -A` → `git commit` → `git push`

使う道具は、Actionsはコミット番号、Nodeのイメージとesbuildはハッシュで固定しています。

## 手元で動かす

- 起動: `limactl start watch` のあと `limactl shell --workdir /work watch docker compose up -d` → http://127.0.0.1:8080/
- 停止: `limactl shell --workdir /work watch docker compose down`、VMごと止めるなら `limactl stop watch`
- `site/js/mech.js` 動きと歯数、`teeth.js` 歯形と接触の計算、`works.js` 歯車の連動、`parts.js` 部品の形と組み立て順、`film.js` 解説映像の再生、`landing.js` トップページ、`build.js` 組み立て画面、`engine.js` 描画
- Three.js 0.187.0 を同梱。出所とハッシュは `site/vendor/three/VERSION.txt`
- `server/nginx.conf` のセキュリティヘッダー(CSPなど)は、公開先でも同じ設定が必要です

## テスト
Node標準のテスト機能だけを使い、ネットワークなしのコンテナで動かします(追加のパッケージはありません)。

`limactl shell --workdir /work watch docker run --network none --read-only --cap-drop ALL --security-opt no-new-privileges -v /work:/w:ro -w /w toki-build npm test`

- `test/gears` 歯のかみ合いと回転比、`escapement` ガンギ車とアンクル、`winding` コハゼ・巻き止まり・巻真、`parts` 組み立て順と部品の形、`i18n` 英語の抜け、`site` 公開するファイルの点検
- 画面の操作は、このテストには含みません

## 言葉
画面の文章は日本語で書き、英語は`site/js/en.js`(プログラム中の文章)とHTMLの`data-en`に足します。検索用の英語ページ`en/`は、圧縮のときに`data-en`から自動で作ります。

## 手元で圧縮版を確かめる
公開はActionsが行うので、普段は不要です。

esbuild(0.28.2、`build/package-lock.json`でハッシュまで固定)を、VM内のネットワークなしコンテナで動かします。Macでは`npm install`しません。

1. 空の出力先を作る(例: `mkdir -p dist/r2`)。既存の出力先には書き込みません
2. `limactl shell --workdir /work watch docker build -t toki-build build`
3. `limactl shell --workdir /work watch docker run --network none --read-only --cap-drop ALL --security-opt no-new-privileges -v /work/site:/src:ro -v /work/dist/r2:/out toki-build`
4. `compose.yaml`の`release`の出力先を書き換えて起動し、http://127.0.0.1:5173/ で確認する


## ライセンス
プログラムと文章は[MITライセンス](LICENSE)です。著作権表示を残せば、使う、直す、配る、売ることができます。

- **名前とロゴは対象外です。** 「Toki - Amu」の名前と、ロゴ・アイコン(`site/logo.svg`、`site/icon.svg`、`site/touch.png`、`site/og.jpg`、`site/js/mark.js`と、`site/index.html`の中のロゴ)は、このライセンスに含みません。改造版を公開するときは、別の名前とロゴに差し替えてください。
- 同梱のThree.jsは、Three.jsのMITライセンス(`site/vendor/three/LICENSE`)に従います。

The code and text are MIT licensed. The name "Toki - Amu" and the logo are not: please use your own when you publish a modified version.
