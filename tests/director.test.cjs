// Use the live page's scheduler and solver without a WebGL dependency.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { generateVerifiedScenario, resolveAndSimulate } = require('./solver.cjs');

const html = readFileSync(join(__dirname, '..', '3d.html'), 'utf8');
const physics = html.slice(html.indexOf('      const MU ='), html.indexOf('      const state = {'));
const director = html.slice(html.indexOf('      function makeShotList'), html.indexOf('      function pointCamera'));

function preview(sc, result = sc.refResult) {
  const state = {simTime:0, simStatus:'running', cameraMode:'auto', playbackSpeed:15000};
  const threeCtx = {};
  const api = runInNewContext(physics + director + '\n({makeShotList,currentShot,directorAdvance})',
    {state, threeCtx, dom:{simStateBadge:{}}, isDock:()=>false});
  const end = result.endTime ?? result.entryEvent?.time ?? sc.deadlineSec;
  threeCtx.shots = api.makeShotList(result,sc.type==='lunar',end);
  return {state, advance:api.directorAdvance, at(t) {
    state.simTime=t;
    return api.currentShot();
  }};
}

test('planning and manual views stay out of the shot list, scrubbing is reversible', () => {
  const sc = generateVerifiedScenario('transfer','easy','EARTH-1');
  const {state,at,advance} = preview(sc);
  const burn = sc.refResult.resolvedBurns[0];
  state.simStatus='planning';
  assert.equal(at(burn.time),null);
  state.simStatus='running';
  assert.equal(at(burn.time).burn,burn);
  assert.ok(advance(.1)<state.playbackSpeed*.1);
  state.cameraMode='top';
  assert.equal(at(burn.time),null);
  assert.equal(advance(.1),1500);
  state.cameraMode='auto';
  state.simStatus='paused';
  at(sc.deadlineSec);
  assert.equal(at(burn.time).burn,burn);
  const zero = resolveAndSimulate(sc,sc.refBurns.map(b=>({...b,dvR:0,dvT:0,dvN:0})));
  assert.equal(preview(sc,zero).at(0)?.kind,'depart');
});

test('high speed cannot jump over the lunar approach, and a miss has no braking shot', () => {
  const sc = generateVerifiedScenario('lunar','easy','LUN-0');
  const {at,advance,state} = preview(sc);
  const t = sc.refResult.encounter.t;
  const shot=at(t);
  assert.equal(shot.kind,'brake');
  at(shot.start-2100);
  const dt=advance(.25);
  assert.equal(dt,2100);
  assert.equal(at(state.simTime+dt),shot);
  assert.equal(at(t+900).kind,'moon');
  assert.equal(state.playbackSpeed,15000);
  const miss = resolveAndSimulate(sc,sc.refBurns.map((b,i)=>i?b:{...b,dvT:3030}));
  assert.equal(miss.arrived,false);
  assert.equal(preview(sc,miss).at(miss.encounter.t),undefined);
});

test('actual closest approach and 120 km entry control the framing', () => {
  const debris = generateVerifiedScenario('debris','easy','EARTH-1');
  const t = debris.refResult.debrisProfile.tcaSec;
  const {at,advance} = preview(debris);
  const pass=at(t);
  assert.equal(pass.kind,'pass');
  assert.ok(advance(.25)<pass.stop-t);
  const reentry = generateVerifiedScenario('deorbit','easy','EARTH-1');
  assert.equal(preview(reentry).at(reentry.refResult.entryEvent.time).kind,'entry');
});
