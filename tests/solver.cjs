// Exercise the offline solver without browser dependencies.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', '3d.html'), 'utf8');
const physics = html.slice(html.indexOf('      const MU ='), html.indexOf('      const state = {'));
const clock = html.slice(html.indexOf('      function formatTimeMMSS'), html.indexOf('      // 6. THREE'));
module.exports =
  runInNewContext(physics + clock + '\n({generateVerifiedScenario,createLesson1Scenario,referenceAnswer,resolveAndSimulate,classifyOutcome,moonRelative,v3Norm,initialPlan,canSimplify,planeCommand,solvePerilune,lunarApproach,compareEncounters,SOLAR_BODY_LIST,SOLAR_BODIES,solvePlanetaryAim,planetaryApproach,planetaryCaptureBrake,buildMissionConstraintsView,diagnosePrinciple,buildPrincipleGuide,buildPrincipleScene})');
