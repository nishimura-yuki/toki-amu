// 動きの計算。すべて「何拍進んだか」p だけから決まる。
import { gearOutline, leverAt, escapeTables, clickTable } from './teeth.js';
const T = Math.PI * 2, D = Math.PI / 180;

// ムーブメントを裏ぶた側から見た座標（+zが手前）
export const P = {
  center: [0, 0], barrel: [-4.05, 7.015], third: [-3.222, -4.611], fourth: [0, -8],
  escape: [4.135, -6.495], pallet: [5.405, -4.295], balance: [7.005, -1.524],
  crownWheel: [-7.01, 0], minuteWheel: [-2.05, 1.6], setting: [-7.3, -.5015]
};
// 歯数とモジュール（中心距離 = モジュール × 歯数の和 ÷ 2）
export const G = { // [歯数, モジュール, 転位]
  barrel: [80, .18, -.42], centerP: [10, .18, .42], center: [80, .125, -.42], thirdP: [10, .125, .42],
  third: [75, .11, -.42], fourthP: [10, .11, .42], fourth: [80, .1, -.53], escapeP: [8, .1, .53],
  ratchet: [48, .2, 0], crownWheel: [28, .2, 0], cannon: [10, .13, .42], minuteW: [30, .13, -.42], minuteP: [8, .13, .53], hour: [32, .13, -.53],
  windPinion: [22, .2, 0, 1.15], setting: [57, .13, .42]
};
const dir = (a, b) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]);

// 巻真まわり。リューズを引くと、巻真は外へPULL.stem、ツヅミ車は内へPULL.clutch動く
export const PULL = { stem: -.5, clutch: .65, osh: [-12.9, 3.4], yoke: [-9.15, 3.5], hack: [-1, 3.7] };

// 歯車Aの角度から、かみ合う歯車Bの角度を求める（歯と谷がそろう位相）
export function mesh(a, na, nb, phi) {
  return phi + Math.PI - (T / nb) * (.5 - (phi - a) * na / T);
}

export const AMP = 270 * D, LIFT = 30 * D;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// アンクルの向きは、テンプの振り石がフォークを押す位置で決まる
export const lever = b => -leverAt(clamp(b, -LIFT, LIFT));
// ガンギ車の角度は、爪石との接触から求めた表を引く。n拍目のu(0..1)まで振れたとき
const ET = escapeTables(LIFT);
export function escapeAt(n, u) { const t = n % 2 ? ET.B : ET.A, x = clamp(u, 0, 1) * (t.length - 1), i = Math.min(t.length - 2, Math.floor(x)); return t[i] + (t[i + 1] - t[i]) * (x - i) - 24 * D * Math.floor(n / 2); }
export function escapement(p, amp = AMP) {
  const n = Math.floor(p + .5), b = amp * Math.sin(Math.PI * p), s = n % 2 ? -1 : 1;
  return { balance: b, lever: lever(b), escape: escapeAt(n, (s * b / LIFT + 1) / 2) };
}

// コハゼは角穴車の歯を1つずつ乗り越える
export const CLICK_AT = [-10.05, 8.62];
const CT = clickTable([CLICK_AT[0] - P.barrel[0], CLICK_AT[1] - P.barrel[1]], gearOutline(...G.ratchet), 18 * D, G.ratchet[0]);
// 逆回転させると、歯と爪がここで突き当たる（歯1つ分に対する割合。接触の計算で求めた値）
export const CLICK_SPRING = [-3.1, -1.3]; // コハゼばねの軸（コハゼの軸から見た位置）
export const CLICK_LOCK = .143, FULL = T * 4; // FULL: いっぱいまで巻いたときの香箱真の回転
export function clickAt(rot) { const s = T / G.ratchet[0], x = (((-rot % s) + s) % s) / s * CT.length, i = Math.floor(x) % CT.length, k = x - Math.floor(x); return CT[i] + (CT[(i + 1) % CT.length] - CT[i]) * k; }

// ハートカム：くぼみからの角度に比例して半径が増える形
export const HEART = { r0: 1.8, k: 4.8 };
export const heartR = a => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return HEART.r0 + HEART.k * x / Math.PI; };
// 傾きaのハートに、上から平らな板を当てたときの板の高さと接点
export function heartTop(a) { let h = -9, x = 0; for (let i = 0; i < 720; i++) { const t = (i / 720 - .5) * T, r = heartR(t), y = r * Math.cos(t - a); if (y > h) { h = y; x = r * Math.sin(t - a); } } return { h, x }; }
const TOP = Array.from({ length: 181 }, (_, i) => heartTop(i * D).h);
export const topAt = a => { const x = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / D, i = Math.min(179, Math.floor(x)); return TOP[i] + (TOP[i + 1] - TOP[i]) * (x - i); };
// 板の高さhまで押し下げたとき、ハートに許される最大の傾き
export function heartAngle(h) { let i = 180; while (i > 0 && TOP[i] > h) i--; if (i === 180) return Math.PI; const d = TOP[i + 1] - TOP[i]; return h <= TOP[0] ? 0 : (i + Math.max(0, Math.min(1, (h - TOP[i]) / d))) * D; }
