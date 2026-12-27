// 歯と爪の形、そして当たり方の計算。3D表示には依存しない。
const T = Math.PI * 2, D = Math.PI / 180;
export const pol = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
export const rot = (pts, a, c = [0, 0]) => { const s = Math.sin(a), k = Math.cos(a); return pts.map(([x, y]) => [c[0] + x * k - y * s, c[1] + x * s + y * k]); };

// インボリュート歯形。歯面どうしが滑らかに転がり合い、回転比がぶれない。
// x=転位。歯数の少ないカナは太く高く、相手の大歯車はその分だけ細く低くする。lash=歯のすき間（モジュール比）
const ALPHA = 20 * D, inv = a => Math.tan(a) - a;
export function gearOutline(N, m, x = 0, lash = .04, clear = .22) {
  const r = N * m / 2, rb = r * Math.cos(ALPHA), rf = r - (1 + clear - x) * m, half = (Math.PI / 2 + 2 * x * Math.tan(ALPHA) - lash / 2) / N;
  const psi = R => half + inv(ALPHA) - (R > rb ? inv(Math.acos(rb / R)) : 0);
  let ra = r + (1 + x) * m; while (psi(ra) < .16 / N) ra -= .01 * m; // 歯先がとがり切る手前で止める
  const r0 = Math.max(rb, rf + .12 * m), side = [], n = 6; for (let i = 0; i <= n; i++) { const R = r0 + (ra - r0) * (i / n) ** 1.15; side.push([R, psi(R)]); }
  const foot = Math.min(Math.PI / N, psi(r0) + .1 * m / rf), o = [];
  for (let i = 0; i < N; i++) { const c = i * T / N; o.push(pol(rf, c - foot)); for (const [R, p] of side) o.push(pol(R, c - p)); for (const [R, p] of [...side].reverse()) o.push(pol(R, c + p)); o.push(pol(rf, c + foot)); }
  return o;
}

/* ---- 当たりの判定 ---- */
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export function inside(p, g) { let w = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[i], b = g[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) w = !w; } return w; }
export function hit(A, B) {
  for (let i = 0, j = A.length - 1; i < A.length; j = i++) for (let k = 0, l = B.length - 1; k < B.length; l = k++) if (cross(A[j], A[i], B[l]) * cross(A[j], A[i], B[k]) < 0 && cross(B[l], B[k], A[j]) * cross(B[l], B[k], A[i]) < 0) return true;
  return inside(A[0], B) || inside(B[0], A);
}

/* ---- 脱進機 ---- */
// アンクルの局所座標：原点が軸、+yがテンプ側、ガンギ車の中心は(0,-OA)
export const ESC = { N: 15, R: 2.2, span: 30 * D, pin: .6, reach: 3.2, pinR: .095 }; ESC.OA = ESC.R / Math.cos(ESC.span);
export const leverAt = b => Math.atan2(ESC.pin * Math.sin(b), ESC.reach - ESC.pin * Math.cos(b));
const toothPts = [[.74, 4.2], [1, 0], [1.012, 3.6], [.86, 7.6], [.76, 10]]; // [半径比, つま先からの角度]
export const escapeTooth = i => toothPts.map(([k, a]) => pol(ESC.R * k, (i * 24 + a) * D));
export function escapeOutline() { const o = []; for (let i = 0; i < ESC.N; i++) { o.push(...escapeTooth(i)); for (const a of [13, 18, 23]) o.push(pol(ESC.R * .72, (i * 24 + a) * D)); } return o; }
// 爪石：[停止角の深さ, 離れ角の深さ]。停止面は引き込み角だけ傾け、振れても自然に外れないようにする
export function stones(L) {
  const { R, OA, span } = ESC, d1 = .115, d2 = .18, w = 7.6 * D, draw = 11 * D, len = .72;
  return [1, -1].map(s => { // s=1:入り爪（中心線より手前）、-1:出爪
    const a = Math.PI / 2 + s * span, c = pol(R - d1, a), e = pol(R - d2, a - w), dir = a - draw, u = pol(len, dir); // 停止面は歯が来る側
    const q = [c, [c[0] + u[0], c[1] + u[1]], [e[0] + u[0], e[1] + u[1]], e].map(([x, y]) => [x, y - OA]); return rot(q, -s * L); // 食い込んだ姿勢で作図し、中立へ戻す
  });
}
// アンクル本体の輪郭（反時計回り）。腕の内側は、ガンギ車の歯先より外を通る弧にする
export function palletBody() {
  const fork = [[.09, 1.8], [.42, 2.12], [.42, 2.56], [.3, 2.65], [.1, 2.65], [.1, 2.3]], arm = [[1.52, -.2], [1.2, -.02], [.55, .22], [.26, .36]], flip = a => [...a].reverse().map(([x, y]) => [-x, y]);
  const under = Array.from({ length: 17 }, (_, k) => { const [x, y] = pol(ESC.R + .24, Math.PI / 2 + (34 - k * 4.25) * D); return [x, y - ESC.OA]; });
  return [...under, ...arm, ...fork, ...flip(fork), ...flip(arm)];
}

// ガンギ車がどこまで進めるかを、爪石との接触から求める。軸の向きはaxis、時計回りに進む
export function escapeTables(LIFT, n = 90) {
  const L = leverAt(LIFT), S = stones(L), axis = 60 * D, teeth = Array.from({ length: 15 }, (_, i) => escapeTooth(i)), c = [0, -ESC.OA];
  const bad = (e, lev) => { const st = S.map(q => rot(q, lev)); for (const t of teeth) { const w = rot(t, e - axis + Math.PI / 2, c); if (w[1][1] < -1.5) continue; if (hit(w, st[0]) || hit(w, st[1])) return true; } return false; };
  const settle = (e, lev) => { // 触れるまで進む／食い込んだら戻る
    const h = .1 * D; let k = 0; if (bad(e, lev)) { while (bad(e, lev) && k++ < 200) e += h; } else { while (!bad(e - h, lev) && k++ < 400) e -= h; }
    let a = e, b = e - h; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (bad(m, lev)) b = m; else a = m; } return a;
  };
  let e = settle(axis + 40 * D, L); const run = s => { const o = []; for (let i = 0; i <= n; i++) { const u = i / n; e = settle(e, s * leverAt((1 - 2 * u) * LIFT)); o.push(e); } return o; };
  run(1); run(-1); const A = run(1), B = run(-1), base = A[0], back = B[n] + 24 * D - base;
  // 落ちる瞬間は、一定の速さで次の石へ届くまで飛ばせる
  const v = 24 * D / n * 3; for (const t of [A, B]) for (let i = 1; i <= n; i++) t[i] = Math.max(t[i], t[i - 1] - v);
  return { A, B, start: base, seam: back, L };
}

/* ---- コハゼ ---- */
export const CLICK = [[1.93, -.07], [1.93, .03], [1.5, .3], [.62, .52], [.1, .66], [-.45, .52], [-.62, .16], [-1.5, .12], [-1.5, -.12], [-.62, -.16], [-.45, -.52], [.1, -.66], [.62, -.46], [1.35, -.2]];
export function clickTable(at, wheel, rest, teeth, n = 48) {
  const near = wheel.filter(p => Math.hypot(p[0], p[1]) > 0), out = [];
  for (let i = 0; i < n; i++) { const w = rot(near, -i / n * T / teeth), f = a => hit(rot(CLICK, a, at), w); let a = rest + 14 * D; while (!f(a - .3 * D) && a > rest - 14 * D) a -= .3 * D; let b = a - .3 * D; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (f(m)) b = m; else a = m; } out.push(a); }
  return out;
}
