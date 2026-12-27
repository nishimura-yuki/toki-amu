import { tr } from './i18n.js';
import * as THREE from '../vendor/three/three.module.js';
import { init, View, sound, reduced, buzz } from './engine.js';
import { make, M, RUNS, setGlass, ghostOf } from './parts.js';
import { P, AMP, LIFT, lever, escapeAt, escapement, topAt, heartTop, heartAngle } from './mech.js';
import { Works, TRAIN } from './works.js';
import { film } from './film.js';
import { ESC } from './teeth.js';
import { $, T, ease, inout, seg, soundButtons, wrap, pickWheel, wheelAngle } from './common.js';
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), at = (id, z) => v3(...P[id], z), phone = () => innerWidth <= 820;
const glow = (o, id, v) => o[id].userData.glow(v);

function hero() {
  const o = {}, loose = new THREE.Group(), w = new Works(o); let state = 'wait', t = 0, from = null, grab = null, k = 0, age = 0;
  const home = () => phone() ? v3(4, -22.5, 6) : v3(15.5, -14, 6), B = at('balance', 0);
  const fit = () => { // 上の文字と下のボタンの間に、時計とテンプが収まる大きさと位置
    const r = $('hero').getBoundingClientRect(), a = r.width / r.height, top = document.querySelector('.hero-top').getBoundingClientRect().bottom - r.top, foot = document.querySelector('.hero-foot').getBoundingClientRect().top - r.top, H = Math.max(37 / Math.min(1, a), 42 * r.height / Math.max(160, foot - top));
    return { x: 0, y: -5.4, size: a < 1 ? H * a : H, sx: 0, sy: .5 - (top + foot) / 2 / r.height };
  };
  const frame = () => phone() ? fit() : { x: 0, y: 0, size: 43, sx: .13, sy: 0 };
  const near = q => { if (state !== 'wait') return false; const s = view.toScreen(loose.position.clone().add(v3(2, 0, 3))); return Math.hypot(q.x - s.x, q.y - s.y) < (phone() ? 84 : 120); };
  const seat = () => { if (state !== 'wait') return; state = 'seat'; t = 0; from = loose.position.clone(); $('hero-put').hidden = true; buzz(12); };
  const view = new View($('c-hero'), {
    cam: { ...frame(), tilt: -.5, yaw: -.16 }, ease: 3,
    onDown: q => { if (!near(q)) return false; const a = view.toPlane(q, 4); grab = loose.position.clone().sub(a); return true; },
    onMove: q => { const a = view.toPlane(q, 4); if (!a || state !== 'wait') return; loose.position.set(a.x + grab.x, a.y + grab.y, 6); if (Math.hypot(loose.position.x - B.x, loose.position.y - B.y) < 3.6) seat(); },
    onUp: () => { if (state === 'wait') { if (Math.hypot(loose.position.x - B.x, loose.position.y - B.y) < 8) return seat(); state = 'back'; t = 0; from = loose.position.clone(); } },
    update: dt => {
      t += dt; age += dt; const u = ghost.userData.u, d = Math.hypot(loose.position.x - B.x, loose.position.y - B.y);
      k += ((state === 'wait' ? Math.max(.25 + Math.sin(age * 2.2) * .12, 1 - d / 14) : 0) - k) * Math.min(1, dt * 8); u.t.value = age; u.k.value = k; ghost.userData.halo.opacity = Math.min(1, state === 'run' ? Math.max(0, 1 - t * 2) : .25 + k * .6);
      if (state === 'wait' && !grab && !reduced) loose.position.z = 6 + Math.sin(age * 1.6) * .5;
      if (state === 'back') { const s = Math.min(1, t / .4); loose.position.lerpVectors(from, home(), ease(s)); if (s === 1) { state = 'wait'; grab = null; } }
      if (state === 'seat') {
        const s = Math.min(1, t / .6), a = ease(Math.min(1, s * 1.8)); loose.position.set(from.x + (B.x - from.x) * a, from.y + (B.y - from.y) * a, 6 * (1 - inout(seg(s, .35, 1)))); u.f.value = seg(s, .5, 1) * 1.2;
        if (s === 1) { loose.position.copy(B); state = 'run'; t = 0; buzz(25); sound.tick(1, .4); $('hero-hint').textContent = tr('動き出しました。力がゼンマイからテンプまで届いています。'); $('hero').classList.add('alive'); }
      }
      if (state === 'run') {
        u.f.value = Math.max(0, 1.2 - t * 2.2); ghost.scale.setScalar(1 + Math.min(1, t) * .16); ghost.visible = t < .7;
        w.amp = Math.min(AMP, .7 + t * 1.5); if (w.beat(dt * 5)) sound.tick(Math.round(w.p) % 2, .1);
        ['barrel', 'center', 'third', 'fourth', 'escape', 'balance'].forEach((id, i) => glow(o, id, .5 * Math.max(0, 1 - Math.abs((t - 1.1 - i * .28) * 2)) + (t > 3 ? .1 * Math.max(0, 1 - Math.abs(((t - 3) % 4.5) * 1.6 - i * .7)) : 0)));
        if (!view.touched) { view.to.yaw = -.16 + Math.sin(t * .22) * .42; view.to.tilt = -.62 + Math.sin(t * .17) * .16; } if (phone()) { view.to.y = -1.5; view.to.size = 36; } else view.to.size = 39;
      }
      w.apply();
    }
  });
  view.wants = near;
  for (const id of ['plate', 'setting', 'keyless', ...RUNS]) { const g = o[id] = make(id); if (id === 'balance' || id === 'balanceCock') { g.position.set(0, 0, 0); loose.add(g); } else view.root.add(g); }
  for (const id of ['plate', 'barrelBridge', 'trainBridge', 'palletBridge', 'balanceCock']) setGlass(o[id], true);
  w.fitAll(TRAIN); w.fitAll(['ratchet', 'crownWheel']);
  const ghost = ghostOf(['balance', 'balanceCock']); ghost.children.forEach(c => c.position.set(0, 0, 0)); ghost.position.copy(B); view.root.add(ghost, loose); loose.position.copy(home());
  addEventListener('resize', () => { if (state === 'wait') loose.position.copy(home()); Object.assign(view.to, frame()); }); $('hero-put').addEventListener('click', seat);
}

function spring() {
  const o = {}, w = new Works(o), view = new View($('c-spring'), { cam: { tilt: -.7, size: 20 }, ease: 2.2 }), root = view.root; let wind = 0, arbor = 0, spin = 0;
  for (const id of ['barrel', 'third', 'fourth', 'center']) root.add(o[id] = make(id, id === 'barrel'));
  w.fitAll(['barrel', 'center', 'third', 'fourth']);
  const plate = make('plate'); setGlass(plate, true); root.add(plate); const main = make('mainspring'); root.add(main);
  const hand = make('secondHand'), mh = make('minuteHand'); root.add(hand, mh); o.secondHand = hand;
  const show = (ids, extra) => { for (const i of TRAIN.slice(0, 4)) o[i].visible = ids.includes(i); plate.visible = extra !== 'bare'; hand.visible = mh.visible = extra === 'hands'; };
  const ids = ['barrel', 'center', 'third', 'fourth'], lit = f => ids.forEach((id, i) => glow(o, id, f(i)));
  const pose = () => { w.apply(); mh.rotation.z = w.rot.center; main.userData.set({ w: wind, a: w.rot.barrel }); o.barrel.userData.wind(wind, -4 * T * wind); };
  const drive = (d, r) => { w.run(d * r); }; // 四番車を毎秒r回転
  const TAG = [{ name: tr('一番車'), sub: tr('8時間で1回転'), at: at('barrel', 2), dy: -26 }, { name: tr('二番車'), sub: tr('1時間で1回転'), at: at('center', 2.4), dx: 62 }, { name: tr('三番車'), sub: tr('8分で1回転'), at: at('third', 2), dx: -56 }, { name: tr('四番車'), sub: tr('1分で1回転'), at: at('fourth', 2), dy: 24 }];
  const g0 = () => { hold = null; };
  let hold = null;
  view.onDown = null;
  film($('f-spring'), view, [
    { d: 5, text: tr('リューズを巻くと、箱の中のゼンマイがきつく締まります。'), cam: { x: P.barrel[0], y: P.barrel[1], z: 1, size: 18, tilt: -.75, yaw: .25 }, tags: [{ name: tr('ゼンマイ'), at: v3(P.barrel[0] + 2.6, P.barrel[1] + 2.6, 1.6), dy: -30 }], enter: () => { show(['barrel']); lit(() => 0); wind = 0; }, run: (t, d, k) => { wind = inout(seg(k, .08, .92)); pose(); } },
    { d: 5, text: tr('ゼンマイはほどけて元に戻ろうとします。その力が、箱ごと歯車を回します。'), cam: { x: P.barrel[0], y: P.barrel[1], z: 1, size: 21, tilt: -.6, yaw: -.2 }, tags: [{ name: tr('一番車'), sub: tr('ゼンマイ入りの箱'), at: at('barrel', 2), dy: 8 }], enter: () => { show(['barrel']); wind = 1; }, run: (t, d) => { wind = 1 - t * .75 / (4 * T); w.turn('barrel', -d * .75); lit(i => i ? 0 : .28 * seg(t, 0, 1)); pose(); } },
    { d: 8, text: tr('隣の歯車へ伝わるたびに速くなり、四番車では480倍の速さになります。'), cam: { x: -1.6, y: 0, z: 1, size: 31, tilt: -.55, yaw: .2 }, tags: TAG, enter: () => { show(ids); wind = .6; view.canvas.parentElement.querySelectorAll('.tag').forEach((e, i) => { e.style.animationDelay = i * .9 + .3 + 's'; }); }, run: (t, d) => { drive(d, 1.1 * seg(t, 0, 2)); lit(i => .34 * Math.max(0, 1 - Math.abs(t - .7 - i * .9)) + (t > 4 ? .16 * Math.max(0, 1 - Math.abs((t - 4) % 2 - i * .45) * 2) : 0)); pose(); } },
    { d: 6, text: tr('裏返すと、四番車には秒針、二番車には分針。歯車の速さが、そのまま時刻になります。'), cam: { x: 0, y: -1, z: 0, size: 32, tilt: -.35, yaw: Math.PI }, tags: [{ name: tr('秒針'), at: v3(0, -8, -3.4), dy: 44 }, { name: tr('分針'), at: v3(0, 0, -3.8), dx: 48, dy: -18 }], enter: () => { show(ids, 'hands'); lit(() => 0); }, run: (t, d) => { drive(d, .14); pose(); } }
  ], { text: tr('好きな歯車を指で回してみてください。全部つながって回ります。'), cam: { x: -1.6, y: 0, z: 1, size: 31, tilt: -.45, yaw: 0 }, tags: TAG.map(({ name, at, dx, dy }) => ({ name, at, dx, dy })), enter: () => { show(ids); wind = .5; lit(() => 0); }, run: d => { if (!hold && Math.abs(spin) > .001) { w.turn(last, spin * d); spin *= Math.exp(-d * 2.2); } lit(i => hold ? (ids[i] === hold.id ? .34 : .16) : 0); pose(); } });
  let last = 'center'; grabber(view, $('f-spring'), {
    down: q => { const id = pickWheel(view, q, ids); if (!id) return false; hold = { id, a: wheelAngle(view, q, id), t: performance.now() }; last = id; spin = 0; return true; },
    move: q => { const a = wheelAngle(view, q, hold.id), d = wrap(a - hold.a), n = performance.now(); w.turn(hold.id, d); spin = spin * .6 + d / Math.max(.008, (n - hold.t) / 1000) * .4; hold.a = a; hold.t = n; }, up: g0
  });
}
// 「自分で動かす」の間だけ、つかむ操作を受け付ける
function grabber(view, root, { down, move, up }) {
  const c = view.canvas; let id = null; const on = () => root.classList.contains('mine');
  view.wants = () => on();
  c.addEventListener('pointerdown', e => { if (on() && id === null && down(view.local(e))) { id = e.pointerId; view.spin = false; } }, true);
  c.addEventListener('pointermove', e => { if (e.pointerId === id) move(view.local(e)); });
  const end = e => { if (e.pointerId === id) { id = null; view.spin = true; up(); } }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
}

function escape() {
  const o = {}, w = new Works(o), view = new View($('c-escape'), { cam: { size: 10 }, ease: 2.4 }), root = view.root; let hold = null, b = 0, vel = 0, n = 0;
  for (const id of ['fourth', 'escape', 'pallet', 'balance']) root.add(o[id] = make(id));
  o.balance.traverse(m => { if (m.isMesh && m.position.z === 0 && m.geometry.type === 'ExtrudeGeometry') m.material = M.shell; });
  o.balance.getObjectByName('roller').material = new THREE.MeshStandardMaterial({ color: 0x9fc0ff, transparent: true, opacity: .1, depthWrite: false }); const hair = o.balance.getObjectByName('hair'); // ピンと溝の接触が見えるように、上の円板は透かす
  const plate = make('plate'); setGlass(plate, true); root.add(plate); const E = P.escape, Q = P.pallet;
  const spot = a => v3(E[0] + 2.2 * Math.cos(a), E[1] + 2.2 * Math.sin(a), 1), R0 = Math.PI / 6, L0 = Math.PI / 2, R = spot(R0), L = spot(L0);
  // 歯が爪から外れる角度と、押し終わる角度(度)。動きの表から読む
  const moved = k => { const e0 = escapeAt(1, 0); let b = LIFT; while (b > -LIFT && (e0 - escapeAt(1, (1 - b / LIFT) / 2)) * 180 / Math.PI < k) b -= .002; return b * 180 / Math.PI; }, FREE = moved(.15), DROP = moved(9.4);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, depthTest: false })); flash.renderOrder = 8; root.add(flash);
  const set = p => { w.p = p; const e = escapement(p, AMP); w.rot.escape = e.escape; w.fit('fourth'); w.amp = AMP; w.apply(); };
  // テンプが戻ってくるとき、角度bを通る瞬間。+30度で溝に入り、-30度で出ていく
  const back1 = b => set(1 - Math.asin(b / AMP) / Math.PI);
  // どこに触れて、どちらへ押しているか。矢印の先が接触点
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [-.5, .3], [-.5, .11], [-1.3, .11], [-1.3, -.11], [-.5, -.11], [-.5, -.3]].map(q => new THREE.Vector2(...q)))), new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, depthTest: false, side: THREE.DoubleSide })); arrow.renderOrder = 9; root.add(arrow);
  const point = (x, y, z, a, size, k) => { for (const m of [arrow, flash]) { m.visible = k > 0; m.position.set(x, y, z); m.material.opacity = Math.min(1, k); } arrow.rotation.z = a; arrow.scale.setScalar(size); flash.scale.setScalar(size * .55); };
  const pin = (b, forkPushes, k, size = .34) => { const a = 240 * Math.PI / 180 + b, d = a - Math.PI / 2, s = forkPushes ? -ESC.pinR : ESC.pinR; point(P.balance[0] + ESC.pin * Math.cos(a) + s * Math.cos(d), P.balance[1] + ESC.pin * Math.sin(a) + s * Math.sin(d), .95, d, size, k); };
  const tooth = (near, k, size = .5) => { const s = T / 15, a = w.rot.escape + s * Math.round((near - w.rot.escape) / s); point(E[0] + ESC.R * Math.cos(a), E[1] + ESC.R * Math.sin(a), .95, a - Math.PI / 2, size, k); };
  const vis = (pal, bal, bg = true) => { o.pallet.visible = pal; o.balance.visible = bal; plate.visible = bg; } /* 接触点に寄る場面では、紛らわしい地板の石を外す */, reset = () => { flash.visible = arrow.visible = false; hair.visible = false; for (const i of ['escape', 'fourth', 'pallet']) glow(o, i, 0); };
  const nearPin = { x: 6.62, y: -2.2, z: .9, size: 2.7 }, nearR = { x: R.x - .1, y: R.y + .15, z: .8, size: 3 }, nearL = { x: L.x + .2, y: L.y + .1, z: .8, size: 3 }, deg = Math.PI / 180;
  let lastN = 0;
  film($('f-escape'), view, [
    { d: 4.5, text: tr('止めるものがないと、歯車は一気に回りきってしまいます。'), cam: { x: 2, y: -7, z: 1, size: 15, tilt: -.6, yaw: .2 }, enter: () => { reset(); vis(false, false); }, run: (t, d) => { w.turn('escape', -d * T * 1.7 * seg(t, 0, 1)); w.apply(); } },
    { d: 4.5, text: tr('そこでアンクルの赤い爪が、歯を1つ受け止めます。'), cam: { ...nearR, size: 4.2, tilt: -.3, yaw: .1 }, tags: [{ name: tr('止める'), at: R, dx: 74, dy: -46, cls: 'hot' }], enter: () => { reset(); vis(true, false, false); }, run: t => { set(-.03 + .33 * ease(seg(t, .5, 2))); tooth(R0, seg(t, 1.1, 1.5)); } },
    { d: 5, text: tr('テンプが戻ってきました。テンプの赤いピンが、アンクルの先の溝に入り、壁を押します。'), cam: { ...nearPin, tilt: -.1, yaw: 0 }, tags: [{ name: tr('テンプのピン'), at: v3(6.7, -2.05, 1), dx: 84, dy: -58 }, { name: tr('アンクルの先'), at: v3(6.3, -2.75, 1), dx: -70, dy: 52 }], enter: () => { reset(); vis(true, true, false); }, run: t => { const b = (75 - 48 * ease(seg(t, .3, 2.2)) - (27 - FREE) * inout(seg(t, 2.6, 4.7))) * deg; back1(b); pin(b, false, seg(t, 2.3, 2.7)); } },
    { d: 4.5, text: tr('先が押されると、根元の赤い爪がずれて、止めていた歯が外れます。'), cam: { ...nearR, tilt: -.25, yaw: 0 }, tags: [{ name: tr('外れる'), at: R, dx: 74, dy: -46, cls: 'hot' }], enter: () => { reset(); vis(true, false, false); }, run: t => { back1((28 - (28 - FREE) * inout(seg(t, .5, 3.9))) * deg); tooth(R0, 1 - seg(t, 3.6, 4)); } },
    { d: 4.5, text: tr('外れた歯は、爪の斜めの面を押しながら進みます。'), cam: { ...nearR, tilt: -.25, yaw: 0 }, tags: [{ name: tr('歯が押す'), at: R, dx: 74, dy: -46, cls: 'hot' }], enter: () => { reset(); vis(true, false, false); }, run: t => { back1((FREE - (FREE - DROP) * inout(seg(t, .4, 4))) * deg); tooth(R0, seg(t, .3, .6)); } },
    { d: 4.5, text: tr('その力で、今度はアンクルの先がピンを押し、テンプに勢いを足します。'), cam: { ...nearPin, tilt: -.1, yaw: 0 }, tags: [{ name: tr('アンクルが押す'), at: v3(6.7, -2.05, 1), dx: 78, dy: -58, cls: 'hot' }], enter: () => { reset(); vis(true, true, false); }, run: t => { const b = (FREE - (FREE - DROP) * inout(seg(t, .3, 3.2)) - 50 * ease(seg(t, 3.2, 4.4))) * deg; back1(b); pin(b, true, seg(t, .2, .5) * (1 - seg(t, 3.1, 3.3))); } },
    { d: 4, text: tr('すぐに反対の爪が、次の歯を受け止めます。'), cam: { ...nearL, size: 4.2, tilt: -.25, yaw: 0 }, tags: [{ name: tr('また止める'), at: L, dx: -70, dy: -46, cls: 'hot' }], enter: () => { reset(); vis(true, false, false); }, run: t => { back1((DROP + 1 - (DROP + 40) * ease(seg(t, .5, 2.4))) * deg); tooth(L0, seg(t, 1.7, 2.1)); } },
    { d: 7, text: tr('これを1秒に5回。時計の「チチチ」という音は、歯を止める音です。'), cam: { x: 5.5, y: -4, z: 1, size: 9.5, tilt: -.35, yaw: .1 }, enter: () => { reset(); hair.visible = true; vis(true, true); plate.visible = false; w.p = .3; lastN = 0; }, run: (t, d) => { set(w.p + d * (.25 + 4.75 * inout(seg(t, .4, 3)))); const k = Math.floor(w.p + .5); if (k !== lastN) { lastN = k; sound.tick(k % 2, .25); } } }
  ], { text: tr('テンプ(大きな輪)を左右に回してみてください。往復するたびに、歯が1つずつ進みます。'), cam: { x: 5.7, y: -3.5, z: 1, size: 9.6, tilt: -.25, yaw: 0 }, tags: [{ name: tr('ここを回す'), at: v3(P.balance[0] - 3.9, P.balance[1] + 2.2, 3.2), dy: -12 }], enter: () => { reset(); vis(true, true, false); b = 1.2; vel = 0; n = 0; }, run: d => {
    if (!hold) { vel -= b * 12 * d; vel *= Math.exp(-d * .55); b += vel * d; }
    const s = n % 2 ? -1 : 1, c = Math.max(-1, Math.min(1, b / LIFT)); let q = Math.max(back, (s * c + 1) / 2); back = q; if (q >= 1) { n++; back = 0; q = 0; sound.tick(n % 2, .25); buzz(4); }
    w.rot.escape = escapeAt(n, q); w.fit('fourth'); w.apply(); o.balance.rotation.z = b; o.balance.userData.spring(b); o.pallet.rotation.z = lever(b); if (Math.abs(b) < LIFT * .9) { arrow.visible = false; flash.visible = true; const a = 240 * deg + b; flash.position.set(P.balance[0] + ESC.pin * Math.cos(a), P.balance[1] + ESC.pin * Math.sin(a), .95); flash.scale.setScalar(.5); flash.material.opacity = .55; } else flash.visible = false;
  } });
  let back = 0; grabber(view, $('f-escape'), { down: q => { hold = wheelAngle(view, q, 'balance'); // 映っているのは一部なので、どこをなぞっても回せる
    vel = 0; return true; }, move: q => { const a = wheelAngle(view, q, 'balance'); b = Math.max(-4.6, Math.min(4.6, b + wrap(a - hold))); hold = a; }, up: () => { hold = null; } });
}

// ストップウォッチ：上のボタンが板を押し下げ、板がハートを回す
function dialTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), u = 1024 / 28; x.fillStyle = '#eceee9'; x.fillRect(0, 0, 1024, 1024); x.translate(512, 512); x.fillStyle = '#15191d'; x.strokeStyle = '#15191d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { const a = i * T / 60, r = i % 5 ? 12.1 : 11.6; x.lineWidth = (i % 5 ? .09 : .2) * u; x.beginPath(); x.moveTo(Math.sin(a) * r * u, -Math.cos(a) * r * u); x.lineTo(Math.sin(a) * 12.9 * u, -Math.cos(a) * 12.9 * u); x.stroke(); }
  x.font = `600 ${2.1 * u}px "Avenir Next","Helvetica Neue",Arial,sans-serif`; for (let i = 0; i < 12; i++) { const a = i * T / 12; x.fillStyle = i ? '#15191d' : '#c3133b'; x.fillText(i ? i * 5 : '0', Math.sin(a) * 9.7 * u, -Math.cos(a) * 9.7 * u); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function stopwatch(tex) {
  const g = new THREE.Group(), cam = new THREE.Group(), bar = new THREE.Group(), mesh = (geo, mat, p = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; }, cz = (r, h, z, n = 72) => new THREE.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2).translate(0, 0, z);
  mesh(cz(14, .8, -1.4, 96), M.dark); mesh(new THREE.TorusGeometry(14, .75, 20, 120).translate(0, 0, .6), M.steel);
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .5, transparent: true, side: THREE.DoubleSide }), dial = mesh(new THREE.CircleGeometry(13.4, 96).translate(0, 0, 1.6), face);
  const heart = make('heart'); cam.add(heart); const hand = new THREE.Group(); cam.add(hand);
  const hm = new THREE.MeshStandardMaterial({ color: 0x1b3fbe, metalness: .9, roughness: .2 }); mesh(new THREE.BoxGeometry(.34, 13.6, .16).translate(0, 5, 2.5), hm, hand); mesh(cz(.85, .5, 2.55, 32), hm, hand); g.add(cam);
  mesh(new THREE.BoxGeometry(9, .7, .9).translate(0, .35, .45), M.steel, bar); mesh(new THREE.BoxGeometry(.9, 15.4, .5).translate(0, 8.4, .3), M.steel, bar); mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.8, 40).translate(0, 16.8, .4), M.brass, bar); g.add(bar);
  const s = { g, a: 0, press: 0, start: 0, glass: 0,
    apply() { // press:0..1 板の下がり具合
      const h0 = 7.6, h1 = topAt(0), h = h0 + (h1 - h0) * this.press; const m = heartAngle(h); if (Math.abs(wrap(this.a)) > m) this.a = Math.sign(wrap(this.a) || 1) * m; if (this.press >= .999) this.a = 0;
      cam.rotation.z = -this.a; bar.position.y = h; face.opacity = 1 - this.glass * .93; dial.castShadow = this.glass < .5; face.depthWrite = this.glass < .5; hm.transparent = true; hm.opacity = 1 - this.glass * .45; return h; } };
  return s;
}
function heart() {
  const view = new View($('c-heart'), { cam: { size: 38, tilt: -.3 }, ease: 2.6 }), root = view.root, tex = dialTex(), S = [stopwatch(tex), stopwatch(tex), stopwatch(tex)], [s] = S; S.forEach(x => root.add(x.g)); let hold = null, dir = 0;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(.36, 20, 12), new THREE.MeshBasicMaterial({ color: 0x5b8cff, depthTest: false, transparent: true })); dot.renderOrder = 9; root.add(dot);
  const one = () => { S[1].g.visible = S[2].g.visible = false; s.g.position.set(0, 0, 0); s.g.scale.setScalar(1); dot.visible = false; }, sec = n => n / 60 * T;
  const contact = on => { const c = heartTop(wrap(s.a)); dot.visible = on; dot.position.set(-c.x, bary(), 1.1); }, bary = () => s.apply();
  film($('f-heart'), view, [
    { d: 5, text: tr('ストップウォッチの針です。38秒で止めました。'), cam: { y: 1.5, size: 36, tilt: -.35, yaw: .22 }, enter: () => { one(); s.a = 0; s.press = 0; s.glass = 0; }, run: t => { const k = seg(t, .3, 3.6); s.a = sec(Math.round(38 * k * 5) / 5); s.apply(); } },
    { d: 3.6, text: tr('上のボタンを押すと、一瞬で0に戻ります。なぜでしょう？'), cam: { y: 1.5, size: 36, tilt: -.25, yaw: -.12 }, tags: [{ name: tr('押す'), at: v3(0, 25, .4), cls: 'hot', dy: 8 }], enter: () => { one(); s.a = sec(38); s.press = 0; s.glass = 0; }, run: t => { s.press = t < 2 ? ease(seg(t, 1.1, 1.3)) : 1 - seg(t, 2, 2.4); s.apply(); } },
    { d: 5, text: tr('文字盤を透かすと、針と一緒に回るハート形の部品が見えます。'), cam: { y: 1, size: 25, tilt: -.3, yaw: .15 }, tags: [{ name: tr('ハート形の部品'), sub: tr('針と一体で回る'), at: v3(-3, -6, 1), dy: 46 }], enter: () => { one(); s.a = 0; s.press = 0; s.glass = 0; }, run: t => { s.glass = inout(seg(t, .2, 1.4)); s.a = sec(38 * inout(seg(t, 1.6, 4.4))); s.apply(); } },
    { d: 8, text: tr('ボタンにつながる平らな板が、ハートを上から押します。押された側が下がり、ハートがくるりと回ります。'), cam: { y: 2.4, size: 21, tilt: -.16, yaw: 0 }, tags: [{ name: tr('平らな板'), at: v3(3.5, 8, 1), dx: 26, dy: -28 }], enter: () => { one(); s.a = sec(38); s.press = 0; s.glass = 1; }, run: t => { s.press = seg(t, .8, 6.4); s.apply(); contact(s.press > .02 && s.press < 1 && Math.abs(topAt(s.a) - (7.6 + (topAt(0) - 7.6) * s.press)) < .12); } },
    { d: 4, text: tr('2つの山が板にぴたりと付く向きは、1つだけ。そこが針の0です。'), cam: { y: 1.4, size: 24, tilt: -.16, yaw: 0 }, tags: [{ name: tr('針は0'), at: v3(0, 11, 2.5), cls: 'hot', dx: 50 }], enter: () => { one(); s.a = 0; s.press = 1; s.glass = 1; }, run: t => { s.glass = 1 - .55 * inout(seg(t, 1.5, 3)); s.apply(); } },
    { d: 7, text: tr('だから、針がどこにあっても、押せば必ず0に戻ります。'), cam: { y: .5, size: 36, tilt: -.2, yaw: 0 }, enter: () => { dot.visible = false; const v = view.canvas.clientWidth / view.canvas.clientHeight > 1.35; S.forEach((x, i) => { x.g.visible = true; x.glass = .8; x.press = 0; x.a = sec([12, 27, 49][i]); const k = v ? .62 : .5; x.g.scale.setScalar(k); x.g.position.set(...(v ? [(i - 1) * 20.5, -.6, 0] : [[-8.6, 8, 0], [8.6, 8, 0], [0, -10, 0]][i])); }); }, run: t => { const r = t % 3.5; S.forEach((x, i) => { if (r < .1) x.a = sec([12, 27, 49][i] + (t > 3 ? [23, 8, -13][i] : 0)); x.press = r < 2.5 ? inout(seg(r, 1, 2.2)) : 1 - seg(r, 2.9, 3.3); x.apply(); }); } }
  ], { text: tr('針を指で好きな位置へ回して、「押す」で0に戻してみてください。'), cam: { y: 1.5, size: 34, tilt: -.2, yaw: 0 }, enter: () => { one(); s.a = sec(22); s.press = 0; s.glass = .75; dir = 0; }, run: d => { if (dir > 0) { s.press = Math.min(1, s.press + d * 1.6); if (s.press === 1) { dir = -1; buzz(20); sound.tick(0, .4); } } else if (dir < 0) { s.press = Math.max(0, s.press - d * 2.5); if (!s.press) dir = 0; } s.apply(); } });
  $('push').addEventListener('click', () => { if (!dir) dir = 1; });
  const ang = q => { const p = view.toPlane(q, 2.5); return p ? Math.atan2(p.x, p.y) : 0; };
  grabber(view, $('f-heart'), { down: q => { const p = view.toPlane(q, 2.5); if (dir || !p || Math.hypot(p.x, p.y) > 14) return false; hold = ang(q); s.a = hold; return true; }, move: q => { if (!dir) s.a = ang(q); }, up: () => { hold = null; } });
}

function kinds() {
  const NOTE = { 6: tr('1時間に21,600回。同じ設計の時計でも、年代が進んで5回から6回へ変わった例があります。'), 8: tr('1時間に28,800回。いまの腕時計で広く使われています。細かく刻むほど、腕の動きの影響を受けにくくなります。'), 10: tr('1時間に36,000回。1969年の自動巻きクロノグラフ、エル・プリメロが有名です。1/10秒まで測れます。') };
  let hz = 8; const mk = () => { const o = {}, g = new THREE.Group(); for (const id of ['escape', 'pallet', 'balance']) { o[id] = make(id); g.add(o[id]); } const w = new Works(o); w.amp = AMP; w.p = .3; w.lock(); return { g, w }; }, A = mk(), B = mk();
  const view = new View($('c-kinds'), { cam: { size: 15, tilt: -.5, yaw: .12 }, update: dt => { A.w.beat(dt * 5); if (B.w.beat(dt * hz)) sound.tick(1, .1); A.w.apply(); B.w.apply(); } });
  A.g.position.set(-13.4, 2.7, 0); B.g.position.set(-.4, 2.7, 0); view.to.size = view.cam.size = 14; view.root.add(A.g, B.g);
  const fit = () => { const a = view.canvas.clientWidth / view.canvas.clientHeight; view.to.size = a < 1 ? 27 : Math.max(14.5, 27 / a); }; fit(); addEventListener('resize', fit);
  const set = v => { hz = v; $('hz-note').textContent = NOTE[v]; $('hz-b').textContent = tr('1秒に{0}回', v); $('hz').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.hz === v)); }; $('hz').addEventListener('click', e => { const b = e.target.closest('button'); if (b) set(+b.dataset.hz); }); set(8);
}

soundButtons();
if (init()) { hero(); const rest = [spring, escape, heart, kinds], go = () => { const f = rest.shift(); if (f) { f(); setTimeout(go, 60); } }; setTimeout(go, 120); }
else $('hero-hint').textContent = tr('このブラウザでは3D表示(WebGL)を使えません。設定を確認するか、別のブラウザでお試しください。');
