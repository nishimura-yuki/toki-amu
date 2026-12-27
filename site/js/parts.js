// 部品の形。外部モデルは使わず、すべてここで生成する。
import { tr } from './i18n.js';
import * as THREE from '../vendor/three/three.module.js';
import { P, G, heartR, LIFT, CLICK_AT, clickAt, PULL, FULL, CLICK_SPRING } from './mech.js';
import { SPIRAL, THREAD, GAP, NAME, NAME_W, LINE, SPACE } from './mark.js';
import { ESC, gearOutline, escapeOutline, palletBody, stones, leverAt, CLICK } from './teeth.js';

const T = Math.PI * 2, D = Math.PI / 180, V = (x, y) => new THREE.Vector2(x, y);
const polar = (r, a, c = [0, 0]) => V(c[0] + r * Math.cos(a), c[1] + r * Math.sin(a));

/* ---- 素材 ---- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rep = 1, off = 0) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(rep, rep); t.offset.set(off, off); return t; };
function stripes() { // コート・ド・ジュネーブ（波模様の仕上げ）
  const [c, x] = canvas(256, 8), g = x.createLinearGradient(0, 0, 256, 0);
  for (const [p, v] of [[0, 150], [.12, 186], [.5, 226], [.86, 250], [.97, 255], [1, 150]]) g.addColorStop(p, `rgb(${v},${v},${v + 2 > 255 ? 255 : v + 2})`);
  x.fillStyle = g; x.fillRect(0, 0, 256, 8); const t = tex(c, .42); t.rotation = -.4; return t;
}
function perlage() { // ペルラージュ（うろこ状の丸い磨き）
  const [c, x] = canvas(512, 512); x.fillStyle = '#b9bcbe'; x.fillRect(0, 0, 512, 512);
  for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) for (const [ox, oy] of [[0, 0], [512, 0], [0, 512]]) {
    const cx = i * 64 + (j % 2 ? 32 : 0) + ox - (ox ? 512 : 0), cy = j * 64 + oy - (oy ? 512 : 0);
    if (x.createConicGradient) { const g = x.createConicGradient(.6, cx, cy); for (const [p, v] of [[0, 235], [.14, 160], [.3, 215], [.5, 245], [.64, 160], [.8, 210], [1, 235]]) g.addColorStop(p, `rgb(${v},${v},${v})`); x.fillStyle = g; }
    x.beginPath(); x.arc(cx, cy, 44, 0, T); x.fill(); x.strokeStyle = 'rgba(70,74,78,.35)'; x.lineWidth = 1.5; x.stroke();
  }
  return tex(c, .125);
}
let sunCanvas = null;
function sunray(R) { // 歯車の面の放射状の光沢
  if (!sunCanvas) { const [c, x] = canvas(512, 512); x.fillStyle = '#ddd'; x.fillRect(0, 0, 512, 512); if (x.createConicGradient) { const g = x.createConicGradient(.4, 256, 256); for (const [p, v] of [[0, 255], [.1, 190], [.22, 235], [.34, 175], [.5, 255], [.61, 190], [.74, 240], [.86, 175], [1, 255]]) g.addColorStop(p, `rgb(${v},${v},${v})`); x.fillStyle = g; x.fillRect(0, 0, 512, 512); } x.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 6; i < 256; i += 5) { x.beginPath(); x.arc(256, 256, i, 0, T); x.stroke(); } sunCanvas = c; }
  return tex(sunCanvas, 1 / (2 * R), .5);
}
const std = (color, metalness, roughness, x) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...x });
// 透かし表示用のガラス。ふち（面が斜めの所）ほど濃く見える
export function glassOf(color, lo, hi) {
  const m = std(color, .1, .12, { transparent: true, depthWrite: false, side: THREE.FrontSide, envMapIntensity: .55 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);\n diffuseColor.a = clamp(mix(${lo.toFixed(3)}, ${hi.toFixed(3)}, fr), 0.0, 1.0);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'glass' + lo + '/' + hi; return m;
}
export const M = {
  plate: std(0x74797d, .95, .4, { map: perlage() }), bridge: std(0x9a9fa4, .96, .34, { map: stripes() }), edge: std(0xa9afb5, 1, .34),
  brass: std(0xd29a3a, 1, .26), gilt: std(0xe2ab52, 1, .2), steel: std(0xc9ced6, 1, .18), dark: std(0x30353b, .85, .42),
  blue: std(0x1b3fbe, .95, .16), ruby: std(0xd3103f, .1, .06, { emissive: 0x5c0018 }),
  spring: std(0x5c82ff, .85, .24, { side: THREE.DoubleSide }), neck: std(0xdfe4ea, 1, .16, { side: THREE.DoubleSide }), main: std(0xc2cad6, 1, .2, { side: THREE.DoubleSide }),
  glass: std(0xffffff, 0, .03, { transparent: true, opacity: .09, depthWrite: false }), hole: std(0x15181b, .4, .7),
  shell: glassOf(0xbfd4ea, .045, .62)
};

/* ---- 基本形 ---- */
const add = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = mat !== M.glass; m.receiveShadow = mat !== M.glass; g.add(m); return m; };
// 透かし表示でガラスになる部分（板・ケース・文字盤）
const shell = (g, geo, mat) => { const m = add(g, geo, mat); m.userData.shell = true; return m; };
// 角度のゆるい面どうしの陰影をなめらかにつなぐ
function crease(geo, deg = 32) {
  const p = geo.attributes.position, n = p.count, fn = new Float32Array(n * 3), map = new Map(), key = new Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), lim = Math.cos(deg * D);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); c.sub(b); a.sub(b); c.cross(a).normalize(); for (let k = 0; k < 3; k++) { fn[(i + k) * 3] = c.x; fn[(i + k) * 3 + 1] = c.y; fn[(i + k) * 3 + 2] = c.z; } }
  for (let i = 0; i < n; i++) { const k = key[i] = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500); map.has(k) ? map.get(k).push(i) : map.set(k, [i]); }
  const nm = geo.attributes.normal;
  for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const X = fn[i * 3], Y = fn[i * 3 + 1], Z = fn[i * 3 + 2]; for (const j of map.get(key[i])) { const u = fn[j * 3], v = fn[j * 3 + 1], w = fn[j * 3 + 2]; if (u * X + v * Y + w * Z > lim) { x += u; y += v; z += w; } } const l = Math.hypot(x, y, z) || 1; nm.setXYZ(i, x / l, y / l, z / l); }
  return geo;
}
// 輪郭を等間隔に取り直し、角を丸める
function smooth(pts, r = .7) {
  const n = pts.length, o = [], step = .16; let carry = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], L = a.distanceTo(b); let d = carry; for (; d < L; d += step) o.push(a.clone().lerp(b, d / L)); carry = d - L; }
  let q = o; const k = Math.max(1, Math.round(r / step / 2));
  for (let t = 0; t < 3; t++) { const m = q.length; q = q.map((_, i) => { let x = 0, y = 0; for (let j = -k; j <= k; j++) { const v = q[(i + j + m) % m]; x += v.x; y += v.y; } return V(x / (2 * k + 1), y / (2 * k + 1)); }); }
  return q.filter((_, i) => i % 2 === 0);
}
function ext(pts, holes, z, h, bevel = 0) {
  const s = new THREE.Shape(pts); s.holes = holes.map(q => new THREE.Path(q));
  const g = new THREE.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, z + bevel); return bevel ? crease(g) : g;
}
const cyl = (r, z, h, x = 0, y = 0, seg = 32, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg).rotateX(Math.PI / 2).translate(x, y, z + h / 2);
const circle = (r, c = [0, 0], n = 40) => Array.from({ length: n }, (_, i) => polar(r, i / n * T, c));
const arc = (r, a0, a1, c = [0, 0], n = 24) => Array.from({ length: n + 1 }, (_, i) => polar(r, (a0 + (a1 - a0) * i / n) * D, c));
const ring = (ro, ri, z, h, b = 0) => ext(circle(ro, [0, 0], 96), [circle(ri, [0, 0], 96)], z, h, b);

const toothed = (...g) => gearOutline(...g).map(q => V(...q));
function spokes(n, ri, ro, bar) {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * T, A = bar / 2 / ro, B = bar / 2 / ri, s = T / n, o = [];
    for (let k = 0; k <= 12; k++) o.push(polar(ro, a + A + (s - 2 * A) * k / 12));
    for (let k = 8; k >= 0; k--) o.push(polar(ri, a + B + (s - 2 * B) * k / 8));
    return o;
  });
}
function wheel(g, [N, m, x], z, h, mat, n = 5) {
  const r = N * m / 2;
  add(g, ext(toothed(N, m, x), n ? spokes(n, r * .24, r - m * 3.4, r * .13) : [circle(r * .08)], z, h), [sun(mat, r), mat]);
}
const sun = (mat, R) => { const m = mat.clone(); m.map = sunray(R); return m; };
const pinion = (g, G, z, h) => add(g, ext(toothed(...G), [], z, h), M.steel);
function jewel(g, x, y, z, s = 1, r = .52) {
  add(g, cyl(r + .16, z, .06 * s, x, y), M.gilt); add(g, cyl(r, z, .11 * s, x, y), M.ruby);
  add(g, cyl(.15, z, .15 * s, x, y, 16), M.steel);
}
const square = r => [V(r, r), V(-r, r), V(-r, -r), V(r, -r)];
// 巻いた針金のばね。動く腕の側を返す。片方の足は板に留まっている
function hairpin(g, at, len, z, foot) {
  const p = new THREE.Group(); p.position.set(...at, 0); g.add(p); add(p, cyl(.13, z - .02, .42, 0, 0, 16), M.steel); add(p, ext(circle(.3), [circle(.17)], z, .3), M.neck);
  const bar = (q, L) => add(q, new THREE.BoxGeometry(L, .1, .12).translate(L / 2, 0, z + .15), M.neck), n = Math.hypot(...foot), leg = new THREE.Group(), arm = new THREE.Group(); leg.rotation.z = Math.atan2(foot[1], foot[0]); arm.name = 'hair'; p.add(leg, arm); bar(leg, n); add(leg, cyl(.12, z, .34, n, .14, 12), M.steel); bar(arm, len); return arm;
}

// 巻くときだけかみ合う、斜めの歯（キチ車とツヅミ車の向かい合う面）
function saw(r0, r1, z, h, flip = false, n = 10) {
  const o = [], q = (a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d), at = (r, a, y) => [r * Math.cos(a), r * Math.sin(a), y], S = 3;
  for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) {
    const a = (i + k / S) / n * T, b = (i + (k + 1) / S) / n * T, u = z + h * (1 - k / S), v = z + h * (1 - (k + 1) / S), e = flip ? z + h : z;
    q(at(r0, a, u), at(r1, a, u), at(r1, b, v), at(r0, b, v)); q(at(r1, a, e), at(r1, b, e), at(r1, b, v), at(r1, a, u)); q(at(r0, a, e), at(r0, b, e), at(r0, b, v), at(r0, a, u)); if (!k) q(at(r0, a, z), at(r1, a, z), at(r1, a, z + h), at(r0, a, z + h));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
function screw(g, x, y, z, r = .62, mat = M.blue) {
  add(g, cyl(r, z, .22, x, y, 24), mat);
  const b = new THREE.BoxGeometry(r * 1.75, .17, .05).rotateZ((x * 7 + y * 3) % 3).translate(x, y, z + .21); add(g, b, M.hole);
}
// 角を丸めた多角形。[x,y,r]のrが丸め半径
function rounded(pts) {
  const o = [], n = pts.length;
  pts.forEach((p, i) => {
    const r = p[2] || 0; if (!r) return o.push(V(p[0], p[1]));
    const c = V(p[0], p[1]), a = V(...pts[(i + n - 1) % n]), b = V(...pts[(i + 1) % n]);
    const A = c.clone().add(a.sub(c).clampLength(0, r)), B = c.clone().add(b.sub(c).clampLength(0, r));
    for (let k = 0; k <= 6; k++) { const t = k / 6; o.push(V((1 - t) ** 2 * A.x + 2 * t * (1 - t) * c.x + t * t * B.x, (1 - t) ** 2 * A.y + 2 * t * (1 - t) * c.y + t * t * B.y)); }
  });
  return o;
}
const sector = (ro, ri, a0, a1) => [...arc(ro, a0, a1), ...arc(ri, a1, a0)];
const xy = v => [v.x, v.y];

// 帯状のばね。shape(s)→[半径,角度]
function ribbon(n, z, h, mat, shape) {
  const pos = new Float32Array((n + 1) * 6), idx = [], geo = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
  m.userData.set = arg => {
    for (let i = 0; i <= n; i++) {
      const [r, a] = shape(i / n, arg), x = r * Math.cos(a), y = r * Math.sin(a), k = i * 6;
      pos[k] = pos[k + 3] = x; pos[k + 1] = pos[k + 4] = y; pos[k + 2] = z; pos[k + 5] = z + h;
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return m;
}

// スワンネックばね。白鳥の首の形で、先端がいつも緩急針を押している
function swan() {
  const c = new THREE.CatmullRomCurve3([[6.7, -2.55], [5.9, -3.0], [4.95, -2.98], [4.2, -2.45], [4.1, -1.65], [4.5, -1.0], [5.05, -.26]].map(p => new THREE.Vector3(...p, 0))), n = 60, z0 = 4.72, z1 = 4.95, pos = new Float32Array((n + 1) * 24), idx = [], geo = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const a = i * 8 + f * 2; idx.push(a, a + 8, a + 1, a + 1, a + 8, a + 9); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Mesh(geo, M.neck), P0 = c.getPoints(n), U = P0.map((_, i) => c.getTangent(i / n)); m.frustumCulled = false; m.castShadow = true;
  m.userData.set = dy => {
    for (let i = 0; i <= n; i++) { const s = i / n, w = .24 - .15 * s, x = P0[i].x, y = P0[i].y + dy * s * s * (1.6 - .6 * s), nx = -U[i].y * w, ny = U[i].x * w, C = [[x + nx, y + ny, z0], [x + nx, y + ny, z1], [x - nx, y - ny, z1], [x - nx, y - ny, z0]]; for (let f = 0; f < 4; f++) { pos.set(C[f], i * 24 + f * 6); pos.set(C[(f + 1) % 4], i * 24 + f * 6 + 3); } }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  }; return m;
}
const COCK = -12.3 * D, STUD = 101;

/* ---- 部品 ---- */
const B = P.balance, axisE = 60 * D;
const alongX = g => { const t = new THREE.Group(); t.rotation.y = Math.PI / 2; g.add(t); return t; };

export const build = {
  plate(g) {
    shell(g, ext(circle(16.6, [0, 0], 180), [circle(.35), circle(.3, P.fourth), circle(.92, P.setting), [V(-10.62, 2.62), V(-9.4, 2.62), V(-9.4, -2.62), V(-10.62, -2.62)]], -1.6, 1.6, .16), [M.plate, M.edge]);
    const t = alongX(g); t.position.z = 1.4; // 巻真の軸受2つと、キチ車・ツヅミ車が収まる受け（局所のxは下向き）
    add(t, ext([V(-.8, .8), V(-.8, -.8), V(1.4, -.8), V(1.4, .8)], [circle(.42)], -16.2, 1.8, .06), M.edge);
    add(t, ext([V(-.35, .32), V(.55, .32), V(.55, -1.45), V(1.4, -1.45), V(1.4, -1.9), V(-.35, -1.9)], [circle(.21)], -7.9, .35), M.edge);
    add(t, ext(sector(2.6, 2.46, -62, 62), [], -10.5, .8), M.edge);
    add(t, ext([...arc(.86, -70, 17), V(1.4, .25), V(1.4, -.95), V(.29, -.95)], [], -9.3, .5), M.edge);
    for (const k of ['third', 'escape', 'pallet']) jewel(g, ...P[k], 0);
    jewel(g, ...P.balance, 0, 1, .8);
    for (const a of [20, 100, 200, 262, 318]) add(g, cyl(.45, -.02, .05, 15.4 * Math.cos(a * D), 15.4 * Math.sin(a * D), 20), M.hole);
  },
  barrel(g, open) {
    add(g, ext(toothed(...G.barrel), [circle(.8)], .4, .3), [sun(M.gilt, 7), M.gilt]);
    add(g, ring(6.6, 6.35, .68, 1.02), M.gilt);
    // 香箱真：ゼンマイの内端を引っかけ、上の四角い部分に角穴車がはまる。箱とは別に回る
    const arbor = new THREE.Group(); g.add(arbor); add(arbor, cyl(.75, .2, 1.9), M.steel); add(arbor, cyl(.62, 2.1, 1.36), M.steel); add(arbor, ext(square(.6), [], 3.42, .42, .03), M.steel); add(arbor, new THREE.BoxGeometry(.3, .16, .7).translate(.82, 0, 1.15), M.steel);
    let main = null; if (!open) { main = new THREE.Group(); build.mainspring(main); g.add(main); shell(g, ext(circle(6.36, [0, 0], 72), [circle(.95)], 1.62, .1), [sun(M.gilt, 6.4), M.gilt]); add(g, ring(3.6, 3.45, 1.7, .04), M.brass); }
    let was = [9, 9]; g.userData.wind = (w, a) => { if (Math.abs(w - was[0]) < 1e-4 && Math.abs(a - was[1]) < 1e-3) return; was = [w, a]; arbor.rotation.z = a; main?.userData.set({ w, a: a + FULL * w }); }; g.userData.wind(0, 0);
  },
  mainspring(g) { // 0:ほどけた状態 → 1:巻き上がった状態
    const lp = (a, b, t) => a + (b - a) * t;
    const s = ribbon(420, .75, .8, M.main, (s, { w, a }) => {
      const loose = s < .12 ? lp(.8, 4.3, s / .12) : lp(4.3, 6.3, (s - .12) / .88);
      const tight = s < .88 ? lp(.8, 4.2, s / .88) : lp(4.2, 6.3, (s - .88) / .12);
      return [lp(loose, tight, w), a - T * (5 + 4 * w) * (1 - s)];
    });
    s.castShadow = true; g.add(s); s.castShadow = false; g.userData.set = s.userData.set; s.userData.set({ w: 0, a: 0 });
  },
  center(g) { pinion(g, G.centerP, .35, .75); wheel(g, G.center, 1.9, .2, M.gilt); add(g, cyl(.4, .2, 2.1), M.steel); add(g, cyl(.24, -3.95, 6.6), M.steel); },
  third(g) { wheel(g, G.third, .8, .2, M.gilt); pinion(g, G.thirdP, 1.65, .65); add(g, cyl(.18, .05, 2.6), M.steel); },
  fourth(g) { pinion(g, G.fourthP, .55, .65); wheel(g, G.fourth, 1.3, .2, M.gilt); add(g, cyl(.16, -3.5, 6.1), M.steel); },
  escape(g) { add(g, ext(escapeOutline().map(q => V(...q)), spokes(4, .5, 1.36, .26), .7, .2), M.steel); pinion(g, G.escapeP, 1.05, .65); add(g, cyl(.13, .05, 2.6), M.steel); },
  pallet(g) { // 局所座標は+yがテンプ側。最後に60度の向きへ回す
    const q = new THREE.Group(); q.rotation.z = axisE - Math.PI / 2; g.add(q);
    add(q, ext(palletBody().map(v => V(...v)), [], .72, .2), M.steel);
    for (const s of stones(leverAt(LIFT))) add(q, ext(s.map(v => V(...v)), [], .66, .32), M.ruby);
    add(g, cyl(.13, .05, 1.6), M.steel);
  },
  palletBridge(g) {
    const q = new THREE.Group(); q.rotation.z = -30 * D; g.add(q);
    shell(q, ext(rounded([[-.75, -.75, .6], [-.75, .75, .6], [3.3, .85, .6], [3.3, -.85, .6]]), [], 1.32, .36, .08), [M.bridge, M.edge]);
    shell(q, cyl(.72, 0, 1.34, 2.55, 0), M.edge); jewel(q, 0, 0, 1.66, 1, .36); screw(q, 2.55, 0, 1.66, .45);
  },
  balance(g) {
    add(g, ext(circle(4.8, [0, 0], 96), spokes(3, .75, 4.25, .5), 2.7, .4, .05), M.gilt);
    for (let i = 0; i < 12; i++) { const a = (i * 30 + 15) * D; add(g, cyl(.2, 3.08, .08, 4.53 * Math.cos(a), 4.53 * Math.sin(a), 14), M.steel); }
    add(g, cyl(.2, .1, 3.9), M.steel); add(g, cyl(.95, 1.05, .15), M.steel).name = 'roller'; add(g, cyl(.45, 3.1, .4), M.gilt);
    add(g, cyl(ESC.pinR, .7, .4, ...xy(polar(ESC.pin, 240 * D)), 32), M.ruby); // 振り石。アンクルの先の溝に入る
    // ひげゼンマイ：外端は固定、内端だけが天輪と回る
    const still = new THREE.Group(); still.name = 'hair'; g.add(still);
    const s = ribbon(420, 3.22, .2, M.spring, (s, b) => [.45 + 2.3 * s, T * 11 * s + b * (1 - s) + COCK + STUD * D]);
    still.add(s); s.userData.set(0);
    g.userData.spring = b => { still.rotation.z = -b; s.userData.set(b); };
  },
  balanceCock(g) { // 局所座標は+xが外周(土台)側、原点がテンプの軸
    const q = new THREE.Group(); q.rotation.z = COCK; g.add(q); const R = Math.hypot(...B), rim = (a, r = 16.2) => V(r * Math.cos(a * D) - R, r * Math.sin(a * D)), at = (r, a) => xy(polar(r, a * D));
    // 輪の頭、まっすぐ広がる腕、外周に沿って伸びる張り出し
    const top = [...arc(2.1, 68, 290), V(2.2, -2.35), V(4.0, -3.15), rim(-16, 12.95), rim(-21, 13.05), rim(-26, 13.3), rim(-31, 13.9), rim(-34.5, 14.8), rim(-34, 15.7), ...[-30, -24, -18, -12, -6, 0, 6, 11.5].map(a => rim(a)), V(7.6, 3.25), V(4.6, 2.85), V(2.2, 2.3)];
    shell(q, ext(smooth(top, .5), [circle(1.12)], 3.75, .8, .16), [M.bridge, M.edge]);
    shell(q, ext(smooth([...[-14, -7, 0, 6, 10].map(a => rim(a, 16)), V(5.6, 2.6), V(5.45, 0), V(5.6, -3.4)], .5), [], 0, 3.78, .02), M.edge);
    // 耐震装置：軸を受けるルビーを、竪琴形の細いばねが押さえる
    add(q, ring(1.1, .82, 4.3, .5, .05), M.gilt); add(q, cyl(.82, 4.25, .4), M.steel); add(q, cyl(.56, 4.6, .16, 0, 0, 32, .44), M.ruby); add(q, ring(.8, .7, 4.72, .06), M.neck);
    for (const y of [-.24, .24]) add(q, new THREE.BoxGeometry(1.36, .07, .06).translate(0, y, 4.79), M.neck);
    // ひげ持ち：ひげゼンマイの外端を留める
    add(q, ext(sector(1.92, 1.56, 122, 438), [], 4.55, .16, .03), M.steel); add(q, ext([V(...at(1.7, 109)), V(...at(3.0, 105)), V(...at(3.0, 97)), V(...at(1.7, 93))], [], 4.55, .16, .03), M.steel); add(q, cyl(.17, 3.15, 1.5, ...at(2.75, STUD), 14), M.steel);
    add(q, ring(1.06, .84, 4.5, .08), M.dark); screw(q, 7.35, 1.6, 4.53, .84); for (const p of [[6.7, 2.75], [7.9, -1.0]]) add(q, cyl(.26, 4.5, .08, ...p, 20), M.steel);
    const cut = (x, y, w, h, r) => add(q, new THREE.BoxGeometry(w, h, .03).rotateZ(r).translate(x, y, 4.56), M.hole); // 目盛りと + −
    for (let k = -3; k <= 3; k++) { const a = k * 3.2 * D; cut(5.85 * Math.cos(a), 5.85 * Math.sin(a), k ? .34 : .56, .07, a); }
    cut(5.95, 1.62, .46, .09, 0); cut(5.95, 1.62, .09, .46, 0); cut(5.95, -1.4, .09, .46, 0);
    const index = new THREE.Group(); q.add(index); // 緩急針
    add(index, ext(rounded([...arc(1.5, 14, 346).map(xy), [2.4, -.2, .3], [5.4, -.06], [5.4, .06], [2.4, .2, .3]]), [circle(1.18)], 4.76, .16, .03), M.steel);
    add(index, ext([V(...at(1.35, 88)), V(...at(2.98, 80)), V(...at(2.98, 74)), V(...at(1.35, 64))], [], 4.76, .16, .03), M.steel);
    for (const r of [2.6, 2.84]) add(index, cyl(.05, 3.15, 1.62, ...at(r, 77), 10), M.gilt); // ひげ棒
    const neck = swan(); q.add(neck); add(q, ext(rounded([[6.45, -1.95, .3], [6.45, -3.05, .3], [8.2, -3.2, .4], [8.2, -1.8, .4]]), [], 4.55, .36, .04), M.steel); screw(q, 7.45, -2.5, 4.9, .46);
    add(q, new THREE.BoxGeometry(.62, .46, .56).translate(5.0, 1.42, 4.8), M.steel);
    const micro = new THREE.Group(); q.add(micro); micro.position.set(5.0, 0, 4.85); add(micro, new THREE.CylinderGeometry(.1, .1, 2, 14).translate(0, 1.2, 0), M.steel); add(micro, new THREE.CylinderGeometry(.29, .29, .4, 28).translate(0, 2.22, 0), M.blue); add(micro, new THREE.BoxGeometry(.54, .06, .09).translate(0, 2.42, 0), M.hole);
    g.userData.regulate = a => { index.rotation.z = a; const y = 5 * Math.tan(a); micro.position.y = y; micro.rotation.y = a * 40; neck.userData.set(y); }; g.userData.regulate(0);
  },
  barrelBridge(g) {
    const pts = [...arc(16.4, 33, 168, [0, 0], 48), ...rounded([[-9, 3.4, .8], [-9, -1.6, .8], [-6.8, -2.6, 1.2], [-3.5, -1.5, 1.5], [0, -1.7, 1.2]]), ...arc(5.6, 184, 66, B, 20)];
    shell(g, ext(smooth(pts, .9), [circle(.8, P.barrel)], 2.4, 1, .18), [M.bridge, M.edge]); add(g, ext(circle(.95, P.barrel), [circle(.66, P.barrel)], 2.44, .97, .02), M.gilt); add(g, cyl(.8, 3.38, .12, ...P.crownWheel), M.steel);
    for (const [a, b] of [[36, 72], [158, 167]]) shell(g, ext(smooth(sector(16.1, 14.8, a, b), .4), [], 0, 2.42, .02), M.edge);
    jewel(g, 0, 0, 3.38, 1, .6);
    for (const a of [45, 100, 162]) screw(g, 15 * Math.cos(a * D), 15 * Math.sin(a * D), 3.38, .8);
  },
  trainBridge(g) {
    const pts = [...arc(16.4, 206, 309, [0, 0], 36), ...arc(5.25, 292, 214, B, 18), ...rounded([[.6, -5.4, 1.2], [-2, -3.4, 1], [-5, -3.1, 1.4]])];
    shell(g, ext(smooth(pts, .9), [], 2.4, 1, .18), [M.bridge, M.edge]);
    shell(g, ext(smooth(sector(16.1, 13.6, 213, 303), .6), [], 0, 2.42, .02), M.edge);
    for (const k of ['third', 'fourth']) jewel(g, ...P[k], 3.38);
    jewel(g, ...P.escape, 3.38, 1, .42);
    for (const a of [216, 262, 300]) screw(g, 14.9 * Math.cos(a * D), 14.9 * Math.sin(a * D), 3.38, .8);
  },
  windPinion(g) { const t = alongX(g); add(t, ext(toothed(...G.windPinion), [circle(.5)], -.4, .7), M.steel); add(t, saw(.5, .8, .3, .25), M.neck); },
  clutch(g) { // 巻真の四角い部分にはまり、軸に沿って滑る
    const t = alongX(g), sq = [V(.31, .31), V(-.31, .31), V(-.31, -.31), V(.31, -.31)];
    add(t, saw(.46, .8, -1.05, .25, true), M.neck); add(t, ext(circle(.8), [sq], -.8, .15), M.steel); add(t, ext(circle(.45), [sq], -.65, .4), M.steel); add(t, ext(toothed(12, .115), [sq], -.25, .35), M.steel);
  },
  stem(g) { // 外側から：リューズのねじ、オシドリの入る溝、キチ車が空回りする丸い部分、四角い部分、細い先端
    const t = alongX(g); add(t, cyl(.4, -6.6, 7.18), M.steel); add(t, cyl(.26, .58, .24), M.steel); add(t, cyl(.55, .5, .1), M.steel); add(t, cyl(.55, .82, .1), M.steel); add(t, cyl(.47, .9, 3.1), M.steel);
    add(t, ext([V(.3, .3), V(-.3, .3), V(-.3, -.3), V(.3, -.3)], [], 4, 1.7, .02), M.steel); add(t, cyl(.2, 5.7, .8), M.steel);
  },
  setting(g) { // 小鉄車：引いたときだけツヅミ車とかみ合い、日の裏車を回す
    add(g, cyl(.78, .05, .22), M.steel); for (let i = 0; i < 12; i++) add(g, new THREE.BoxGeometry(.2, .13, .47).translate(.68, 0, .49).rotateZ(i * T / 12), M.steel);
    add(g, cyl(.2, -2.1, 2.2), M.steel); add(g, ring(.9, .22, -1.55, 1.5), M.brass); wheel(g, G.setting, -2.05, .2, M.gilt, 5);
  },
  keyless(g) { // オシドリ → カンヌキ → 秒針を止めるレバー。押し合う順に並ぶ
    const mats = {}, bar = (c, pts, w, name) => { const q = new THREE.Group(), mat = mats[name] ??= Object.assign(M.steel.clone(), { emissive: new THREE.Color(0xffb45a), emissiveIntensity: 0 }); q.name = name; q.position.set(...c, 0); g.add(q); for (let i = 1; i < pts.length; i++) { const a = V(pts[i - 1][0] - c[0], pts[i - 1][1] - c[1]), b = V(pts[i][0] - c[0], pts[i][1] - c[1]), n = b.clone().sub(a).normalize().multiplyScalar(w), m = V(-n.y, n.x), th = Math.atan2(n.y, n.x) / D; add(q, ext([...arc(w, th + 90, th + 270, [a.x, a.y], 10), ...arc(w, th - 90, th + 90, [b.x, b.y], 10)], [], .04, .29), mat); } return q; };
    const O = PULL.osh, Y = PULL.yoke, H = PULL.hack;
    const osh = bar(O, [[-12.9, 0], O, [-10.64, 3.72]], .2, 'osh'); screw(osh, 0, 0, .33, .5); add(osh, cyl(.1, .3, .92, 0, -O[1], 14), M.steel);
    const yoke = bar(Y, [[-9.15, .58], Y, [-10.7, 3.3]], .2, 'yoke'), arm = bar(Y, [Y, [-7.9, 3.55]], .2, 'yoke'); add(yoke, cyl(.12, .3, 1.2, 0, .58 - Y[1], 14), M.steel); add(yoke, cyl(.34, .3, .08), M.dark);
    const hack = bar(H, [[-7.95, 3.98], H, [5.25, 3.36]], .2, 'hack'); add(hack, cyl(.3, .3, .08), M.dark); add(hack, cyl(.16, .3, 2.75, 5.25 - H[0], 3.36 - H[1], 16), M.steel);
    const at = [-11.75, 1.9], hair = hairpin(g, at, 1.82, .06, [-.9, -.75]); hair.parent.name = 'yokeSpring'; g.userData.light = (k, v) => { for (const i in mats) mats[i].emissiveIntensity = i === k ? v : 0; }; // カンヌキばね：カンヌキを、いつも巻く側へ押し戻す
    g.userData.set = (p, y = p) => { osh.rotation.z = -.147 * p; const r = .2226 * y; yoke.rotation.z = arm.rotation.z = r; hack.rotation.z = -.0384 * y; const x = -10.7 - Y[0], z = 3.3 - Y[1], dx = Y[0] + x * Math.cos(r) - z * Math.sin(r) - at[0], dy = Y[1] + x * Math.sin(r) + z * Math.cos(r) - at[1]; hair.rotation.z = Math.atan2(dy, dx) - Math.asin(.26 / Math.hypot(dx, dy)); };
  },
  crownWheel(g) { add(g, ext(toothed(...G.crownWheel), [], 3.5, .32, .03), [sun(M.steel, 2.8), M.steel]); add(g, ring(1.5, 1.38, 3.81, .03), M.dark); const q = new THREE.Group(); q.name = 'still'; g.add(q); screw(q, 0, 0, 3.82, .9); },
  ratchet(g) { add(g, ext(toothed(...G.ratchet), [square(.62)], 3.5, .32, .03), [sun(M.steel, 4.8), M.steel]); add(g, ring(3.6, 3.48, 3.81, .03), M.dark); screw(g, 0, 0, 3.84, .42); },
  click(g) {
    const q = new THREE.Group(); q.name = 'pawl'; q.rotation.z = clickAt(0); g.add(q); add(q, ext(CLICK.map(v => V(...v)), [], 3.45, .34, .03), M.steel); screw(q, 0, 0, 3.78, .42);
    hairpin(g, CLICK_SPRING, 2.02, 3.42, [-1.1, -.9]);
  },
  cannon(g) { pinion(g, G.cannon, -2.35, .65); add(g, cyl(.42, -3.95, 1.7), M.steel); },
  minuteWheel(g) { wheel(g, G.minuteW, -2.05, .2, M.gilt, 4); pinion(g, G.minuteP, -2.62, .6); },
  hourWheel(g) { wheel(g, G.hour, -2.6, .2, M.gilt, 0); add(g, ext(circle(.68), [circle(.46)], -3.55, 1), M.gilt); },
  dial(g) {
    shell(g, ext(circle(16.5, [0, 0], 96), [circle(.75), circle(.3, P.fourth)], -3.05, .25), M.edge);
    const f = new THREE.ShapeGeometry(Object.assign(new THREE.Shape(circle(16.45, [0, 0], 96)), { holes: [new THREE.Path(circle(.75)), new THREE.Path(circle(.3, [0, -8]))] }));
    const uv = f.attributes.uv, q = f.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, q.getX(i) / 33 + .5, q.getY(i) / 33 + .5);
    f.rotateY(Math.PI).translate(0, 0, -3.07);
    shell(g, f, std(0xffffff, .05, .5, { map: dialTexture() }));
  },
  hourHand(g) { hand(g, 8.2, .85, -3.55, .5); },
  minuteHand(g) { hand(g, 13, .62, -3.85, .5); },
  secondHand(g) { add(g, ext(rounded([[-.1, -1.1], [.1, -1.1], [.05, 2.7], [-.05, 2.7]]), [], -3.4, .08), M.blue); add(g, cyl(.32, -3.45, .16), M.blue); },
  case(g) {
    const pr = [[17, -3.1], [17, 4.4], [18.6, 4.4], [19.7, 2.6], [19.9, 0], [19.4, -2.8], [18.4, -4.6], [16.9, -4.9], [16.2, -3.9], [16.3, -3.1], [17, -3.1]].map(p => V(...p));
    shell(g, new THREE.LatheGeometry(pr, 96).rotateX(Math.PI / 2), std(0xd5d9de, 1, .16, { side: THREE.DoubleSide }));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) shell(g, ext(rounded([[sx * 9.2, sy * 16.4, .5], [sx * 12.6, sy * 14.2, .5], [sx * 12.3, sy * 23, 1], [sx * 9.7, sy * 23.4, 1]]), [], -1.9, 4.2, .35), M.steel);
    add(g, new THREE.SphereGeometry(42, 48, 10, 0, T, 0, .398).rotateX(-Math.PI / 2).translate(0, 0, 34), M.glass);
  },
  caseback(g) { shell(g, ring(18.3, 14.6, 4.45, 1.05, .15), M.edge); add(g, cyl(14.7, 5.25, .12, 0, 0, 72), M.glass); for (let i = 0; i < 6; i++) screw(g, 16.5 * Math.cos(i * T / 6), 16.5 * Math.sin(i * T / 6), 5.45, .55, M.steel); },
  crown(g) { const t = alongX(g); add(t, ext(toothed(30, .19), [], -1.5, 2.5, .12), M.steel); add(t, cyl(1.3, .9, .7), M.steel); },
  heart(g) {
    const pts = Array.from({ length: 360 }, (_, i) => { const a = (i / 360 - .5) * T; return polar(heartR(a), a + Math.PI / 2); });
    add(g, ext(pts, [circle(.6)], 0, .7, .14), [sun(M.gilt, 6.6), M.edge]); add(g, cyl(.95, .1, .75), M.steel); add(g, cyl(.42, -.6, 3.2), M.steel);
  }
};
function hand(g, L, w, z, tail) {
  add(g, ext(rounded([[-.3, 0], [-w * .8, L * .3, .5], [-.07, L], [.07, L], [w * .8, L * .3, .5], [.3, 0], [.25, -tail - .9, .2], [-.25, -tail - .9, .2]]), [], z, .14, .03), M.blue);
  add(g, cyl(.72, z - .05, .24), M.blue);
}
function dialTexture() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), u = S / 33;
  x.fillStyle = '#eef0ec'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2);
  const tick = (cx, cy, r0, r1, a, w, col) => { x.strokeStyle = col; x.lineWidth = w * u; x.beginPath(); x.moveTo(cx + Math.sin(a) * r0 * u, cy - Math.cos(a) * r0 * u); x.lineTo(cx + Math.sin(a) * r1 * u, cy - Math.cos(a) * r1 * u); x.stroke(); };
  for (let i = 0; i < 60; i++) tick(0, 0, 14.4, i % 5 ? 15.1 : 15.4, i * 6 * D, i % 5 ? .07 : .16, '#23272b');
  x.fillStyle = '#1d2125'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `500 ${2.5 * u}px "Avenir Next","Helvetica Neue",Arial,sans-serif`;
  for (let h = 1; h <= 12; h++) if (h < 5 || h > 7) x.fillText(h, Math.sin(h * 30 * D) * 12.3 * u, -Math.cos(h * 30 * D) * 12.3 * u);
  // 12時側のロゴ
  const draw = (d, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.stroke(new Path2D(d)); }, m = 4.6 * u / 100, n = 6.4 * u / NAME_W;
  x.save(); x.translate(-50 * m, -8.1 * u - 50 * m); x.scale(m, m); draw(SPIRAL, '#1d2125', LINE); draw(GAP, '#eef0ec', LINE + 2 * SPACE); draw(THREAD, '#2f55d4', LINE); x.restore();
  x.save(); x.translate(-3.2 * u, -4.3 * u - 40 * n); x.scale(n, n); x.fill(new Path2D(NAME)); x.restore();
  const cy = 8 * u; x.fillStyle = '#e1e4df'; x.beginPath(); x.arc(0, cy, 4 * u, 0, T); x.fill();
  for (let i = 0; i < 12; i++) tick(0, cy, 3.2, 3.8, i * 30 * D, i % 3 ? .06 : .13, '#23272b');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export const WHEELS = ['barrel', 'center', 'third', 'fourth', 'escape', 'cannon', 'minuteWheel', 'hourWheel', 'ratchet', 'crownWheel', 'pallet', 'balance', 'crown', 'stem', 'windPinion', 'clutch', 'setting'];
const proto = {};
export function make(id, arg) {
  let g; const k = id + (arg ? '+' : '');
  if (id === 'balance' || id === 'mainspring' || id === 'balanceCock' || id === 'keyless' || id === 'barrel') { g = new THREE.Group(); build[id](g, arg); }
  else { if (!proto[k]) build[id](proto[k] = new THREE.Group(), arg); g = proto[k].clone(true); }
  g.name = id; const s = SPOT[id] || P[id] || [0, 0]; g.position.set(s[0], s[1], s[2] || 0);
  if (WHEELS.includes(id)) { // 光らせるため、素材を部品ごとに分ける
    const own = new Map(), dup = m => { if (m === M.ruby || m === M.hole) return m; if (!own.has(m)) { const c = m.clone(); c.emissive = new THREE.Color(0xff8a1f); c.emissiveIntensity = 0; own.set(m, c); } return own.get(m); };
    g.traverse(m => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(dup) : dup(m.material); }); g.userData.glow = v => own.forEach(m => { m.emissiveIntensity = v; });
  }
  return g;
}
export function setGlass(g, on) { g.traverse(m => { if (!m.isMesh || !m.userData.shell) return; m.userData.solid ??= m.material; m.material = on ? M.shell : m.userData.solid; m.castShadow = !on; m.renderOrder = on ? 3 : 0; }); g.userData.isGlass = on; }
// 取り付け位置に浮かぶ光の立体像。power: 0..1で明るさ、flash: はまった瞬間の光
export function ghostOf(ids) {
  const u = { t: { value: 0 }, k: { value: .5 }, f: { value: 0 }, c: { value: new THREE.Color(0x8fb8ff) }, w: { value: new THREE.Color(0xffd9a0) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending,
    vertexShader: 'varying vec3 n,v;varying vec2 q;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;q=(modelMatrix*vec4(position,1.)).xy;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float t,k,f;uniform vec3 c,w;varying vec3 n,v;varying vec2 q;void main(){float r=pow(1.-abs(dot(normalize(n),normalize(v))),1.4);float s=fract((q.x*.5+q.y)*.045-t*.42);float band=smoothstep(.0,.12,s)*smoothstep(.3,.12,s);float a=min(.95,(.5+r*.6+band*.4)*(.5+k*1.1)+f*(.3+r));gl_FragColor=vec4(mix(c,w,clamp(k*k*.75+f,0.,1.))*(1.+band*.5),a);\n#include <colorspace_fragment>\n}' });
  const g = new THREE.Group(); for (const id of [].concat(ids)) { const x = make(id); x.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; o.renderOrder = 6; } }); g.add(x); }
  const box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3()), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), transparent: true, depthTest: false, depthWrite: false }));
  box.getCenter(halo.position); halo.scale.setScalar(Math.max(8, Math.max(sz.x, sz.y) * 1.8)); halo.renderOrder = 5; g.add(halo); g.userData.u = u; g.userData.halo = halo.material; g.userData.size = Math.max(sz.x, sz.y); return g;
}
let halo = null;
function haloTex() { if (halo) return halo; const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(170,200,255,.95)'); g.addColorStop(.35, 'rgba(120,165,255,.45)'); g.addColorStop(1, 'rgba(90,140,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); halo = new THREE.CanvasTexture(c); halo.colorSpace = THREE.SRGBColorSpace; return halo; }
// 最初から地板に付いているレバー類。タップすると説明が出る
const SIDE = tr('実物の多くでは文字盤側にありますが、動きが見えるよう、こちら側に置きました。');
export const LEVERS = {
  osh: [tr('オシドリ'), tr('リューズを引くと傾き、カンヌキを押すレバーです。巻真の溝にはまり、抜け止めも兼ねます。') + SIDE],
  yoke: [tr('カンヌキ'), tr('ツヅミ車の溝に入ったレバーです。押されると、ツヅミ車を小鉄車の側へ滑らせます。') + SIDE],
  yokeSpring: [tr('カンヌキばね'), tr('カンヌキを、いつも巻き上げる側へ押し戻しているばねです。') + SIDE],
  hack: [tr('秒針を止めるレバー'), tr('リューズを引くとテンプの縁に触れて、時計を止めます。付いていない時計もあります。') + SIDE]
};
export const SPOT = {
  windPinion: [-10.05, 0, 1.4], clutch: [-8.7, 0, 1.4], stem: [-13.6, 0, 1.4], crown: [-21.4, 0, 1.4],
  palletBridge: P.pallet, balanceCock: P.balance, barrelBridge: [0, 0], trainBridge: [0, 0], ratchet: P.barrel, mainspring: P.barrel,
  click: CLICK_AT, cannon: [0, 0], hourWheel: [0, 0], secondHand: P.fourth
};

/* ---- 組み立ての情報。needs: 先に必要な部品と、その理由 ---- */
const all = why => ids => Object.fromEntries(ids.map(i => [i, why]));
export const PARTS = [
  { id: 'windPinion', name: tr('キチ車'), role: tr('地板のくぼみに収まります。ツヅミ車に押されて回り、丸穴車へ直角に力を渡します。') },
  { id: 'clutch', name: tr('ツヅミ車'), role: tr('斜めの歯でキチ車を押す歯車です。リューズを引くと内側へ滑り、針を回す側へ切り替わります。') },
  { id: 'stem', name: tr('巻真'), role: tr('リューズの軸です。四角い部分がツヅミ車を回します。横に並ぶレバーをタップすると、名前と役割が出ます。'), axis: 'x', needs: all(tr('巻真は2つの歯車の穴に通します。先にキチ車とツヅミ車を。'))(['windPinion', 'clutch']) },
  { id: 'barrel', name: tr('香箱車(一番車)'), role: tr('ゼンマイが入った箱です。巻くと中の軸だけが回って締まり、ほどける力で箱が回ります。') },
  { id: 'escape', name: tr('ガンギ車'), role: tr('歯は15枚。アンクルに止められては、半歯ずつ進みます。') },
  { id: 'third', name: tr('三番車'), role: tr('二番車の回転を速めて四番車へ渡します。') },
  { id: 'fourth', name: tr('四番車'), role: tr('1分で1回転します。軸の先に秒針が付きます。'), needs: { ...all(tr('四番車の下に歯がもぐります。先に三番車を。'))(['third']), ...all(tr('四番車が上にかぶさります。先にガンギ車を。'))(['escape']) } },
  { id: 'center', name: tr('二番車'), role: tr('1時間で1回転します。軸の先に分針が付きます。'), needs: all(tr('二番車は、ほかの歯車の上にかぶさります。先に香箱車・三番車・四番車を。'))(['barrel', 'third', 'fourth']) },
  { id: 'barrelBridge', name: tr('香箱受'), role: tr('香箱車と二番車の軸を、上から支える板です。'), needs: all(tr('この板をのせると下に手が届きません。先に香箱車・二番車・巻真を。'))(['barrel', 'center', 'stem']) },
  { id: 'trainBridge', name: tr('輪列受'), role: tr('三番車・四番車・ガンギ車の軸を支えます。赤い石は軸受けのルビーです。'), needs: all(tr('支える歯車がまだそろっていません。三番車・四番車・ガンギ車を先に。'))(['third', 'fourth', 'escape', 'center']) },
  { id: 'crownWheel', name: tr('丸穴車'), role: tr('キチ車から受けた力を、角穴車へ渡します。'), needs: all(tr('丸穴車は香箱受の上に付きます。'))(['barrelBridge']) },
  { id: 'ratchet', name: tr('角穴車'), role: tr('四角い穴が香箱の軸にはまり、軸を回してゼンマイを締めます。'), needs: all(tr('角穴車は香箱受の上に付きます。'))(['barrelBridge']) },
  { id: 'click', name: tr('コハゼ'), role: tr('ばねで歯に押し付けられた爪です。戻ろうとする角穴車を受け止めます。巻くときのチリチリという音の正体です。'), needs: all(tr('かみ合う相手の角穴車を先に。'))(['ratchet']) },
  { id: 'pallet', name: tr('アンクル'), role: tr('2つの赤い爪石で、ガンギ車を止めては放します。'), needs: all(tr('先に輪列受で歯車を支えてください。'))(['trainBridge']) },
  { id: 'palletBridge', name: tr('アンクル受'), role: tr('アンクルの軸を上から支えます。'), needs: all(tr('支える相手のアンクルを先に。'))(['pallet']) },
  { id: 'balanceCock', name: tr('テンプ'), role: tr('往復して時を刻む、時計の心臓です。ひげゼンマイの端が受(支える板)に留まっているので、受と一緒に取り付けます。'), needs: all(tr('テンプが上にかぶさります。先にアンクル受を。'))(['palletBridge']) },
  { id: 'cannon', name: tr('筒カナ'), role: tr('二番車の軸にはまり、分針を運びます。'), back: true, needs: all(tr('筒カナは二番車の軸にはめます。'))(['center']) },
  { id: 'minuteWheel', name: tr('日の裏車'), role: tr('分針の動きを12分の1に落とす、中継ぎの歯車です。'), back: true },
  { id: 'setting', name: tr('小鉄車'), role: tr('時刻合わせだけに使う歯車です。リューズを引くとツヅミ車とかみ合い、日の裏車へ力を渡します。'), back: true },
  { id: 'hourWheel', name: tr('筒車'), role: tr('12時間で1回転し、時針を運びます。'), back: true, needs: all(tr('筒カナにかぶせ、日の裏車とかみ合わせます。その2つを先に。'))(['cannon', 'minuteWheel']) },
  { id: 'dial', name: tr('文字盤'), role: tr('時刻の目盛りです。6時の位置に小さな秒の目盛りがあります。'), back: true, needs: { ...all(tr('文字盤で隠れてしまいます。先に筒車を。'))(['hourWheel']), ...all(tr('文字盤で隠れてしまいます。先に小鉄車を。'))(['setting']) } },
  { id: 'hourHand', name: tr('時針'), role: tr('筒車の先に付きます。'), back: true, needs: all(tr('針は文字盤の上に付きます。'))(['dial']) },
  { id: 'minuteHand', name: tr('分針'), role: tr('筒カナの先に付きます。'), back: true, needs: all(tr('分針は時針の上に重なります。先に時針を。'))(['hourHand']) },
  { id: 'secondHand', name: tr('秒針'), role: tr('四番車の軸に直接付きます。だから6時の位置にあります。'), back: true, needs: all(tr('秒針は文字盤の上、四番車の軸に付きます。'))(['dial', 'fourth']) },
  { id: 'case', name: tr('ケース'), role: tr('風防ガラスの付いた胴体です。'), back: true, needs: all(tr('針とムーブメントを仕上げてから、ケースに収めます。'))(['minuteHand', 'secondHand', 'balanceCock', 'click', 'crownWheel']) },
  { id: 'caseback', name: tr('裏蓋'), role: tr('透明な窓から、動きを眺められます。'), needs: all(tr('ケースに入れてから閉じます。'))(['case']) },
  { id: 'crown', name: tr('リューズ'), role: tr('ここを回してゼンマイを巻きます。'), axis: 'x', needs: all(tr('ケースの外から巻真に付けます。'))(['case', 'stem']) }
];
export const byId = Object.fromEntries(PARTS.map(p => [p.id, p]));
byId.balance = { id: 'balance', name: tr('テンプ'), role: tr('一定のリズムで往復する、時計の心臓です。青い渦はひげゼンマイ。受の上の緩急針で、進みと遅れを調整します。') }; // balanceCockと一緒に付く
export const RUNS = ['barrel', 'escape', 'third', 'fourth', 'center', 'barrelBridge', 'trainBridge', 'stem', 'windPinion', 'clutch', 'crownWheel', 'ratchet', 'click', 'pallet', 'palletBridge', 'balance', 'balanceCock'];
