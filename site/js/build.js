import './gate.js';
import { tr } from './i18n.js';
import * as THREE from '../vendor/three/three.module.js';
import { init, View, thumbnail, sound, reduced, buzz } from './engine.js';
import { make, PARTS, byId, RUNS, SPOT, LEVERS, setGlass, ghostOf } from './parts.js';
import { P, AMP, LIFT, lever, FULL } from './mech.js';
import { Works, TRAIN, PLAY } from './works.js';
import { $, T, soundButtons, ease, wrap, pickWheel, wheelAngle } from './common.js';

const LEVELS = {
  assist: { title: tr('補助輪あり'), left: ['click', 'pallet', 'palletBridge', 'balanceCock'], snap: 5, ghost: true, names: true, lead: true },
  guide: { title: tr('道案内あり'), snap: 4, ghost: true, names: true, all: true },
  ask: { title: tr('困ったときだけ'), snap: 3, names: true, ask: true, all: true },
  none: { title: tr('ノーヒント'), snap: 2.2, all: true }
};
const key = new URLSearchParams(location.search).get('level'), lv = Object.hasOwn(LEVELS, key) ? key : 'assist', L = LEVELS[lv], STORE = 'watch:' + lv;
const start = L.all ? [] : RUNS.filter(i => i !== 'balance' && !L.left.includes(i)), list = L.all ? PARTS : L.left.map(i => byId[i]), total = list.length;
const SHELLS = ['plate', 'barrelBridge', 'trainBridge', 'palletBridge', 'balanceCock', 'dial', 'case', 'caseback'], SETTING = ['cannon', 'minuteWheel', 'hourWheel', 'setting'], WIND = ['ratchet', 'crownWheel'];
let placed = [], held = null, sel = null, hintFor = null, back = false, glass = true, power = false, winding = 0, explode = 0, explodeTo = 0, rate = 1;
let grip = null, spin = 0, spun = null, vel = 0, clickT = 0, ghost = null, ghostId = null, flash = 0, dropped = false, age = 0, near = 0;
const o = {}, drop = {}, mid = {}, cells = {}, ghosts = {}, spread = {};
let pulled = false, look = 0, room = .09, aspect = 1;
const has = id => { const i = id === 'balance' ? 'balanceCock' : id; return start.includes(i) || placed.includes(i); }, w = new Works(o, has);
const canSet = () => ['cannon', 'minuteWheel', 'setting'].every(has); // 巻真から針まで、歯車がつながっているか
const missing = q => Object.keys(q.needs || {}).filter(i => !has(i)), next = () => list.find(q => !has(q.id) && !missing(q).length);
const runnable = () => RUNS.every(has), finished = () => placed.length === total;
const spot = id => { const s = SPOT[id] || P[id] || [0, 0]; return new THREE.Vector3(s[0], s[1], s[2] || 0); };
const say = (t, s = '', bad = false) => { $('name').textContent = t; $('say').textContent = s; $('info').classList.toggle('no', bad); };
const label = q => L.names ? q.name : tr('この部品');

function idle() {
  const n = next();
  if (finished()) return power ? say(tr('完成です'), L.all ? tr('あなたが組んだ時計が、いまの時刻を指しています。') : tr('最後の4つを組んだのは、あなたです。')) : say(tr('組み上がりました'), tr('「巻く」を押すと、動き出します。'));
  if (runnable() && !power) return say(tr('テンプまで組めました'), tr('「巻く」を押すと、動き出します。'));
  if (L.lead) return say(tr('次は{0}', n.name), tr('下の部品を、光っている場所へ運んでください。'));
  say(placed.length ? tr('次の部品を選ぶ') : tr('部品を1つ選ぶ'), L.names ? tr('下から選んで、時計の上へ運びます。置いた歯車は指で回せます。') : tr('形を見て、入る場所を探してください。置いた歯車は指で回せます。'));
}
const level = () => { view.to.roll = Math.round(view.to.roll / T) * T; };
function sideways(on) { level(); view.to.yaw = Math.round((view.to.yaw - (back ? Math.PI : 0)) / T) * T + (back ? Math.PI : 0); view.to.tilt = on ? -1.4 : -.45; }
const isSide = () => Math.abs(view.to.tilt) > 1.2;
function turn(b) { level(); back = b; view.to.yaw = Math.round((view.to.yaw - (b ? Math.PI : 0)) / T) * T + (b ? Math.PI : 0); view.to.tilt = -.45; }
const face = q => { if (q.axis) { if (isSide()) sideways(false); return; } const b = !!q.back; if (b !== back || isSide()) turn(b); };
function setClear(on) { glass = on; $('clear').setAttribute('aria-pressed', on); for (const i of [...SHELLS, 'barrel']) setGlass(o[i], on); }

const view = init() && new View($('c-build'), {
  cam: { size: 38, tilt: -.45 }, ease: 4.5, zoom: true,
  onDown: q => {
    if (reg) { grip = { id: 'index', a: cockAngle(q) }; return true; }
    if (held || isSide()) return false; // 横から見ているあいだは、どこを触っても視点が回る
    if (!sel && onFork(q)) { grip = { id: 'pallet', a: wheelAngle(view, q, 'pallet'), t: performance.now(), moved: 0, k: 0, no: 0 }; return true; }
    if (!sel && onStem(q)) { grip = { id: 'stem', y: q.y, t: performance.now(), moved: 0, no: 0 }; return true; }
    const id = pickWheel(view, q, Object.keys(w.rot).concat('balance').filter(i => has(i) && !drop[i === 'balance' ? 'balanceCock' : i]), glass ? [] : [o.plate, ...placed.concat(start).filter(i => SHELLS.includes(i)).map(i => o[i])]);
    if (!id) return false;
    grip = { id, a: wheelAngle(view, q, id), t: performance.now(), moved: 0 }; spin = 0; spun = id; vel = 0; return true;
  },
  onMove: q => {
    if (grip.id === 'index') { const a = cockAngle(q); setIndex(index + wrap(a - grip.a) / LIMIT * .22); grip.a = a; return; }
    if (grip.id === 'stem') return twist(q);
    const g = grip, a = wheelAngle(view, q, g.id), n = performance.now(), dt = Math.max(.008, (n - g.t) / 1000); let d = wrap(a - g.a); g.a = a; g.t = n; g.moved += Math.abs(d);
    if (g.id === 'pallet') {
      if (kick) return; const s = d * w.tipSign(); g.k = Math.max(0, g.k + s / SWING * .7); g.no = Math.max(0, g.no - s);
      if (g.k > .4) { flick(g.k); g.k = g.no = 0; g.told = true; } else { w.loosen(0); w.tip(g.k); if (g.no > .35 && !g.told) { g.told = true; say(tr('反対側へはじいてください'), tr('アンクルは、いまこちら側に倒れきっています。')); } }
      return;
    }
    if (g.id === 'balance' && pulled) return;
    if (g.id === 'balance') { if (!power) { if (w.swing(Math.max(-4.6, Math.min(4.6, w.free + d)))) sound.tick(w.p % 2); } else if (g.moved > .12 && !g.told) { g.told = true; say(tr('テンプを押さえています'), tr('指を離すと、また動き出します。')); } return; }
    if (geared(g.id)) { // アンクルが止めるので、歯車を回す力だけでは進まない
      spin = 0; if (pulled) return; if (power) { if (g.moved > .3 && !g.told) { g.told = true; say(tr('力を足しても速くなりません'), tr('進む速さを決めているのは、テンプの往復です。')); } return; }
      if (kick || !d) return; const r = w.nudge(g.id, d); if (r && r !== g.hit) { g.hit = r; sound.tick(0, .5); buzz(20); drop['pallet!'] = .7; }
      if (r && !g.told) { g.told = true; say(tr('アンクルが止めています'), has('balance') ? tr('赤い爪が、歯を受け止めています。テンプを指で回すと、1歯ずつ進みます。') : tr('赤い爪が、歯を受け止めています。アンクルの先を、指ではじいてみてください。')); }
      return;
    }
    if (WIND.includes(g.id) && has('ratchet')) {
      const s = g.id === 'ratchet' ? -d : d * 28 / 48; spin = 0; if (s > 0) { g.no = 0; return windBy(s); }
      g.no = w.unwind(-s) ? 0 : (g.no || 0) - s; if (g.no > .2 && !g.told) { g.told = true; sound.tick(0, .5); buzz(20); if (has('click')) drop['click!'] = .7; has('click') ? say(tr('コハゼが止めています'), tr('歯が爪に突き当たっています。押すほど深く食い込む形なので、こちらには回りません。')) : say(tr('ゼンマイはほどけきっています'), tr('反対向きに回すと巻けます。')); }
      return;
    }
    w.turn(g.id, d); spin = spin * .7 + d / dt * .3;
    if (g.moved > .25 && !g.told) { g.told = true; tell(g.id); }
  },
  onUp: (q, tap) => { const g = grip; grip = null; if (g.id === 'index') return; if (g.id === 'stem') { if (tap) power ? pullCrown(!pulled) : about(has('crown') ? 'crown' : 'stem'); return; } if (g.id === 'pallet') { if (tap) flick(0); else if (!kick) w.tip(0); return; } if (tap && sel) return tapAt(q); if (tap && g.moved < .12) return onLever(q) || about(g.id); if (performance.now() - g.t > 90 || WIND.includes(g.id)) spin = 0; spin = Math.max(-14, Math.min(14, spin)); },
  onTap: q => tapAt(q),
  update: dt => {
    age += dt; $('side').setAttribute('aria-pressed', isSide()); flyBack(dt); swingFork(dt); if ((look -= dt) < 0) measure(); view.to.sy = reg ? .13 : room / 2; explode += (explodeTo - explode) * Math.min(1, dt * 4);
    if (reg) { view.to.size = 15; view.to.x = P.balance[0] + 2.6; view.to.y = P.balance[1] - .6; trace(dt); }
    else if (!held) { // 小さな部品の置き場所には、カメラが寄る
      const small = ghostId && !flash && ghost.userData.size < 6.5, c = small ? spot(ghostId) : null;
      view.to.size = (small ? 21 : fitted(has('case') ? 47 : 37, has('case') ? 45 : 32)) + explode * 30; view.to.x = c ? c.x * .8 : has('stem') && !has('case') ? -1.5 : 0; view.to.y = c ? c.y * .8 : 0;
    }
    if (runnable() && (winding || windMin > 0)) { windMin -= dt; if (!pulled) windBy(dt * 3.2); else if (canSet()) w.turn('cannon', dt * 1.3); }
    mainspring(dt);
    w.pull += ((pulled ? 1 : 0) - w.pull) * Math.min(1, dt * 14); if (Math.abs(w.pull - (pulled ? 1 : 0)) < .002) w.pull = pulled ? 1 : 0;
    if (power && grip?.id !== 'balance' && w.pull < .8 && w.wound > 0) { w.amp = Math.min(AMP, w.amp + dt * 1.6); w.spend(() => { if (w.beat(dt * 5 * rate)) sound.tick(Math.round(w.p) % 2); }); }
    if (grip?.id === 'balance' && power) w.amp = .8;
    o.balance.position.z = -explode * 1.7;
    if (!power && has('balance') && !drop.balanceCock && grip?.id !== 'balance' && !(grip && geared(grip.id))) { vel = (vel - w.free * 60 * dt) * Math.exp(-dt * .7); if (w.swing(w.free + vel * dt)) sound.tick(w.p % 2, .2); if (Math.abs(w.free) + Math.abs(vel) < .01) w.free = vel = 0; }
    if (!grip && spin) { if (!has(spun)) spin = 0; else if (geared(spun)) spin = 0; else { w.turn(spun, spin * dt); spin *= Math.exp(-dt * 2); if (Math.abs(spin) < .02) spin = 0; } }
    w.apply(power); if (lit) { lit.v = Math.max(0, lit.v - dt * .5); o.keyless.userData.light(lit.id, lit.v); if (!lit.v) lit = null; }
    const linked = grip && grip.id !== 'balance' && grip.id !== 'index' ? w.turn(grip.id, 0) : [];
    for (const i in o) { const f = o[i].userData.glow; if (f) { const v = (grip?.id === i ? .3 : linked.includes(i) ? .14 : 0) + (drop[i + '!'] || 0); o[i].userData.lit = (o[i].userData.lit || 0) + (v - (o[i].userData.lit || 0)) * Math.min(1, dt * 10); f(o[i].userData.lit); } if (drop[i + '!']) { drop[i + '!'] -= dt * .5; if (drop[i + '!'] <= 0) delete drop[i + '!']; } }
    for (const q of PARTS) {
      if (!has(q.id)) continue; const g = o[q.id], s = spot(q.id), d = drop[q.id]; s.x += w.shift(q.id);
      if (d) { d.t += dt / (reduced ? .01 : .42); const k = Math.min(1, d.t), a = ease(Math.min(1, k * 1.7)), z = k < .4 ? 0 : ((k - .4) / .6) ** 2; g.position.set(d.from.x + (s.x - d.from.x) * (q.axis ? z : a), d.from.y + (s.y - d.from.y) * a, d.from.z + (s.z - d.from.z) * (q.axis ? a : z)); if (k >= 1) { delete drop[q.id]; landed(q); } continue; }
      const e = explode * spread[q.id]; g.position.set(s.x - (q.axis ? e : 0), s.y, s.z + (q.axis ? 0 : e * (q.back ? -1 : 1)));
    }
    const tg = held?.id ?? sel?.id ?? hintFor ?? (L.lead ? next()?.id : null), show = tg && (L.ghost || hintFor === tg) && !missing(byId[tg]).length && explode < .05 ? tg : null;
    if (flash > 0) { flash = Math.max(0, flash - dt * 2.4); ghost.userData.u.f.value = flash * 1.3; ghost.userData.u.k.value = 0; if (!flash) { ghost.visible = false; ghostId = null; } }
    else {
      if (show !== ghostId) { if (ghost) ghost.visible = false; ghostId = show; if (show) { ghost = ghosts[show] ??= view.root.add(ghostOf(show === 'balanceCock' ? ['balance', show] : show)) && view.root.children.at(-1); ghost.visible = true; } }
      if (show) { const u = ghost.userData.u; u.f.value = 0; u.k.value += ((held ? .15 + near * .85 : .4 + Math.sin(age * 2.4) * .14) - u.k.value) * Math.min(1, dt * 10); }
    }
    if (ghost) { const u = ghost.userData.u; u.t.value = age; ghost.userData.halo.opacity = Math.min(1, u.k.value * .9 + u.f.value * .6); }
  }
});
// 下のボタンに隠れる割合を測り、残りの高さに時計を収める
function measure() { const c = $('c-build').getBoundingClientRect(), b = $($('wind').hidden ? 'fab' : 'chips').getBoundingClientRect(); look = .3; if (!c.height || !b.height) return; room = Math.max(0, Math.min(.5, (c.bottom - b.top) / c.height)); aspect = c.width / c.height; }
function fitted(wide, tall) { return Math.max(wide, tall / (1 - room) * Math.min(1, aspect)); }
function tapAt(q) {
  if (sel) { const s = sel, id = s.id, d = distance(q, s); if (d < L.snap * 1.15 && !missing(s).length) put(id); else refuse(s, d); return; }
  if (onLever(q)) return;
  let g = view.aim(q).intersectObjects(placed.concat(start).map(i => o[i]), true).find(h => !(glass && h.object.userData.shell))?.object; while (g && !byId[g.name]) g = g.parent; if (g && power && ['stem', 'crown', 'clutch'].includes(g.name)) pullCrown(!pulled); else if (g) about(g.name); else idle();
}
// 地板に付いているレバー。細いので、指のまわりも少し探す
let lit = null;
function onLever(q) {
  const all = [o.plate, o.keyless, ...placed.concat(start).map(i => o[i])], r = q.touch ? 7 : 3;
  for (const [x, y] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
    let g = view.aim({ ...q, x: q.x + x, y: q.y + y }).intersectObjects(all, true).find(h => !(glass && h.object.userData.shell))?.object; while (g && !LEVERS[g.name]) g = g.parent;
    if (g) { say(...LEVERS[g.name]); lit = { id: g.name, v: .9 }; buzz(8); return true; }
  }
  return false;
}
const geared = id => has('pallet') && !SETTING.includes(id) && !!w.ratio(id, 'escape'); // アンクルまで力が届く歯車
// リューズを引くと、レバーがテンプを押さえて止まり、針を合わせられる
function pullCrown(on, quiet) {
  if (pulled === on) return; pulled = on; $('pull').textContent = on ? tr('押す') : tr('引く'); $('pull').setAttribute('aria-pressed', on); $('wind-t').textContent = on ? tr('針を回す') : tr('巻く'); $('wind').disabled = on && !canSet(); if (quiet) return; sound.tick(1, .5); buzz(20);
  if (on) say(tr('リューズを引いて、止めました'), tr('レバーがテンプの縁を押さえています。') + (canSet() ? tr('「針を回す」で、時刻を合わせられます。') : tr('押し込むと、また動き出します。'))); else say(tr('また動き出しました'), tr('レバーがテンプから離れ、続きから振れ始めました。'));
}
// アンクルの先をはじくと、爪が入れ替わって歯が1つ進む
const SWING = Math.abs(lever(LIFT) - lever(-LIFT)); let kick = null;
function onFork(q) {
  if (!has('pallet') || has('balance') || drop.pallet) return false; const p = view.toPlane(q, .85); if (!p) return false;
  const [x, y] = P.pallet, dx = P.balance[0] - x, dy = P.balance[1] - y, n = Math.hypot(dx, dy), t = Math.max(.8, Math.min(3.4, ((p.x - x) * dx + (p.y - y) * dy) / n)); return Math.hypot(p.x - x - dx / n * t, p.y - y - dy / n * t) < (q.touch ? 1.7 : .9);
}
function flick(k) { if (!kick) kick = { k }; }
function swingFork(dt) {
  if (!kick) return; if (w.slack > 1e-3) return w.loosen(Math.max(0, w.slack - dt * 1.5)); w.loosen(0);
  kick.k = Math.min(1, kick.k + dt / (reduced ? .01 : .35)); w.tip(kick.k); if (kick.k < 1) return; kick = null; sound.tick(w.p % 2); buzz(12); drop['pallet!'] = .5;
  say(tr('1歯だけ進みました'), tr('爪が外れた瞬間に歯が進み、反対の爪がすぐに次の歯を止めました。テンプは、これを1秒に5回くり返します。'));
}
// 緩急針：ひげゼンマイの効く長さを変えて、進み・遅れを合わせる
const LIMIT = 7 * Math.PI / 180, ERR = 74, RKEY = STORE + ':index'; let reg = false, index = 0, dots = [], beatN = 0, beatT = 0;
const cockAngle = q => { const a = view.toPlane(q, 4.7); return a ? Math.atan2(a.y - P.balance[1], a.x - P.balance[0]) : 0; };
const daily = () => Math.round(ERR + index * 150);
function setIndex(v) {
  index = Math.max(-1, Math.min(1, v)); o.balanceCock.userData.regulate(index * LIMIT); $('dial-in').value = index * 100; const d = daily(), good = Math.abs(d) <= 5;
  $('rate').textContent = d ? tr(d > 0 ? '1日に{0}秒進む' : '1日に{0}秒遅れる', Math.abs(d)) : tr('ぴったり'); $('dial-in').setAttribute('aria-valuetext', $('rate').textContent); $('reg').classList.toggle('good', good);
  if (reg) say(good ? tr('合いました') : d > 0 ? tr('進みすぎています') : tr('遅れています'), good ? tr('点の列が水平になりました。1日の誤差が5秒以内です。') : d > 0 ? tr('針を−の側へ。ひげゼンマイの効く長さが伸び、テンプがゆっくり往復します。') : tr('針を+の側へ。ひげゼンマイの効く長さが縮み、テンプが速く往復します。'));
  try { localStorage.setItem(RKEY, index); } catch { /* 保存できなくても続ける */ }
}
function tune(on) { if (reg === on) return; if (on) pullCrown(false, true); reg = on; if (has('caseback')) o.caseback.visible = !on; $('reg').hidden = !on; $('chips').hidden = $('fab').hidden = on; choose(null); if (on) { explodeTo = 0; $('open').setAttribute('aria-pressed', false); turn(false); view.to.tilt = -.35; view.zoomTo = 1; view.pan = [0, 0]; dots = []; setIndex(index); } else { view.to.tilt = -.45; if (power) idle(); } }
// 歩度測定器：1拍ごとに点を打つ。右上がりなら進み、右下がりなら遅れ
function trace(dt) {
  beatT += dt * 20; while (beatT > 1) { beatT--; beatN++; dots.push([beatN % 2, (dots.at(-1)?.[1] ?? 0) + daily() / 1500]); if (dots.length > 110) dots.shift(); }
  const c = $('trace'), k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth * k, H = c.clientHeight * k; if (c.width !== W) { c.width = W; c.height = H; } const x = c.getContext('2d'); x.clearRect(0, 0, W, H);
  x.fillStyle = '#39424b'; for (const f of [.25, .5, .75]) x.fillRect(0, H * f, W, 1); x.fillStyle = Math.abs(daily()) <= 5 ? '#8fe0b0' : '#ffc46b';
  dots.forEach(([s, y], i) => { const v = (((.5 - y * .25 + (s ? .06 : -.06)) % 1) + 1) % 1; x.beginPath(); x.arc((i + .5) / 110 * W, v * H, 1.5 * k, 0, T); x.fill(); });
}
let windMin = 0;
let fullTold = false, back0 = 0, free0 = false;
const hours = () => Math.round(w.wound / T * 8);
function windBy(k) {
  const r = w.wind(k); clickT -= r; if (clickT < 0) { clickT = T / 48; if (has('click')) sound.tick(1, .08); buzz(3); }
  if (r) { fullTold = false; if (!power && runnable() && w.wound > 1.6) return begin(); if (w.wound > .6) say(has('click') ? tr('巻いています') : tr('手を離さずに回してください'), has('click') ? tr('いま、約{0}時間ぶんです。', hours()) : tr('コハゼがまだないので、離すとゼンマイの力で戻ります。')); }
  else if (!fullTold) { fullTold = true; sound.tick(0, .6); buzz([20, 40, 20]); say(tr('いっぱいまで巻けました'), tr('ゼンマイが締まりきり、これ以上は回りません。約{0}時間動きます。', hours())); }
}
// 手を離しているあいだの、ゼンマイの力
function mainspring(dt) {
  if (!has('ratchet') || !has('barrel')) { w.wound = 0; return gauge(); }
  const held = winding || windMin > 0 || (grip && (grip.id === 'stem' || WIND.includes(grip.id)));
  if (!held && w.wound > 0) {
    const k = w.unwind(dt * (has('click') ? 1.5 : 5 + w.wound * 6)); if (!has('click')) { back0 += k; if (!w.wound) { if (back0 > .5) { sound.tick(0, .5); buzz(25); say(tr('ゼンマイの力で戻りました'), tr('角穴車を止めるものがないからです。それを受け止めるのがコハゼです。')); } back0 = 0; } }
  }
  if (!held && w.slip) w.slip = Math.min(0, w.slip + dt * 3); // カンヌキばねが、斜めの歯をかみ合う所まで戻す
  // アンクルがないと、輪列は止まらずに回り続ける
  if (has('click') && !has('pallet') && w.wound > 0 && !grip && w.ratio('barrel', 'escape')) { w.spend(() => w.turn('barrel', -dt * .03)); if (!free0 && w.wound > .6 && !held) { free0 = true; say(tr('歯車が勝手に回り出しました'), tr('止めるアンクルがまだないので、ゼンマイの力がそのまま逃げています。')); } } else if (w.wound <= 0) free0 = false;
  if (runnable() && !power && !held && w.wound > 1.6 && !RUNS.some(i => drop[i])) begin();
  gauge();
}
let shown = ''; function gauge() { const t = w.wound > 0 && !pulled ? tr('残り{0}時間', hours()) : ''; $('wind').style.setProperty('--w', (w.wound / FULL).toFixed(3)); if (t !== shown) $('left').textContent = shown = t; }
// 巻真やリューズを指で回す
function onStem(q) { if (!has('stem') || drop.stem) return false; const p = view.toPlane(q, 1.4), c = has('crown'); return !!p && Math.abs(p.y) < (c && p.x < -18.5 ? 3.3 : q.touch ? 1.6 : .9) && p.x > (c ? -25 : -21) && p.x < -10.7; }
function twist(q) {
  const g = grip, d = (q.y - g.y) * .05 * (back ? -1 : 1); g.y = q.y; g.moved += Math.abs(d); if (!d) return;
  if (pulled && !has('setting')) { w.stemA += d; if (g.moved > .4 && !g.told) { g.told = true; say(tr('空回りしています'), tr('ツヅミ車は針を回す側へ滑りましたが、かみ合う相手の小鉄車がまだありません。')); } return; }
  if (pulled) { w.turn('setting', -d); if (g.moved > .4 && !g.told) { g.told = true; canSet() ? say(tr('針を合わせています'), tr('ツヅミ車が小鉄車とかみ合い、日の裏車から時針と分針へ伝わります。')) : say(tr('小鉄車が回っています'), tr('日の裏車と筒カナがそろうと、針まで力が届きます。')); } return; }
  if (!has('clutch') || !has('windPinion')) return; const [f, c] = w.twist(d); if (c) { sound.tick(1, .12); buzz(4); }
  if (d < 0) { g.no -= d; if (g.no > .5 && !g.told) { g.told = true; say(tr('空回りしています'), tr('斜めの歯が滑り、逆向きの力は伝わりません。滑ったツヅミ車は、カンヌキばねが押し戻します。')); } return; }
  g.no = 0; if (f > 0) has('ratchet') && has('crownWheel') ? windBy(f * 22 / 48) : w.turn('crownWheel', f * 22 / 28);
}
function begin() { power = true; w.amp = .8; w.free = vel = spin = 0; w.lock(); if (L.all) w.setTime(); buzz(30); refresh(); if (finished()) return complete(); say(tr('動き出しました'), tr('力がテンプまで届いています。残りは文字盤の側です。')); }
function complete() { idle(); if (L.all) { w.setTime(); setTimeout(() => { setClear(false); turn(true); }, 900); } }
const about = id => say(byId[id].name, byId[id].role);
function tell(id) {
  if (SETTING.includes(id)) return say(byId[id].name, id !== 'setting' && has('hourWheel') && has('minuteWheel') ? tr('分針の歯車が12回まわると、時針の歯車が1回まわります。') : byId[id].role);
  const c = w.turn(id, 0).filter(i => i !== id && !SETTING.includes(i)); if (!c.length) return say(byId[id].name, tr('まだ、かみ合う相手がいません。'));
  const rs = c.map(i => [i, Math.abs(w.ratio(id, i))]).sort((a, b) => Math.abs(Math.log(b[1])) - Math.abs(Math.log(a[1])))[0], n = rs[1], f = x => +x.toFixed(x < 10 ? 1 : 0);
  say(tr('{0}を回すと', byId[id].name), n >= 1 ? tr('1回まわす間に、{0}は{1}回まわります。', byId[rs[0]].name, f(n)) : tr('{0}回まわして、やっと{1}が1回まわります。', f(1 / n), byId[rs[0]].name));
}
function distance(q, part) { const a = view.toPlane(q, part.axis ? 1.4 : mid[part.id]), s = spot(part.id); return a ? Math.hypot(a.x - s.x, a.y - s.y) : 99; }

// 外れた場所で離した部品は、小さくなりながら下の一覧へ戻る
let fly = null;
function settle() { if (fly) { fly.g.scale.setScalar(1); fly.g.visible = false; fly = null; } }
function flyBack(dt) {
  if (!fly) return; const f = fly; f.t += dt / (reduced ? .01 : .6); if (f.t >= 1) return settle();
  const s = f.t < .3 ? Math.sin(f.t / .3 * Math.PI * 4) * .7 : 0, k = Math.max(0, (f.t - .3) / .7) ** 2, c = $('c-build'), e = view.toPlane({ x: c.clientWidth / 2, y: c.clientHeight * 1.02, w: c.clientWidth, h: c.clientHeight }, f.from.z) || f.from;
  f.g.position.set(f.from.x + s + (e.x - f.from.x) * k, f.from.y + (e.y - f.from.y) * k, f.from.z); f.g.scale.setScalar(1 - k * .7);
}
// いま置ける部品までさかのぼって、一覧の中で知らせる
function pointOut(q) { let i = q; for (let m; (m = missing(i)).length;) i = byId[m[0]]; const b = cells[i.id]?.b; if (!b) return; b.classList.remove('need'); void b.offsetWidth; b.classList.add('need'); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); setTimeout(() => b.classList.remove('need'), 2400); }

function put(id, from) {
  if (has(id)) return; settle(); if (kick) { kick = null; w.rest(); }
  const q = byId[id], g = o[id]; hintFor = null; choose(null); placed.push(id); g.visible = true; view.root.add(g);
  const s = spot(id); if (!from) { from = s.clone(); q.axis ? from.x -= 14 : from.z += q.back ? -10 : 10; }
  if (id in w.rot) { spin = 0; w.fit(id); } drop[id] = { t: 0, from }; save(); refresh();
}
function landed(q) {
  buzz(18); sound.tick(0, .3); if (ghostId === q.id) flash = 1; if (o[q.id].userData.glow) drop[q.id + '!'] = .45;
  if (q.id === 'pallet') { w.rest(); w.loosen(PLAY * .8); } if (q.id === 'balanceCock') { vel = 9; drop['balance!'] = .45; }
  if (q.id in w.rot && w.near(q.id).length && !geared(q.id) && !WIND.includes(q.id)) { spun = q.id; spin = 2.2; } // 置いた歯車が、相手を連れて少し回る
  if (finished()) return power ? complete() : idle();
  if (runnable() && !power) return idle();
  if (q.id === 'ratchet' && !has('click')) say(q.name, q.role + tr('いまは、巻いて離すと戻ってしまいます。')); else if (q.id === 'pallet') say(q.name, tr('歯車を回すと、ここで止まるようになりました。先を指ではじくと、歯が1つ進みます。')); else say(q.name, q.role); const n = next(); if (n && L.lead) face(n);
}
function refuse(q, d = 99) { buzz([12, 40, 12]); const m = missing(q); if (m.length && L.names) pointOut(q); m.length ? say(tr('まだ置けません'), L.names ? q.needs[m[0]] : tr('先に付ける部品があります。'), true) : say(d < L.snap * 2.5 ? tr('あと少しです') : tr('ここではないようです'), L.ghost ? tr('光っている場所をタップすると付きます。もう一度運んでも大丈夫です。') : tr('軸の穴と、歯のかみ合う相手を探してみてください。'), true); }
function choose(q) { if (sel) cells[sel.id].b.classList.remove('next'); sel = q; if (q) cells[q.id].b.classList.add('next'); else mark(); }
const mark = () => { const n = next(); for (const q of list) cells[q.id]?.b.classList.toggle('next', sel ? sel === q : !!L.lead && n === q); };

function tray() {
  const mix = a => a.map((q, i) => [((i + 3) * 7919) % 101, q]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const order = L.lead ? list : [...mix(list.filter(q => RUNS.includes(q.id))), ...mix(list.filter(q => !RUNS.includes(q.id)))];
  order.forEach((q, i) => { const li = document.createElement('li'), b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; b.append(c); if (L.names) b.append(q.name.replace(/\s*\(.*\)$/, '')); else b.setAttribute('aria-label', tr('部品{0}', i + 1)); thumbnail(o[q.id], c, q.back); li.append(b); $('tray').append(li); cells[q.id] = { li, b }; grabbing(b, q); });
}
function grabbing(b, q) {
  let s = null;
  b.addEventListener('pointerdown', e => { if (e.button) return; s = { x: e.clientX, y: e.clientY, id: e.pointerId }; try { b.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } });
  b.addEventListener('touchmove', e => { if (held && e.cancelable) e.preventDefault(); }, { passive: false });
  b.addEventListener('pointermove', e => { if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = s.y - e.clientY; if (!held && (e.pointerType === 'mouse' ? Math.hypot(dx, dy) > 5 : dy > 7 && dy > Math.abs(dx) * .5)) take(q, b); if (held) move(e); });
  const end = e => { if (!s) return; s = null; if (held) release(e.type === 'pointercancel'); }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  b.addEventListener('click', e => {
    if (dropped || has(q.id)) return; if (missing(q).length) return refuse(q); face(q);
    if (e.detail === 0 && L.names) return put(q.id); if (sel === q) return L.ghost ? put(q.id) : choose(null);
    choose(q); say(label(q), (L.names ? q.role : '') + (L.ghost ? tr('光っている場所をタップするか、運んでください。') : tr('入る場所をタップするか、運んでください。')));
  });
}
function take(q, b) { settle(); choose(null); b.classList.add('held'); face(q); const g = o[q.id]; g.visible = true; view.root.add(g); held = { id: q.id, g, b, d: 99 }; near = 0; if (hintFor !== q.id) hintFor = null; say(label(q), L.names ? q.role : tr('どこに入るでしょう。')); buzz(8); }
function move(e) {
  const p = view.local(e), q = byId[held.id], s = spot(held.id), out = q.back ? -1 : 1; if (e.pointerType === 'touch') p.y -= 78; // 指で隠れないよう、少し上に浮かせる
  held.over = p.y < p.h && p.y > -20; const a = view.toPlane(p, q.axis ? 1.4 : mid[held.id]); if (!a) return; a.x = Math.max(-40, Math.min(40, a.x)); a.y = Math.max(-40, Math.min(40, a.y));
  const d = held.d = Math.hypot(a.x - s.x, a.y - s.y), ok = !missing(q).length && L.names; near = ok ? Math.max(0, 1 - d / (L.snap * 2.6)) : 0;
  const pull = ok && d < L.snap ? (1 - d / L.snap) * .85 : 0; if (pull > 0 && !held.in) buzz(10); held.in = pull > 0;
  held.g.position.set(a.x + (s.x - a.x) * pull, a.y + (s.y - a.y) * pull, q.axis ? s.z : s.z + out * (5 - pull * 2.5));
}
function release(cancel) {
  const { id, g, b, d, over } = held, q = byId[id]; held = null; near = 0; b.classList.remove('held'); dropped = true; setTimeout(() => { dropped = false; }, 60);
  if (!cancel && over && d < L.snap && !missing(q).length) return put(id, g.position.clone()); fly = { g, from: g.position.clone(), t: over && !cancel ? 0 : .3 }; if (cancel || !over) return idle(); if (!missing(q).length) choose(q); refuse(q, d);
}
function refresh() {
  $('count').textContent = `${placed.length} / ${total}`; $('fill').style.transform = `scaleX(${placed.length / total})`; $('undo').disabled = !placed.length;
  for (const q of list) { cells[q.id].li.hidden = has(q.id); cells[q.id].li.classList.toggle('later', !!L.lead && missing(q).length > 0); } mark();
  if (!runnable()) { if (power) { w.free = vel = 0; w.rest(); } pullCrown(false, true); power = false; windMin = 0; w.amp = 0; } $('wind').hidden = !runnable(); $('wind').disabled = pulled && !canSet(); $('pull').hidden = $('slow').hidden = $('open').hidden = $('tune').hidden = !power; if (!power) tune(false); $('hint').hidden = !L.ask || finished();
  $('tray').querySelector('.done')?.remove(); if (finished()) { const li = document.createElement('li'), a = document.createElement('a'); li.className = 'done'; a.className = 'btn'; a.href = L.all ? 'index.html#entry' : 'build.html?level=guide'; a.textContent = L.all ? tr('ほかの難しさで組む') : tr('次は、27点すべてを組む'); li.append(a); $('tray').append(li); }
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(placed)); } catch { /* 保存できなくても続ける */ } }
function load() { try { const v = JSON.parse(localStorage.getItem(STORE)); if (Array.isArray(v) && v.includes('dial') && !v.includes('setting')) v.splice(v.indexOf('dial'), 0, 'setting'); /* 小鉄車が部品になる前の保存 */ if (Array.isArray(v)) for (const id of v) if (typeof id === 'string' && Object.hasOwn(byId, id) && list.includes(byId[id]) && !has(id) && !missing(byId[id]).length) { placed.push(id); o[id].visible = true; view.root.add(o[id]); if (id in w.rot) w.fit(id); } } catch { /* 壊れた保存内容は無視する */ } }
function remove(id) { settle(); kick = null; if (id === 'balanceCock') { w.free = vel = 0; w.rest(); } o[id].visible = false; delete drop[id]; spin = 0; }

if (view) {
  soundButtons(); document.title = `${L.title} | ${document.title}`; o.plate = make('plate'); view.root.add(o.plate); view.root.add(o.keyless = make('keyless'));
  let u = 0, d = 0, x = 0;
  for (const q of PARTS) { const g = o[q.id] = make(q.id), z = g.position.z; if (q.id === 'balanceCock') { o.balance = make('balance'); o.balance.position.set(0, 0, 0); g.add(o.balance); } g.position.z = 0; const b = new THREE.Box3().setFromObject(g); g.position.z = z; mid[q.id] = (b.min.z + b.max.z) / 2; spread[q.id] = q.axis ? (x += 5) : ['windPinion', 'clutch'].includes(q.id) ? 0 : q.id === 'case' ? 24 : q.id === 'caseback' ? 34 : q.back ? (d += 2.6) : (u += 1.7); }
  tray(); start.forEach(i => { view.root.add(o[i]); }); w.fitAll(start.filter(i => i in w.rot)); list.forEach(q => { o[q.id].visible = false; }); load(); if (has('pallet')) w.rest(); setClear(true); refresh(); idle(); if (next()?.back) turn(true);
  $('undo').addEventListener('click', () => { const id = placed.pop(); choose(null); remove(id); save(); refresh(); face(byId[id]); say(tr('{0}を外しました', label(byId[id]))); });
  $('side').addEventListener('click', () => sideways(!isSide())); $('flip').addEventListener('click', () => turn(!back)); $('clear').addEventListener('click', () => setClear(!glass));
  $('hint').addEventListener('click', () => { const n = next(); if (!n) return; choose(null); hintFor = n.id; face(n); say(n.name, tr('光っている場所へ。') + n.role); cells[n.id].b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
  const W = $('wind'); W.addEventListener('pointerdown', () => { winding = 1; windMin = .55; }); for (const e of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) W.addEventListener(e, () => { winding = 0; }); W.addEventListener('contextmenu', e => e.preventDefault()); W.addEventListener('click', e => { if (e.detail === 0) { if (pulled) windMin = .55; else windMin = .55; } });
  const S = [[1, tr('等速')], [.1, '1/10'], [.02, '1/50']]; let si = 0; $('slow').addEventListener('click', () => { si = (si + 1) % 3; rate = S[si][0]; $('slow').textContent = S[si][1]; $('slow').setAttribute('aria-pressed', si > 0); });
  { let v = 0; try { v = parseFloat(localStorage.getItem(RKEY)) || 0; } catch { /* 初期位置から */ } setIndex(v); }
  $('tune').addEventListener('click', () => tune(true)); $('tune-end').addEventListener('click', () => tune(false)); $('dial-in').addEventListener('input', e => setIndex(+e.target.value / 100));
  $('pull').addEventListener('click', () => pullCrown(!pulled)); $('open').addEventListener('click', () => { explodeTo = explodeTo ? 0 : 1; $('open').setAttribute('aria-pressed', !!explodeTo); view.to.tilt = explodeTo ? -1.05 : -.45; });
  const M = $('menu'); $('more').addEventListener('click', () => M.showModal()); M.addEventListener('click', e => { if (e.target === M || e.target.id === 'close') M.close(); });
  let sure = false; $('restart').addEventListener('click', () => { if (!sure) { sure = true; $('restart').textContent = tr('本当に全部外す'); return; } sure = false; $('restart').textContent = tr('最初から組み直す'); placed.forEach(remove); placed = []; choose(null); explodeTo = 0; $('open').setAttribute('aria-pressed', false); setClear(true); turn(false); save(); refresh(); idle(); M.close(); }); M.addEventListener('close', () => { sure = false; $('restart').textContent = tr('最初から組み直す'); });
} else say(tr('3D表示を使えません'), tr('設定を確認するか、別のブラウザでお試しください。'), true);
