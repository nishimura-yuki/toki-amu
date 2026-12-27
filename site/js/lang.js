// 表示する言語を、描画の前に決める。順番：URLの?lang= → 前回の選択 → ブラウザの設定
(() => {
  const K = 'watch:lang', ok = v => v === 'ja' || v === 'en', q = new URLSearchParams(location.search).get('lang');
  let v = null; try { if (ok(q)) localStorage.setItem(K, q); v = localStorage.getItem(K); } catch { /* 保存できない環境 */ }
  if (ok(q)) v = q; if (!ok(v)) v = /^ja\b/i.test(navigator.language || '') ? 'ja' : 'en';
  document.documentElement.lang = v; if (v === 'en') document.documentElement.classList.add('tl');
})();
