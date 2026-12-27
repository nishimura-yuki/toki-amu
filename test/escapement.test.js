import test from 'node:test';
import assert from 'node:assert/strict';
import { P, LIFT, lever, escapement } from '../site/js/mech.js';
import { ESC, escapeOutline, hit, leverAt, palletBody, rot, stones } from '../site/js/teeth.js';
import { PLAY } from '../site/js/works.js';
import { D, fitted, TRAIN } from './helper.js';

const wheel = escapeOutline(), jewels = stones(leverAt(LIFT)), body = palletBody(), AX = -30 * D, EPS = .05 * D; // EPS: 触れているだけの状態を許す
const blocked = (esc, lev, back = EPS) => jewels.some(j => hit(rot(j, AX + lev, P.pallet), rot(wheel, esc + back, P.escape)));
const stopped = () => { const w = fitted([...TRAIN, 'pallet']); w.rest(); w.loosen(PLAY * .8); return w; };

test('動いているあいだ、爪も本体もガンギ車にめり込まない', () => {
  for (let k = 0; k <= 1000; k++) { const s = escapement(k / 500); assert.equal(blocked(s.escape, s.lever), false, `爪 ${k}`); assert.equal(hit(rot(body, AX + s.lever, P.pallet), rot(wheel, s.escape, P.escape)), false, `本体 ${k}`); }
});
test('止まっているときは、歯が爪に触れている', () => {
  for (const p of [.5, 1.5].map(x => x - .5)) { const w = stopped(); w.p = p; w.rest(); assert.equal(blocked(w.rot.escape, lever(w.free)), false); assert.equal(blocked(w.rot.escape, lever(w.free), -1 * D), true, '進もうとすると当たる'); }
});
for (const id of ['barrel', 'fourth', 'escape']) test(`${id}を回しても、アンクルが止める`, () => {
  const w = stopped(), k = w.ratio(id, 'escape'); let r; for (let i = 0; i < 300; i++) r = w.nudge(id, -.05 / k);
  const e = w.rot.escape; for (let i = 0; i < 300; i++) w.nudge(id, -.05 / k); assert.equal(r, 1); assert.ok(Math.abs(w.rot.escape - e) < 1e-9); assert.equal(w.p, 0);
});
test('アンクルを1回はじくと、半歯(12度)だけ進んでまた止まる', () => {
  const w = stopped(); w.loosen(0);
  for (let n = 0; n < 6; n++) {
    const e = w.rot.escape; for (let k = 0; k <= 100; k++) { w.tip(k / 100); if (k < 100) assert.equal(blocked(w.rot.escape, lever(w.free)), false, `${n}回目 ${k}`); }
    assert.ok(Math.abs(Math.abs(w.rot.escape - e) / D - 12) < .01); assert.equal(w.nudge('barrel', -.1 / w.ratio('barrel', 'escape')), 1);
  }
});
test('長く動かしても、歯の位置がずれない', () => {
  const w = fitted([...TRAIN, 'pallet', 'balance']); w.lock(); w.amp = 4; const gap = () => w.rot.escape - escapement(w.p, w.amp).escape, g = gap(); for (let i = 0; i < 100000; i++) w.beat(.083); assert.ok(Math.abs(gap() - g) < 1e-6);
});

// テンプの赤いピン(振り石)と、アンクルの先の溝
const pin = (b, r) => Array.from({ length: 24 }, (_, i) => { const a = 240 * D + b, c = i * 15 * D; return [P.balance[0] + ESC.pin * Math.cos(a) + r * Math.cos(c), P.balance[1] + ESC.pin * Math.sin(a) + r * Math.sin(c)]; });
const onPin = (b, r) => hit(rot(body, AX + lever(b), P.pallet), pin(b, r));
test('テンプのピンは、アンクルにめり込まない', () => { for (let a = -270; a <= 270; a += .5) assert.equal(onPin(a * D, ESC.pinR), false, `${a}度`); });
test('溝を通るあいだ、ピンと壁は触れて見える', () => { for (let a = -24; a <= 24; a += 2) assert.equal(onPin(a * D, ESC.pinR + .012), true, `${a}度`); });
