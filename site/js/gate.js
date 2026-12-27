import { tr } from './i18n.js';
// 公開前の簡易的な合言葉。中身を守るものではなく、通りがかりの人に見せないためのもの。
const HASH = '03eb66562a0ced059eadd41e9296cb2b9c7c1836f2823c2929a07af6cb0da699', KEY = 'watch:gate', local = ['127.0.0.1', 'localhost'].includes(location.hostname) && !new URLSearchParams(location.search).has('gate');
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
if (!local && read() !== HASH) await new Promise(ok => {
  const f = document.createElement('form'), h = document.createElement('h2'), i = document.createElement('input'), b = document.createElement('button'), p = document.createElement('p');
  f.className = 'gate'; h.innerHTML = '<img src="logo.svg" alt="Toki - Amu">'; i.type = 'text'; i.placeholder = tr('合言葉'); i.setAttribute('aria-label', tr('合言葉')); i.autocapitalize = 'none'; i.autocomplete = 'off'; i.spellcheck = false; b.className = 'btn'; b.textContent = tr('開く'); p.setAttribute('aria-live', 'polite'); f.append(h, i, b, p); document.body.append(f);
  f.addEventListener('submit', async e => {
    e.preventDefault(); const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(i.value.trim().toLowerCase())), x = [...new Uint8Array(d)].map(v => v.toString(16).padStart(2, '0')).join('');
    if (x !== HASH) { p.textContent = tr('合言葉が違います。'); return; } try { localStorage.setItem(KEY, HASH); } catch { /* 次回また入力 */ } f.remove(); ok();
  });
});
