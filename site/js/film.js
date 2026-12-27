// 解説映像。場面(shot)を順に再生し、いつでも「自分で動かす」に切り替えられる。
import { tr } from './i18n.js';
import { reduced } from './engine.js';
export function film(root, view, shots, manual) {
  const q = s => root.querySelector(s), bars = q('.bars'), cap = q('.cap'), play = q('.play'), tryB = q('.try'), tags = q('.tags'), hand = q('.hands');
  view.scene.environmentIntensity = 1.5;
  let i = -1, t = 0, on = !reduced, mine = false;
  const fills = shots.map((s, k) => { const b = document.createElement('button'), f = document.createElement('i'); b.type = 'button'; b.setAttribute('aria-label', tr('場面{0}：{1}', k + 1, s.text)); b.append(f); bars.append(b); b.addEventListener('click', () => { setMine(false); go(k); }); return f; });
  const label = () => { play.textContent = on ? tr('一時停止') : tr('再生'); };
  function go(k) { i = (k + shots.length) % shots.length; t = 0; const s = shots[i]; cap.textContent = s.text; view.labels(tags, s.tags || []); Object.assign(view.to, { x: 0, y: 0, z: 0, sx: 0, sy: 0 }, s.cam); s.enter?.(); }
  function setMine(m) {
    if (mine === m) return; mine = m; root.classList.toggle('mine', m); tryB.textContent = m ? tr('映像に戻る') : tr('自分で動かす'); play.hidden = m; if (hand) hand.hidden = !m;
    if (m) { cap.textContent = manual.text; view.labels(tags, manual.tags || []); Object.assign(view.to, { x: 0, y: 0, z: 0, sx: 0, sy: 0 }, manual.cam); manual.enter?.(); }
  }
  play.addEventListener('click', () => { on = !on; label(); });
  tryB.addEventListener('click', () => { const was = mine; setMine(!mine); if (was) { on = true; label(); go(0); } });
  view.update = dt => {
    if (i < 0) { if (mine) i = 0; else go(0); Object.assign(view.cam, view.to); }
    if (mine) return manual.run(dt);
    const s = shots[i], d = on ? dt : 0; t += d; s.run(t, d, Math.min(1, t / s.d));
    fills.forEach((f, k) => { f.style.transform = `scaleX(${k < i ? 1 : k > i ? 0 : Math.min(1, t / s.d)})`; });
    if (t >= s.d) go(i + 1);
  };
  label(); return { get mine() { return mine; }, go };
}
