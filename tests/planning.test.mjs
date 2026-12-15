import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitLab as K } from '../planning/kernel.mjs';
import { execFileSync } from 'node:child_process';
test('offline bundle mirrors shared sources', () =>
  execFileSync(process.execPath, ['scripts/sync-planning.mjs', '--check']));
for (const type in K.names)
  test(type + ' · 6 standard settings and 18 hidden runs', () => {
    for (let level of ['L2', 'L3'])
      for (let difficulty of K.levels) {
        const { q, key, refs } = K.generate({ type, difficulty, level, seed: 1234 });
        assert.equal(refs.length, level === 'L3' ? { easy: 3, medium: 5, hard: 10 }[difficulty] : 1);
        for (let [i, ref] of refs.entries()) {
          let s = K.start(q);
          for (let c of ref.plan) s = K.run(q, s, c, key, i);
          const result = K.evaluate(q, s, ref);
          assert.equal(result.passed, true, type + ' ' + difficulty + ': ' + result.reason);
          assert.ok(Math.abs(result.score - 100) < 1e-9);
        }
      }
  });
test('two body analytical circular orbit, energy and Lambert shooting', () => {
  const r = 7100,
    mu = 398600.4418,
    t = K.period(r) / 4,
    p = K.cart({ a: r }),
    b = K.propagate(p, t);
  assert.ok(Math.abs(b.r[1] - r) < 1e-7);
  assert.ok(Math.abs(b.r[0]) < 1e-6);
  let v = K.lambert(p.r, b.r, t).v;
  assert.ok(Math.abs(v[1] - Math.sqrt(mu / r)) < 1e-8);
  for (let i = 0; i < 20; i++) {
    let a = K.propagate(K.cart({ a: r, e: 0.3, inc: 35 }), i * 3700);
    assert.ok(Math.abs(Math.hypot(...a.v) ** 2 / 2 - mu / Math.hypot(...a.r) + mu / 2 / r) < 1e-8);
  }
});
test('score monotonic beyond reference and lower tail', () => {
  const q = K.build({ type: 'orbit', level: 'L3', difficulty: 'hard' });
  let a = Array.from({ length: 9 }, () => ({ passed: true, score: 100, margin: 100 }));
  assert.equal(K.grade(q, a).score, 80);
  let { s, result } = K.baseline(q);
  assert.ok(Math.abs(K.evaluate(q, s, { value: result.value * 1.5 }).score - 120) < 1e-9);
});
test('real and synthetic tours and extreme configurations', () => {
  for (let [type, size, scenarios, real] of [
    ['meet', 50, 30],
    ['tour', 100, 3],
    ['deploy', 60, 1],
    ['tour', undefined, 3, true],
  ]) {
    const a = K.generate({ type, size, scenarios, seed: 1234, real, difficulty: 'hard', level: 'L3' });
    assert.ok(a.refs.every((r) => r.passed));
  }
});

// Independent velocity-Verlet propagation, with the differential lunar acceleration
// expressed directly in the Earth-centred frame, no shared force or integration code.
test('3D lunar propagation agrees with independent fixed-step integration', () => {
  const q = K.build({ type: 'capture' }),
    p = { r: [6778.137, 0, 0], v: [0, 10.7685, 0.07] };
  const n = Math.sqrt((398600.4418 + 4902.8) / 384400 ** 3);
  function a(r, t) {
    let m = [384400 * Math.cos(q.phase + n * t), 384400 * Math.sin(q.phase + n * t), 0];
    let d = m.map((x, i) => x - r[i]);
    return r.map(
      (x, i) =>
        (-398600.4418 * x) / Math.hypot(...r) ** 3 +
        4902.8 * (d[i] / Math.hypot(...d) ** 3 - m[i] / 384400 ** 3),
    );
  }
  let r = p.r,
    v = p.v,
    acc = a(r, 0);
  const dt = 0.25,
    end = 86400;
  for (let t = 0; t < end; t += dt) {
    r = r.map((x, i) => x + dt * v[i] + 0.5 * dt * dt * acc[i]);
    let next = a(r, t + dt);
    v = v.map((x, i) => x + dt * 0.5 * (acc[i] + next[i]));
    acc = next;
  }
  const out = K.advance(q, p, 0, end);
  const gap = Math.hypot(...out.r.map((x, i) => x - r[i]));
  assert.ok(gap < 0.25, '3D lunar error (km): ' + gap);
});
