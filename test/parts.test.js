import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDom } from './helper.js';
fakeDom(); const { PARTS, byId, RUNS, LEVERS, make } = await import('../site/js/parts.js');

test('部品は27点で、重複がない', () => { assert.equal(PARTS.length, 27); assert.equal(new Set(PARTS.map(p => p.id)).size, 27); });
test('一覧の順に付ければ、最後まで組める', () => { const on = new Set(); for (const p of PARTS) { for (const n in p.needs || {}) assert.ok(on.has(n), `${p.name}の前に${n}`); on.add(p.id); } });
test('どの順に選んでも、行き詰まらない', () => { // 置ける部品の中から毎回違うものを選ぶ
  for (let seed = 1; seed <= 200; seed++) { let x = seed; const on = new Set(), rnd = n => (x = (x * 48271) % 2147483647) % n; while (on.size < PARTS.length) { const can = PARTS.filter(p => !on.has(p.id) && Object.keys(p.needs || {}).every(n => on.has(n))); assert.ok(can.length, [...on].join()); on.add(can[rnd(can.length)].id); } }
});
test('前提に書いた部品は実在し、理由の文章がある', () => { for (const p of PARTS) { assert.ok(p.name && p.role, p.id); for (const [n, why] of Object.entries(p.needs || {})) { assert.ok(byId[n], n); assert.ok(why); } } });
test('動き出すのに必要な部品は、すべて付けられる', () => { for (const id of RUNS) assert.ok(id === 'balance' || PARTS.some(p => p.id === id), id); });
test('すべての部品の形を作れ、座標が壊れていない', () => {
  for (const p of [...PARTS.map(p => p.id), 'balance', 'plate', 'keyless']) { let n = 0; make(p).traverse(m => { if (!m.isMesh) return; n++; assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), p); }); assert.ok(n, p); }
});
test('レバー類には、対応する形と説明がある', () => { const g = make('keyless'); for (const [k, v] of Object.entries(LEVERS)) { assert.ok(g.getObjectByName(k), k); assert.ok(v[0] && v[1]); } });
