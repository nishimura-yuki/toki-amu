import { tr } from './i18n.js';
import * as THREE from '../vendor/three/three.module.js';
import { sound } from './engine.js';
import { POS } from './works.js';
export const $ = id => document.getElementById(id);
export const T = Math.PI * 2;
export const ease = t => 1 - (1 - t) ** 3;
export const inout = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
export const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function soundButtons() {
  document.querySelectorAll('[data-sound]').forEach(b => b.addEventListener('click', () => {
    const on = sound.toggle(); document.querySelectorAll('[data-sound]').forEach(q => { q.setAttribute('aria-pressed', on); q.textContent = on ? tr('音を消す') : tr('音を出す'); });
  }));
}
// 指でつかめる歯車：[半径, 高さ]
const GRIP = { barrel: [7.4, 1.2], center: [5.1, 2], third: [4.2, .9], fourth: [4.1, 1.4], escape: [2.4, .8], pallet: [0, .85], ratchet: [4.9, 3.7], crownWheel: [2.9, 3.7], minuteWheel: [2, -1.95], setting: [3.8, -1.95], hourWheel: [2.2, -2.5], balance: [4.9, 2.9] };
export function pickWheel(view, q, ids, solid = []) {
  const r = view.localRay(q); let best = null;
  for (const id of ids) {
    const g = GRIP[id]; if (!g) continue; const t = (g[1] - r.origin.z) / r.direction.z, p = r.at(t, new THREE.Vector3()), d = Math.hypot(p.x - POS[id][0], p.y - POS[id][1]);
    if (t > 0 && d < g[0] + (q.touch ? .9 : .25) && (!best || t < best.t)) best = { id, t };
  }
  if (!best) return null;
  if (solid.length) { const h = view.aim(q).intersectObjects(solid, true)[0]; if (h && h.distance < best.t - .6) return null; }
  return best.id;
}
export function wheelAngle(view, q, id) { const p = view.toPlane(q, GRIP[id][1]); return p ? Math.atan2(p.y - POS[id][1], p.x - POS[id][0]) : 0; }
export const gripZ = id => GRIP[id]?.[1] ?? 0;
