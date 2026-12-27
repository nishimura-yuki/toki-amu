// 画面のないNodeで部品の一覧などを読み込むための、最小の代役
import { Works } from '../site/js/works.js';
export const T = Math.PI * 2, D = Math.PI / 180;
export const fakeDom = (lang = 'ja') => {
  const ctx = new Proxy({}, { get: (_, k) => k === 'createLinearGradient' || k === 'createConicGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  globalThis.document = { documentElement: { lang }, createElement: () => ({ getContext: () => ctx }) };
  globalThis.Path2D = class { constructor(d) { if (!d) throw new Error("ロゴの線が空"); } };
};
// 指定した部品だけを取り付けた時計
export const fitted = ids => { const o = Object.fromEntries(ids.map(i => [i, { rotation: {}, userData: {} }])), w = new Works(o); w.fitAll(ids); return Object.assign(w, { parts: o }); };
export const TRAIN = ['barrel', 'center', 'third', 'fourth', 'escape'], KEYLESS = ['windPinion', 'clutch', 'stem', 'crownWheel', 'ratchet'], MOTION = ['cannon', 'minuteWheel', 'setting', 'hourWheel'];
