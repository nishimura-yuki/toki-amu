import test from 'node:test';
import assert from 'node:assert/strict';
import { G, P } from '../site/js/mech.js';
import { gearOutline, hit, rot } from '../site/js/teeth.js';
import { POS } from '../site/js/works.js';
import { fitted, T, TRAIN, MOTION } from './helper.js';

// [組, 部品, 歯の諸元, 相手, 諸元]
const PAIRS = [['barrel', 'barrel', 'center', 'centerP'], ['center', 'center', 'third', 'thirdP'], ['third', 'third', 'fourth', 'fourthP'], ['fourth', 'fourth', 'escape', 'escapeP'],
  ['cannon', 'cannon', 'minuteWheel', 'minuteW'], ['minuteWheel', 'minuteP', 'hourWheel', 'hour'], ['minuteWheel', 'minuteW', 'setting', 'setting'], ['ratchet', 'ratchet', 'crownWheel', 'crownWheel']];
for (const [a, ga, b, gb] of PAIRS) test(`${a}と${b}の歯が、回してもめり込まない`, () => {
  const w = fitted([a, b]), A = gearOutline(...G[ga]), B = gearOutline(...G[gb]), step = T / G[ga][0] / 24;
  for (let i = 0; i < 48; i++) { assert.equal(hit(rot(A, w.rot[a], POS[a]), rot(B, w.rot[b], POS[b])), false, `${i}コマ目`); w.turn(a, step); }
});
for (const [a, ga, b, gb] of PAIRS) test(`${a}と${b}の歯は、離れすぎていない`, () => { // 相手だけを半歯ぶん回せば、必ず当たる
  const w = fitted([a, b]), A = rot(gearOutline(...G[ga]), w.rot[a], POS[a]), s = T / G[gb][0];
  assert.ok(hit(A, rot(gearOutline(...G[gb]), w.rot[b] + s * .12, POS[b])) && hit(A, rot(gearOutline(...G[gb]), w.rot[b] - s * .12, POS[b])));
});
test('輪列は、時計として正しい速さで回る', () => {
  const w = fitted(TRAIN);
  assert.ok(Math.abs(Math.abs(w.ratio('barrel', 'center')) - 8) < 1e-9, '一番車は8時間で1回転');
  assert.ok(Math.abs(Math.abs(w.ratio('center', 'fourth')) - 60) < 1e-9, '四番車は1分で1回転');
  assert.ok(Math.abs(Math.abs(w.ratio('fourth', 'escape')) * 15 * 2 - 300) < 1e-9, '1分に300回=1秒に5回');
});
test('分針が1回まわると、時針は同じ向きに12分の1回まわる', () => {
  const w = fitted(MOTION), h = w.rot.hourWheel; w.turn('cannon', T); assert.ok(Math.abs((w.rot.hourWheel - h) / T - 1 / 12) < 1e-9);
});
test('針は、文字盤側から見て時計回りに進む', () => { // 解説映像だけ逆に回っていた不具合の再発防止
  // 文字盤は裏(z<0)にあるので、角度が増える向きが時計回りになる
  const go = f => { const w = fitted([...TRAIN, ...MOTION, 'pallet', 'balance']); w.lock(); w.amp = 4; const a = { ...w.rot }; f(w); return id => Math.sign(w.rot[id] - a[id]); };
  for (const f of [w => w.run(.5), w => { for (let i = 0; i < 100; i++) w.beat(.1); }]) { const s = go(f); assert.deepEqual(['fourth', 'cannon', 'hourWheel'].map(s), [1, 1, 1]); assert.equal(s('barrel'), -1); }
});
test('歯車ではない部品を回しても、角度が壊れない', () => { // 巻真が画面から消えた不具合の再発防止
  const w = fitted([...TRAIN, ...MOTION, 'ratchet', 'crownWheel', 'stem']), n = Object.keys(w.rot).length;
  for (const id of ['stem', 'crown', 'dial']) w.turn(id, .1);
  w.apply(false); assert.equal(Object.keys(w.rot).length, n); assert.ok(Object.values(w.rot).every(Number.isFinite)); assert.ok(Number.isFinite(w.parts.stem.rotation.x));
});
test('部品の軸の位置は、どれも決まっている', () => { for (const k in P) assert.ok(P[k].every(Number.isFinite), k); });
