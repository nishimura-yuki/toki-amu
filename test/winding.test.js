import test from 'node:test';
import assert from 'node:assert/strict';
import { CLICK_AT, CLICK_LOCK, clickAt, FULL, G, P } from '../site/js/mech.js';
import { CLICK, gearOutline, hit, rot } from '../site/js/teeth.js';
import { D, fitted, KEYLESS, MOTION, T } from './helper.js';

const STEP = T / G.ratchet[0], wheel = gearOutline(...G.ratchet);
const touch = (a, r) => hit(rot(CLICK, a, CLICK_AT), rot(wheel, r, P.barrel));
const watch = (...more) => fitted([...KEYLESS, 'barrel', ...more]);

test('コハゼは、形だけで逆回転を止める', () => { // 決めた角度を使わず、ばねで押された爪と歯の当たりだけで動かす
  for (const f of [.2, .5, .9]) {
    let r = -f * STEP, a = clickAt(r), n = 0; const from = r;
    for (; n < 2000; n++) {
      const next = r + .01 * D; let b = a;
      if (touch(b, next)) { let k = 0; while (k < 30 && touch(b, next)) { b += .02 * D; k++; } if (k === 30) break; } else while (!touch(b - .02 * D, next) && b > a - 20 * D) b -= .02 * D;
      a = b; r = next;
    }
    assert.ok(n < 2000 && r - from < STEP, '1歯以内で止まる'); assert.ok(Math.abs(((-r / STEP % 1) + 1) % 1 - CLICK_LOCK) < .01, '止まる位置が、アプリの値と合う');
  }
});
test('巻くとき、コハゼは歯をなぞり、めり込まない', () => { for (let k = 0; k < 144; k++) { const r = -k / 48 * STEP; assert.equal(touch(clickAt(r) + .4 * D, r), false, `${k}`); } });
test('4回転(32時間)で巻き止まる', () => { const w = watch('click'); while (w.wind(.1)); assert.ok(Math.abs(w.wound - FULL) < 1e-9); assert.equal(w.wind(.1), 0); assert.equal(Math.round(w.wound / T * 8), 32); });
test('コハゼがあれば1歯以内で止まり、なければ全部戻る', () => {
  const a = watch('click'); a.wind(5.03); let back = 0; for (let i = 0; i < 500; i++) back += a.unwind(.05); assert.ok(back <= STEP && a.wound > 4.8);
  const b = watch(); b.wind(5.03); const r = b.rot.ratchet; while (b.unwind(.05)); assert.equal(b.wound, 0); assert.ok(b.rot.ratchet > r);
});
test('巻くと、香箱ではなく中の軸だけが回る', () => { const w = watch('click'), b = w.rot.barrel; w.wind(2); assert.equal(w.rot.barrel, b); });
test('香箱が回った分だけゼンマイがほどけ、0より下がらない', () => { const w = watch('click'); w.wind(1); w.spend(() => w.turn('barrel', -.4)); assert.ok(Math.abs(w.wound - .6) < 1e-9); w.spend(() => w.turn('barrel', -9)); assert.equal(w.wound, 0); });
test('巻真を逆に回すと、斜めの歯が滑ってキチ車は回らない', () => {
  const w = watch('click'); w.apply(false); const p = w.parts.windPinion.rotation.x; let c = 0; for (let i = 0; i < 100; i++) { const [f, n] = w.twist(-.05); assert.equal(f, 0); c += n; }
  w.apply(false); assert.equal(w.parts.windPinion.rotation.x, p); assert.equal(c, 7); assert.ok(w.shift('clutch') >= 0 && w.shift('clutch') <= .25);
});
test('引いた位置では針が動き、小鉄車の歯はめり込まない', () => {
  const w = fitted([...KEYLESS, ...MOTION]), A = gearOutline(...G.minuteW), B = gearOutline(...G.setting), c = w.rot.cannon; w.pull = 1;
  for (let i = 0; i < 50; i++) { w.turn('setting', -.05); w.apply(false); assert.equal(hit(rot(A, w.rot.minuteWheel, P.minuteWheel), rot(B, w.rot.setting, P.setting)), false); }
  assert.notEqual(w.rot.cannon, c); assert.ok(Number.isFinite(w.stemA));
});
