import test from 'node:test';
import assert from 'node:assert/strict';
import {
  catalog,
  generate,
  describe,
  validate,
  simulate,
  replay,
  workbench,
} from '../server/agent-kernel.mjs';
import solver from './solver.cjs';

test('all difficulties and all bodies survive storage, blind grading and replay', () => {
  const { tasks, bodies, difficulties } = catalog();
  assert.equal(tasks.length, 15);
  assert.equal(bodies.length, 24);
  for (const { id: type } of tasks)
    for (const difficulty of difficulties) {
      const targets = bodies.filter((b) => b.kind === type);
      for (const { id: bodyId } of targets.length ? targets : [{}]) {
        const seed = 'SECRET-123';
        const item = JSON.parse(JSON.stringify(generate({ type, difficulty, bodyId, seed })));
        const q = describe(item),
          help = describe(item, true);
        const result = simulate(item, help.answer);
        assert.equal(result.score, 100, type + ' ' + difficulty + ' ' + bodyId);
        assert.ok(result.passed && result.constraints.every((c) => c.passed));
        assert.ok(q.goal && q.description && q.constraints.length && help.guide && help.hint);
        const rep = replay(item, help.answer, false);
        assert.ok(
          rep.points.every((p) => p.r.length === 3 && p.r.every(Number.isFinite) && Number.isFinite(p.t)),
        );
        assert.doesNotMatch(
          JSON.stringify([q, result, rep]),
          /SECRET-123|seed|refBurns|refResult|answer|guide|hint|diagnosis|principle/i,
        );
        assert.doesNotMatch(JSON.stringify(help), /SECRET-123|seed/);
        const { burns } = workbench(item, help.answer);
        assert.ok(solver.resolveAndSimulate(item.scenario, burns).passed);
      }
    }
});
test('format errors fail before scoring, physical failures return measured feedback', () => {
  const item = generate({ type: 'asteroid', seed: 1 });
  const cmd = { delay: 0, dvY: 0, shutter: 100 };
  const result = simulate(item, [cmd]);
  assert.equal(result.passed, false);
  assert.equal(result.actual.lag, 100);
  assert.equal(result.constraints.find((c) => c.key === 'photo').difference, 100);
  assert.ok(simulate(item, [cmd], true).diagnosis);
  assert.ok(replay(item, [cmd]).diagnosis);
  for (const bad of [
    [],
    {},
    [null],
    [cmd, cmd],
    ...[{ delay: 0.5 }, { dvY: Infinity }, { model: {} }, { shutter: '1' }, { dvY: 81 }, { score: 100 }].map(
      (x) => [{ ...cmd, ...x }],
    ),
  ])
    assert.throws(() => validate(item, bad));
  assert.throws(() => validate(generate({ type: 'reentry' }), [{ dvT: -100, openKm: 4, model: {} }]));
  assert.throws(() => generate({ type: 'planet', bodyId: 'io' }));
});
test('equal physical questions have equal fingerprints even with different identifiers', () => {
  const seen = new Map();
  for (let seed = 1; seed < 120; seed++) {
    const item = generate({ type: 'freeReturn', difficulty: 'medium', seed });
    const id = JSON.stringify(describe(item));
    if (seen.has(id)) return assert.equal(item.fingerprint, seen.get(id));
    seen.set(id, item.fingerprint);
  }
  assert.fail('no repeated conditions');
});
test('reentry replay speed is the same atmosphere-relative m/s used for touchdown', () => {
  const item = generate({ type: 'reentry', difficulty: 'medium', seed: 5 });
  const plan = describe(item, true).answer;
  const rep = replay(item, plan, false),
    r = simulate(item, plan);
  assert.equal(rep.speedUnit, 'm/s');
  assert.ok(Math.abs(rep.points.at(-1).speed - r.actual.landing.speed) < 1e-5);
  assert.equal(r.units['landing.speed'], 'm/s');
  assert.ok(rep.points.at(-1).speed < 9);
});

test('compare physical quantities only to applicable thresholds', () => {
  for (const { id: type } of catalog().tasks) {
    const item = generate({ type, difficulty: 'medium', seed: 5 });
    const q = describe(item, true),
      r = simulate(item, q.answer);
    const byKey = Object.fromEntries(r.constraints.map((c) => [c.key, c]));
    assert.equal(r.units.totalFuelUsed, 'kg');
    assert.equal(r.units.totalDvMs, 'm/s');
    for (const c of r.constraints) {
      if (c.difference !== undefined) {
        assert.ok(c.unit && Number.isFinite(c.difference) && Number.isFinite(c.baseline));
      } else assert.ok(['c-0', 'c-4', 'safe', 'deploy', 'entry'].includes(c.key), type + ' ' + c.key);
    }
    if (q.bodyId) {
      const safe = byKey.safe;
      assert.equal(safe.unit, 'km');
      assert.equal(safe.baseline, q.initial.hazard.alt);
      assert.ok(safe.difference > 0);
      assert.equal(byKey.bound.unit, 'km²/s²');
    }
    if (type === 'debris') {
      const { margins } = byKey.keep;
      assert.equal(margins.length, 4);
      assert.equal(margins[0].difference, r.actual.minAltAll - margins[0].baseline);
      assert.equal(margins[3].difference, r.actual.elements.ha - margins[3].baseline);
    }
    if (byKey.arrival) assert.equal(byKey.arrival.difference, r.actual.encounter.t - q.initial.deadlineSec);
    if (type === 'freeReturn' || type === 'deorbit')
      assert.equal(byKey.entry.difference, r.actual.entryTime - q.initial.deadlineSec);
    if (type === 'lunar') assert.equal(byKey.safe.difference, undefined);
    if (type === 'geo') {
      const fail = simulate(item, [{ loops: 12, dvT: 0 }]);
      assert.equal(fail.constraints.find((c) => c.key === 'phase').difference, undefined);
    }
  }
});
