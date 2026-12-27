// 日本語の文章をそのまま鍵にして、英語を引く。{0}{1}は値の入る場所
import { EN } from './en.js';
export const lang = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'ja';
export const translate = (to, s, a = []) => (to === 'en' ? EN[s] ?? s : s).replace(/\{(\d)\}/g, (_, i) => a[i]);
export const tr = (s, ...a) => translate(lang, s, a);
