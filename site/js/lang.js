// 表示する言語を、描画の前に決める。順番：英語専用ページ(en/) → URLの?lang= → 前回の選択 → 組み立て画面だけブラウザの設定 → 日本語
// トップページをブラウザの設定で切り替えると、検索エンジンに日本語のページが英語に見えてしまうため
(() => {
  const K = 'watch:lang', h = document.documentElement, ok = v => v === 'ja' || v === 'en', q = h.dataset.only || new URLSearchParams(location.search).get('lang');
  let v = null; try { if (ok(q)) localStorage.setItem(K, q); v = localStorage.getItem(K); } catch { /* 保存できない環境 */ }
  if (ok(q)) v = q; if (!ok(v)) v = /build\.html$/.test(location.pathname) && !/^ja\b/i.test(navigator.language || 'ja') ? 'en' : 'ja';
  h.lang = v; if (v === 'en' && !h.dataset.only) h.classList.add('tl');
})();
