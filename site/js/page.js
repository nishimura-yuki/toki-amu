// HTMLに書いてある文章を英語に置き換え、言語の切り替えボタンをつなぐ
(() => {
  const h = document.documentElement, en = h.lang === 'en';
  if (en) {
    document.querySelectorAll('[data-en]').forEach(e => { if (e.tagName === 'META') e.content = e.dataset.en; else e.textContent = e.dataset.en; });
    document.querySelectorAll('[data-en-label]').forEach(e => e.setAttribute('aria-label', e.dataset.enLabel));
  }
  h.classList.remove('tl');
  document.querySelectorAll('[data-lang]').forEach(b => {
    b.textContent = en ? '日本語' : 'English'; b.lang = en ? 'ja' : 'en';
    b.addEventListener('click', () => { const u = new URL(h.dataset.only ? '../' : '', location.href); u.searchParams.set('lang', en ? 'ja' : 'en'); location.replace(u); });
  });
})();
