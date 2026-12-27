// 歯車のつながり。1つ回すと、かみ合った歯車がすべて歯数どおりに回る。
import { P, G, mesh, escapement, escapeAt, AMP, LIFT, lever, clickAt, PULL, FULL, CLICK_LOCK, CLICK_SPRING } from './mech.js';
const T = Math.PI * 2, n = k => G[k][0];
export const POS = { ...P, cannon: P.center, hourWheel: P.center, ratchet: P.barrel };
const LINKS = [
  ['barrel', n('barrel'), 'center', n('centerP')], ['center', n('center'), 'third', n('thirdP')], ['third', n('third'), 'fourth', n('fourthP')], ['fourth', n('fourth'), 'escape', n('escapeP')],
  ['cannon', n('cannon'), 'minuteWheel', n('minuteW')], ['minuteWheel', n('minuteP'), 'hourWheel', n('hour')], ['minuteWheel', n('minuteW'), 'setting', n('setting')], ['ratchet', n('ratchet'), 'crownWheel', n('crownWheel')]
];
export const PLAY = 7 * Math.PI / 180;
const TOOTH = T / 10;
export const TRAIN = ['barrel', 'center', 'third', 'fourth', 'escape'];
const dir = (a, b) => Math.atan2(POS[b][1] - POS[a][1], POS[b][0] - POS[a][0]);

export class Works {
  constructor(objs, has = id => !!objs[id]) { this.o = objs; this.has = has; this.rot = {}; for (const l of LINKS) this.rot[l[0]] = this.rot[l[2]] = 0; this.p = 0; this.amp = 0; this.hourOff = 0; this.free = 0; this.slack = 0; this.pull = 0; this.stemA = 0; this.slip = 0; this.wound = 0; }
  // リューズを引いた量に応じた、軸方向のずれ
  shift(id) { return this.pull * (id === 'clutch' ? PULL.clutch : id === 'stem' || id === 'crown' ? PULL.stem : 0) + (id === 'clutch' ? this.ride() : 0); }
  ride() { return -this.slip / TOOTH * .25; } // 斜めの歯に乗り上げて、ツヅミ車が内側へ逃げる量
  // 巻く。戻り値は実際に巻けた量（いっぱいなら0）
  wind(k) { k = Math.min(k, FULL - this.wound); if (k <= 0) return 0; this.wound += k; this.turn('ratchet', -k); return k; }
  // ゼンマイの力や手で、角穴車が戻る。コハゼがあれば、歯が爪に突き当たる所まで
  unwind(k) { if (this.has('click')) { const s = T / n('ratchet'), r = this.rot.ratchet; k = Math.min(k, Math.ceil((r + CLICK_LOCK * s) / s - 1e-5) * s - CLICK_LOCK * s - r); } k = Math.max(0, Math.min(k, this.wound)); this.wound -= k; this.turn('ratchet', k); return k; }
  // 香箱が回った分だけ、ゼンマイがほどける
  spend(f) { const b = this.rot.barrel; f(); this.wound = Math.max(0, this.wound - Math.abs(this.rot.barrel - b)); }
  // 巻真を回す。逆向きは斜めの歯が滑る。戻り値は [キチ車へ伝わった角度, 滑った歯の数]
  twist(d) { if (d > 0) { const e = Math.min(d, -this.slip); this.slip += e; return [d - e, 0]; } let c = 0; this.slip += d; while (this.slip <= -TOOTH) { this.slip += TOOTH; this.stemA -= TOOTH; c++; } return [0, c]; }
  near(id) { return LINKS.flatMap(([a, na, b, nb]) => a === id && this.has(b) ? [[b, na, nb]] : b === id && this.has(a) ? [[a, nb, na]] : []); }
  // idと、つながる歯車を回す。戻り値は一緒に回った歯車
  turn(id, d, skip = null) {
    const seen = new Set(skip ? [skip] : []), out = [], go = (i, x) => {
      if (seen.has(i) || !(i in this.rot)) return; seen.add(i); out.push(i); this.rot[i] += x;
      for (const [b, na, nb] of this.near(i)) go(b, -x * na / nb);
      if (i === 'center' && this.has('cannon')) go('cannon', x); // 筒カナは二番車の軸に摩擦で乗る
    }; go(id, d); return out;
  }
  // 時計が進む向きに、四番車(秒針)をk回転ぶん動かす。＋が、文字盤側から見て時計回り
  run(k) { return this.turn('fourth', k * T); }
  ratio(from, to) { // fromが1回まわる間のtoの回転数（つながっていなければ0）
    const seen = new Set(), q = [[from, 1]]; while (q.length) { const [i, r] = q.pop(); if (i === to) return r; if (seen.has(i)) continue; seen.add(i); for (const [b, na, nb] of this.near(i)) q.push([b, -r * na / nb]); } return 0;
  }
  // 新しく置いた歯車の歯を、隣の歯の谷に合わせる
  fit(id) {
    let first = true;
    for (const [b, na, nb] of this.near(id)) {
      if (first) { const w = mesh(this.rot[b], nb, na, dir(b, id)), s = T / na; this.rot[id] += w - this.rot[id] - s * Math.round((w - this.rot[id]) / s); first = false; }
      else { const w = mesh(this.rot[id], na, nb, dir(id, b)), s = T / nb, d = w - this.rot[b] - s * Math.round((w - this.rot[b]) / s); this.turn(b, d, id); }
    }
  }
  fitAll(ids) { for (const i of ids) if (i in this.rot) this.fit(i); }
  // 止まっているあいだの脱進機。pは何拍目か(整数)、freeはテンプの角度。uは1拍の進み具合(0で止め、1で放し終わり)
  side() { return Math.round(this.p) % 2 ? -1 : 1; }
  u() { return Math.max(0, Math.min(1, (this.side() * this.free / LIFT + 1) / 2)); }
  lock() { // ガンギ車の歯を、アンクルの爪に合う位置へ
    this.p = Math.round(this.p); this.slack = 0; if (!this.has('escape')) return; const w = escapeAt(this.p, this.u()), s = T / 15; this.turn('escape', w - this.rot.escape - s * Math.round((w - this.rot.escape) / s));
  }
  step(n, free) { const a = escapeAt(this.p, this.u()), k = n - this.p; this.p = n; this.free = free; this.turn('escape', escapeAt(n, this.u()) - a); return k; }
  swing(b) { // テンプを角度bへ。振り切る側へ30度を越えると、次の拍に移る
    if (!this.has('pallet')) { this.free = b; return 0; }
    this.p = Math.round(this.p); return this.step(this.p + (this.side() * b >= LIFT ? 1 : 0), b);
  }
  // 力がかかっていないときの落ち着く位置。テンプがなければ、アンクルは片側に倒れて歯を止めている
  rest() { this.p = Math.round(this.p); if (this.has('pallet') && !this.has('balance')) this.free = -this.side() * LIFT; this.lock(); }
  // 歯と爪のあいだの遊び。後ろへ少し戻れるが、前へは爪に当たって止まる
  loosen(v) { this.turn('escape', v - this.slack); this.slack = v; }
  nudge(id, d) { // 歯車を回す。戻り値は 1:爪に当たった -1:戻りきった 0:遊びの中
    const x = this.slack + d * this.ratio(id, 'escape'), max = this.has('balance') ? 0 : PLAY, v = Math.max(0, Math.min(max, x)); this.loosen(v); return x < 0 ? 1 : x > max ? -1 : 0;
  }
  // アンクルを指で動かす。kは反対側へ倒した割合(0..1)。1で爪が入れ替わり、歯が1つ進む
  tip(k) { return this.swing(this.side() * LIFT * (2 * k - 1)); }
  tipSign() { const s = this.side(); return Math.sign(lever(s * LIFT) - lever(-s * LIFT)); }
  beat(d) { const a = escapement(this.p, this.amp).escape, n0 = Math.floor(this.p + .5); this.p += d; this.turn('escape', escapement(this.p, this.amp).escape - a); return Math.floor(this.p + .5) - n0; }
  setTime(d = new Date()) { const m = T * (d.getMinutes() + d.getSeconds() / 60) / 60, x = m - this.rot.cannon; this.turn('cannon', x); this.hourOff = T * (d.getHours() % 12 + d.getMinutes() / 60) / 12 - this.rot.hourWheel; }
  apply(running = true) {
    const o = this.o, r = this.rot, set = (i, a) => { if (o[i]) o[i].rotation.z = a; }; for (const i in r) set(i, r[i]);
    const e = running ? escapement(this.p, this.amp) : { balance: this.free, lever: lever(this.free) };
    set('balance', e.balance); o.balance?.userData.spring?.(e.balance); set('pallet', e.lever);
    if (o.click?.getObjectByName) { // 爪と、それを押すばね
      const a = clickAt(r.ratchet), c = Math.cos(a), s = Math.sin(a), [x, y] = CLICK_SPRING, dx = -1.5 * c + .12 * s - x, dy = -1.5 * s - .12 * c - y; o.click.getObjectByName('pawl').rotation.z = a; o.click.getObjectByName('hair').rotation.z = Math.atan2(dy, dx) - Math.asin(.05 / Math.hypot(dx, dy));
    }
    const s = (r.crownWheel * n('crownWheel') + Math.PI) / n('windPinion'); // キチ車の歯を、丸穴車の歯の谷へ
    if (o.windPinion) o.windPinion.rotation.x = s;
    // 押した位置ではキチ車と、引いた位置では小鉄車と、歯がそろう角度になる
    const [base, pitch] = this.pull >= .5 && !this.has('setting') ? [this.stemA, T] : this.pull < .5 ? [s, T / 10] : [150 * Math.PI / 180 - T / 24 - (r.setting || 0), T / 12]; this.stemA = base + pitch * Math.round((this.stemA - base) / pitch);
    for (const i of ['clutch', 'stem', 'crown']) if (o[i]) o[i].rotation.x = this.stemA + this.slip;
    if (o.keyless) o.keyless.userData.set(this.pull, this.shift('clutch') / PULL.clutch);
    o.barrel?.userData.wind?.(this.wound / FULL, r.ratchet - r.barrel);
    const still = o.crownWheel?.getObjectByName?.('still'); if (still) still.rotation.z = -r.crownWheel;
    set('minuteHand', r.cannon); set('hourHand', r.hourWheel + this.hourOff); set('secondHand', r.fourth); return e;
  }
}
