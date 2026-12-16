import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import { OrbitLab } from '../planning/kernel.mjs';

const html = readFileSync(new URL('../3d.html', import.meta.url), 'utf8');
function block(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}

function library(window = {}) {
  const source = [
    block('const SCENARIO_META =', '// Complete 24-body'),
    block('const missionGroups=', 'function missionIllustration'),
    block('const planningTypes =', 'const library=createMissionPicker'),
    'return { libraryGroups, subjects, planningTypes, SCENARIO_META, launch, progress };',
  ].join('\n');
  return compileFunction(source, ['window', '$', 'state'])(window, () => null, { mode: 'lesson' });
}

test('unified subjects cover each original and planning task once without adding rover tiers', () => {
  const { libraryGroups, subjects, planningTypes, SCENARIO_META } = library();
  const all = libraryGroups.flatMap(group => group.subjects);
  assert.equal(libraryGroups.length, 5);
  assert.equal(all.length, 18);
  assert.equal(subjects.size, all.length);
  assert.equal(new Set(all.map(s => s.name)).size, all.length);
  const byLevel = level => all.filter(s => s.options.some(o => o.id === level)).map(s => s.id);
  assert.deepEqual(byLevel('L1').sort(), Object.keys(SCENARIO_META).sort());
  for (const level of ['L2', 'L3']) {
    assert.deepEqual(byLevel(level).map(id => planningTypes[id]).sort(), Object.keys(OrbitLab.names).sort());
  }
  assert.deepEqual(libraryGroups.find(g => g.name === '地月探索').subjects.map(s => s.id),
    ['lunar', 'freeReturn', 'landing', 'rover']);
  assert.deepEqual(subjects.get('rover').options.map(o => o.id), ['practice', 'remote']);
  assert.doesNotMatch(html, /id="open(?:OrbitLab|Rover)"/);
});

test('new and resume choices forward the requested engine, level and difficulty', () => {
  const calls = [];
  const { launch, progress } = library({
    planningPractice: {
      difficulty: (type, level) => type === 'return' && level === 'L3' ? 'hard' : undefined,
      launch: args => calls.push(args),
    },
    roverPractice: { launch: args => calls.push(args), difficulty: () => undefined },
  });
  assert.deepEqual(progress('freeReturn'), [{level:'L3', difficulty:'hard'}]);
  assert.deepEqual(progress('lunar'), []);
  launch('freeReturn', 'L3', 'hard', true);
  launch('lunar', 'L2', 'medium', false);
  launch('rover', 'remote', 'easy', false);
  assert.deepEqual(calls, [
    {type:'return', level:'L3', difficulty:'hard', resume:true},
    {type:'capture', level:'L2', difficulty:'medium', resume:false},
    {level:'remote', difficulty:'easy', resume:false},
  ]);
  assert.throws(() => launch('rover', 'L1', 'easy', false));
  assert.throws(() => launch('meet', 'L1', 'easy', false));
  assert.throws(() => launch('landing', 'L2', 'hard', false));
});

test('legacy automatic slots match the exact planning account, subject, level and rover mode', () => {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key) ?? null };
  const window = {};
  const { previous, autoName } = compileFunction(
    block('const accountStorage =', 'const ops =') + 'return {previous,autoName}',
    ['K','window','localStorage'])(OrbitLab, window, storage);
  const slot = difficulty => JSON.stringify({
    item:{q:{type:'return', level:'L3', version:OrbitLab.version, difficulty}}, history:[],
  });
  entries.set('perigee-lab-v1:guest:自动', slot('hard'));
  assert.equal(previous('return','L3').item.q.difficulty, 'hard');
  assert.equal(previous('capture','L3'), undefined);
  assert.equal(previous('return','L2'), undefined);
  entries.set('perigee-lab-v1:guest:' + autoName('return','L3'), slot('medium'));
  assert.equal(previous('return','L3').item.q.difficulty, 'medium');
  window.orbitAccount = () => 11;
  assert.equal(previous('return','L3'), undefined);
  const previousRover = compileFunction(
    block('const roverLevels =', 'function save()') + 'return previousRover',
    ['localStorage'])(storage);
  entries.set('ce3-1', JSON.stringify({ q:{rough:2}, remote:true, segments:[] }));
  assert.equal(previousRover(false), undefined);
  assert.equal(previousRover(true).q.rough, 2);
});
