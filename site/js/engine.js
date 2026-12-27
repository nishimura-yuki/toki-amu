// 1つのWebGLレンダラーを全ての場面で共有し、結果を各canvasへ写す。
import * as THREE from '../vendor/three/three.module.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const views = new Set();
let renderer = null, envTex = null, maxW = 0, maxH = 0;
let dpr = Math.min(devicePixelRatio || 1, 2), slow = 16, warm = 0;

// 撮影スタジオ風の照明。暗い部屋に大きな光の板を置き、金属に映り込ませる
function makeEnv() {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x59626b);
  const panel = (w, h, x, y, z, i, tint = [1, 1, 1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * tint[0], i * tint[1], i * tint[2]), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(12, 4, -3, 10, 5, 2.6, [1, .97, .92]); panel(3, 14, 12, 1, 4, 2.4, [.86, .93, 1]); panel(2.5, 12, -12, -1, 3, 1.6);
  panel(10, 1.2, 0, -8, 8, 1.4, [1, .9, .78]); panel(5, 5, 5, 4, 13, .5); panel(7, 3, -6, -3, 12, .35); panel(16, 16, 0, 0, -12, .5, [.8, .9, 1]);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
}

export function init() {
  if (renderer) return true;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return false; }
  renderer.setPixelRatio(1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true; renderer.setScissorTest(true); envTex = makeEnv();
  let last = performance.now();
  const loop = now => {
    const raw = now - last; last = now; const dt = Math.min(raw / 1000, .05);
    if (++warm > 40 && raw < 250) slow = slow * .96 + raw * .04;
    if (slow > 30 && dpr > 1) { dpr = Math.max(1, dpr - .34); slow = 16; warm = 0; }
    for (const v of views) if (v.visible && !document.hidden) v.frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop); return true;
}

function paint(scene, camera, canvas, w, h) {
  if (w > maxW || h > maxH) { maxW = Math.max(maxW, w); maxH = Math.max(maxH, h); renderer.setSize(maxW, maxH, false); }
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setClearColor(0, 0); renderer.render(scene, camera);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(renderer.domElement, 0, maxH - h, w, h, 0, 0, w, h);
}

function stage() {
  const scene = new THREE.Scene(); scene.environment = envTex; scene.environmentIntensity = 1.1;
  const key = new THREE.DirectionalLight(0xfff1df, 1.1); key.position.set(-14, 24, 36); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005; key.shadow.normalBias = .14; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 90 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc0ff, .45); rim.position.set(20, -10, 12); scene.add(rim);
  const root = new THREE.Group(); scene.add(root); return { scene, root, key };
}

const CAM = { x: 0, y: 0, z: 0, size: 40, tilt: -.5, yaw: 0, roll: 0, sx: 0, sy: 0 };
// cam: いまの構図、to: 向かう構図。size=短い辺に収める長さ、sx/sy=画面内でのずらし（割合）
export class View {
  constructor(canvas, { cam = {}, ease = 5, zoom = false, spin = true, update, onDown, onMove, onUp, onTap }) {
    Object.assign(this, stage()); this.canvas = canvas; this.update = update;
    this.cam = { ...CAM, ...cam }; this.to = { ...this.cam }; this.ease = ease; this.zoomK = this.zoomTo = 1; this.pan = [0, 0]; this.spin = spin;
    this.camera = new THREE.PerspectiveCamera(24, 1, 4, 600); this.visible = false; this.ray = new THREE.Raycaster();
    new IntersectionObserver(e => { this.visible = e[e.length - 1].isIntersecting; }).observe(canvas);
    const pts = new Map(); let grabbed = false, moved = 0, pinch = null;
    const local = this.local = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height, touch: e.pointerType === 'touch' }; };
    canvas.addEventListener('touchstart', e => { if (e.touches.length === 1 && this.wants?.(local(e.touches[0]))) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, e); try { canvas.setPointerCapture(e.pointerId); } catch { /* 合成イベント */ } moved = 0;
      if (pts.size === 1) grabbed = !!onDown?.(local(e)); else if (grabbed) { grabbed = false; onUp?.(local(e)); }
    });
    canvas.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; pts.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
      if (grabbed) return onMove?.(local(e));
      if (pts.size === 2 && zoom) {
        const [a, b] = [...pts.values()], q = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
        if (pinch) { this.setZoom(this.zoomTo * pinch.d / q.d); const m = Math.min(canvas.clientWidth, canvas.clientHeight); this.pan[0] = Math.max(-.6, Math.min(.6, this.pan[0] + (q.x - pinch.x) / m)); this.pan[1] = Math.max(-.6, Math.min(.6, this.pan[1] - (q.y - pinch.y) / m)); }
        pinch = q; return;
      }
      if (this.spin) {
        const t = this.to, k = zoom ? .013 : .008;
        if (zoom && Math.abs(t.tilt) > .95) t.roll -= dx * k * Math.sign(t.tilt) * Math.sign(Math.cos(t.yaw)); else t.yaw += dx * k; // 寝かせたあとの左右は、ろくろのように回す
        if (e.pointerType === 'mouse' || zoom) t.tilt = Math.max(zoom ? -1.5 : -1.4, Math.min(zoom ? 1.5 : .6, t.tilt + dy * k)); this.touched = true;
      }
    });
    const end = e => { if (!pts.delete(e.pointerId)) return; pinch = null; if (grabbed) { grabbed = false; onUp?.(local(e), moved < 7); } else if (moved < 7 && e.type === 'pointerup') onTap?.(local(e)); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    if (zoom) canvas.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.zoomTo * Math.exp(e.deltaY * .0012)); }, { passive: false });
    views.add(this);
  }
  setZoom(k) { this.zoomTo = Math.max(.25, Math.min(1.7, k)); }
  place() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return null;
    const c = this.cam, t = Math.tan(this.camera.fov * Math.PI / 360), a = w / h, size = c.size * this.zoomK, H = a < 1 ? size / a : size;
    this.camera.aspect = a; this.camera.position.set(0, 0, H / 2 / t); this.camera.near = Math.max(1, H / 2 / t - 90); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    this.root.rotation.set(c.tilt, c.yaw, c.roll); this.root.position.set(0, 0, 0);
    const f = new THREE.Vector3(c.x, c.y, c.z).applyEuler(this.root.rotation);
    this.root.position.set(-f.x + c.sx * H * a + this.pan[0] * size, -f.y + c.sy * H + this.pan[1] * size, -f.z); this.root.updateMatrixWorld(true); return [w, h];
  }
  frame(dt) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * this.ease); for (const i in this.cam) this.cam[i] += (this.to[i] - this.cam[i]) * k;
    this.zoomK += (this.zoomTo - this.zoomK) * Math.min(1, dt * 14);
    this.update?.(dt); const s = this.place(); if (!s) return;
    paint(this.scene, this.camera, this.canvas, Math.round(s[0] * dpr), Math.round(s[1] * dpr)); this.after?.();
    if (!this.drawn) { this.drawn = true; this.canvas.dataset.drawn = Math.round(performance.now()); }
  }
  aim(p) { this.place(); this.ray.setFromCamera(new THREE.Vector2(p.x / p.w * 2 - 1, 1 - p.y / p.h * 2), this.camera); return this.ray; }
  localRay(p) { return this.aim(p).ray.clone().applyMatrix4(this.root.matrixWorld.clone().invert()); }
  toPlane(p, z) { const r = this.localRay(p), t = (z - r.origin.z) / r.direction.z; return Math.abs(r.direction.z) < 1e-3 ? null : r.at(t, new THREE.Vector3()); }
  toScreen(v) { const s = [this.canvas.clientWidth, this.canvas.clientHeight], q = v.clone().applyMatrix4(this.root.matrixWorld).project(this.camera); return { x: (q.x + 1) / 2 * s[0], y: (1 - q.y) / 2 * s[1] }; }
  // 3D上の点に付いてくる名札
  labels(host, list) {
    host.replaceChildren(...list.map(l => { const e = document.createElement('div'); e.className = 'tag ' + (l.cls || ''); const b = document.createElement('b'); b.textContent = l.name; e.append(b); if (l.sub) e.append(l.sub); l.el = e; return e; }));
    this.after = () => { const W = this.canvas.clientWidth; for (const l of list) { const s = this.toScreen(l.at), hw = l.el.offsetWidth / 2 + 6; l.el.style.transform = `translate(${Math.max(hw, Math.min(W - hw, s.x + (l.dx || 0)))}px,${s.y + (l.dy || 0)}px) translate(-50%,-50%)`; } };
  }
}

let thumbStage = null;
export function thumbnail(obj, canvas, back) {
  if (!thumbStage) { thumbStage = stage(); thumbStage.key.castShadow = false; }
  const { scene, root } = thumbStage, cam = new THREE.PerspectiveCamera(20, 1, 1, 500);
  root.add(obj); root.rotation.set(-.6, back ? Math.PI + .3 : .3, 0); root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root), c = s.getCenter(new THREE.Vector3()), d = s.getSize(new THREE.Vector3());
  cam.position.set(c.x, c.y, c.z + Math.max(d.x, d.y, d.z * .7) * 3.05 + d.z / 2); cam.updateMatrixWorld();
  const e = renderer.toneMappingExposure; renderer.toneMappingExposure = 1.9; paint(scene, cam, canvas, 192, 192); renderer.toneMappingExposure = e; root.remove(obj);
}

let ac = null, noise = null;
export const sound = {
  on: false,
  toggle() {
    this.on = !this.on;
    if (this.on && !ac) { ac = new AudioContext(); noise = ac.createBuffer(1, 900, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < 900; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 110); }
    ac?.resume(); return this.on;
  },
  tick(hi, vol = .16) {
    if (!this.on || !ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = hi ? 4600 : 3700; f.Q.value = 3; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
  }
};
export const buzz = ms => { try { if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.(ms); } catch { /* 非対応 */ } };
