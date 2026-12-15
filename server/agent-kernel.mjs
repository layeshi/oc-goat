// Extract exactly the same offline sections as scripts/sync-miniprogram.mjs.
// Only repository source is compiled. Plans are data, never JavaScript.
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';

function loadPhysics() {
  const html = readFileSync(new URL('../3d.html', import.meta.url), 'utf8');
  function section(a, b) {
    const i = html.indexOf(a),
      j = html.indexOf(b);
    if (i < 0 || j <= i) throw Error('3d.html 仿真内核标记缺失');
    return html.slice(i, j);
  }
  return compileFunction(
    '"use strict";\n' +
      section('      const MU =', '      const state = {') +
      section('      function formatTimeMMSS', '      // 6. THREE') +
      '\nreturn {MU,RE,G0,ATM_ALT_KM,MOON_MU,MOON_R,MOON_D,MOON_RATE,EARTH_RATE,standardAir,SCENARIO_META,SOLAR_BODY_LIST,extendedTypes,missionFields,generateVerifiedScenario,resolveAndSimulate,buildMissionConstraintsView,buildPrincipleGuide,diagnosePrinciple,moonAt,propagateTwoBody3D}',
  )();
}
const k = loadPhysics();
const difficulties = ['easy', 'medium', 'hard'];
export function catalog() {
  return {
    tasks: Object.values(k.SCENARIO_META).map(({ id, name }) => ({ id, name })),
    bodies: k.SOLAR_BODY_LIST.map(({ id, name, kind }) => ({ id, name, kind })),
    difficulties: [...difficulties],
  };
}
function check(ok, message) {
  if (!ok) throw Object.assign(Error(message), { status: 400 });
}
function pick(object, keys) {
  return Object.fromEntries(
    keys
      .split(' ')
      .filter((key) => Object.hasOwn(object, key))
      .map((key) => [key, object[key]]),
  );
}

// Persist physical conditions, never the reference trajectory or rendering assets.
function initial(sc) {
  const fields =
    'dryMassKg isp fuelBudgetKg deadlineSec initHp initHa initNu initOmega initIncDeg initRaanDeg targetAltKm tolKm targetIncDeg targetRaanDeg angleTolDeg keepAltKm keepTolKm debrisR0 debrisV0 predictedTcaSec safeDistKm phase biasX biasY tol driftTol radius speed offset crossTime targetAlt windowSec height down cross speedLimit targetX period count shift startLon angleTol lunarAlt lead lower biasCm biasDeg maxCm maxDeg maxSpeed maxG maxOpenSpeed maxTouchSpeed r0 v0 vInf rStart approachTime targetHp targetHa targetPeriod isCircular tolHp tolHa hazard captureMaxR maxPostCoastSec outboundSec';
  const values = pick(sc, fields);
  if (sc.type === 'freeReturn') delete values.lunarAlt; // generator's design point
  if (sc.bodyId) {
    delete values.initHp;
    delete values.initHa;
  }
  return values;
}
export function generate({ type, difficulty = 'easy', bodyId, seed = randomUUID() }) {
  const { tasks, bodies } = catalog();
  check(tasks.some((t) => t.id === type) && difficulties.includes(difficulty), '任务类型或难度无效');
  check(bodyId == null || bodies.some((b) => b.id === bodyId && b.kind === type), '天体与任务不匹配');
  const sc = k.generateVerifiedScenario(type, difficulty, String(seed), bodyId);
  const { goalSummary, items } = k.buildMissionConstraintsView(sc, sc.refResult);
  const constraints = items.map((c) => pick(c, 'key label targetText'));
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([type, sc.bodyId, initial(sc)]))
    .digest('hex');
  sc.refResult = { totalFuelUsed: sc.refResult.totalFuelUsed };
  delete sc.debrisBaseline;
  return {
    type,
    difficulty,
    bodyId: sc.bodyId,
    seed: sc.seed,
    fingerprint,
    scenario: sc,
    goal: goalSummary,
    constraints,
  };
}

function actions(sc) {
  const num = (label, min, max, unit, def, integer = false) => ({
    label,
    min,
    max,
    unit,
    ...(def !== undefined ? { default: def } : {}),
    integer,
  });
  const step = (label, fields) => ({ label, fields });
  const wait = (max) => num('等待', 0, max, 's', 0);
  const tangential = (min, max) => num('横向 ΔvT', min, max, 'm/s');
  const radial = (limit) => num('径向 ΔvR', -limit, limit, 'm/s', 0);
  let steps;
  if (k.extendedTypes.includes(sc.type)) {
    const fields = k
      .missionFields(sc)
      .map(([key, label, min, max, increment, unit]) => [
        key,
        num(label, min, max, unit, undefined, increment === 1),
      ]);
    steps = [step(k.SCENARIO_META[sc.type].name, Object.fromEntries(fields))];
  } else if (sc.type === 'docking') {
    steps = [
      step('交会与对接', {
        minutes: num('远程交会', 14, 38, 'min', undefined, true),
        trim: num('径向修正', -20, 20, 'cm', 0, true),
        angle: num('轴线修正', -5, 5, '°', 0),
        speed: num('接触速度', 1, 20, 'cm/s', undefined, true),
        approachSec: num('400 → 30 m', 400, 1200, 's', 740, true),
        alignSec: num('30 → 5 m', 60, 360, 's', 180, true),
        retreat: { label: '主动撤离', enum: [true, false], default: false },
      }),
    ];
  } else if (sc.type === 'reentry') {
    steps = [
      step('离轨与开伞', {
        delay: wait(1800),
        dvT: tangential(-190, 0),
        openKm: num('开伞高度', 0.1, 12, 'km'),
      }),
    ];
  } else if (sc.type === 'lunar') {
    steps = [
      step('地心注入', { delay: wait(600), dvT: tangential(3000, 3200) }),
      step('首次近月点制动', { dvT: tangential(-1200, 0) }),
    ];
  } else if (sc.bodyId) {
    steps = [
      step('途中修正', {
        delay: wait(Math.floor(sc.approachTime * 0.65)),
        dvT: tangential(-sc.b1Range, sc.b1Range),
        dvR: radial(Math.min(250, sc.b1Range)),
      }),
      step('首次近心点制动', { dvT: tangential(sc.b2Min, 0) }),
    ];
  } else {
    const n = sc.type === 'plane' ? 2200 : 250,
      t = sc.type === 'debris' ? 60 : 450;
    const fields = {
      timingMode: { label: '时机', enum: ['now', 'half', 'full', 'apogee', 'perigee', 'an', 'dn', 'custom'] },
      customTime: num('仅 custom 时必填，T+绝对秒数', 0, sc.deadlineSec, 's', 0),
      dvT: tangential(-t, t),
      dvR: radial(250),
      dvN: num('法向 ΔvN', -n, n, 'm/s', 0),
    };
    return {
      min: 1,
      max: 4,
      steps: [step('可重复的 RTN 脉冲', fields)],
      timing:
        'now 首次立即，后续间隔 10 s。half/full 等半圈/一圈。apogee/perigee 远/近地点（圆轨等半圈/一圈）。an/dn 相对目标面的升/降交点。自动寻点至少提前 15 s。',
    };
  }
  return { min: steps.length, max: steps.length, steps };
}

export function validate(item, plan) {
  const { min, max, steps } = actions(item.scenario);
  check(
    Array.isArray(plan) && plan.length >= min && plan.length <= max,
    'plan 应含 ' + min + ' 至 ' + max + ' 个操作',
  );
  return Array.from(plan, (command, i) => {
    const { fields } = steps[i] ?? steps[0];
    check(command && typeof command === 'object' && !Array.isArray(command), '操作必须是对象');
    check(
      Object.keys(command).every((key) => Object.hasOwn(fields, key)),
      '含未定义操作参数',
    );
    const clean = {};
    for (const [key, rule] of Object.entries(fields)) {
      const value = Object.hasOwn(command, key) ? command[key] : rule.default;
      check(
        rule.enum
          ? rule.enum.includes(value)
          : Number.isFinite(value) &&
              value >= rule.min &&
              value <= rule.max &&
              (!rule.integer || Number.isInteger(value)),
        '操作 ' + (i + 1) + ' 参数 ' + key + ' 缺失或超出范围',
      );
      clean[key] = value;
    }
    if (clean.timingMode === 'custom') check(Object.hasOwn(command, 'customTime'), 'custom 需要 customTime');
    else check(!clean.customTime, '非 custom 时不能指定非零 customTime');
    return clean;
  });
}
function answer(item) {
  const { steps } = actions(item.scenario);
  return validate(
    item,
    item.scenario.refBurns.map((b, i) => pick(b, Object.keys((steps[i] ?? steps[0]).fields).join(' '))),
  );
}
function physics(sc) {
  const p = {
    model: '地心惯性系二体模型，瞬时脉冲',
    frame: 'RTN 正交系，R 径向向外，N 沿角动量，T=N×R',
    mu: k.MU,
    radius: k.RE,
    atmosphereKm: k.ATM_ALT_KM,
    g0: k.G0,
    units:
      '距离及高度 km，速度 km/s，Δv m/s，时间 s，质量 kg，isp s，μ km³/s²，g0 m/s²。phase、initNu、initOmega 为 rad，Deg 后缀为度。',
    mass: '初始质量为干质量加燃料预算。脉冲后质量 m exp(−|Δv|/(isp g0))。',
  };
  if (sc.bodyId)
    Object.assign(p, {
      model: '目标天体惯性系二体模型，r0 和 v0 是初始状态。首次近心点制动，安全半径见 hazard.radius。',
      mu: sc.body.mu,
      radius: sc.body.radius,
      atmosphereKm: sc.body.atmKm,
    });
  if (['lunar', 'freeReturn'].includes(sc.type))
    Object.assign(p, {
      model: '地心惯性系共面圆型限制性三体，初始航天器在 +X，速度沿 +Y，月球初相位自 +X 逆时针',
      moonMu: k.MOON_MU,
      moonRadius: k.MOON_R,
      moonDistance: k.MOON_D,
      moonRadSec: k.MOON_RATE,
    });
  if (sc.type === 'reentry')
    Object.assign(p, {
      model:
        '赤道无升力弹道再入，空气随地球自转，入界后密度指数衰减，伞面积按展开比例平方增长；maxOpenSpeed、maxTouchSpeed 用 m/s',
      air: {
        ...k.standardAir,
        densityKgM3: 1.225,
        rotationRadSec: k.EARTH_RATE,
        units: '标高 km，等效阻力面积 m²，充气时间 s',
      },
    });
  if (sc.type === 'docking')
    Object.assign(p, {
      model:
        'Hill 相对运动，lead、lower 为 m，maxSpeed 为 cm/s。初态 (−lower,−lead)，沿迹速度 1.5 n lower，追至落后 3500 m 转远程交会。400/30/5 m 分别停泊 45/30/20 s，近距段按 3u²−2u³ 插值，u 为时间比例，80 个中点积分控制消耗。偏差与修正相加。接触后软捕获耗时 0.16 m / 接触速度，再锁定 12 s、组合飞行 30 s。',
      frame: '目标星局部系，X 径向，Y 沿迹',
    });
  if (['landing', 'asteroid', 'l1'].includes(sc.type)) {
    delete p.mu;
    delete p.radius;
    delete p.atmosphereKm;
    p.frame = sc.description;
    p.model = {
      landing: '恒重力 1.62 m/s²，位置 m，速度 m/s，水平制动持续 10 s',
      asteroid: '匀速直线，自转与引力忽略',
      l1: '日地 L1 平面线性化，质量比 3.00348e-6，公转周期 365.256 天，标称 X 振幅 3000 km。biasX/Y、driftTol 为 m/s',
    }[sc.type];
  }
  if (sc.type === 'l1')
    Object.assign(p, {
      frame: '日地旋转系，X 向地球，Y 沿地球公转方向',
      dynamics:
        'n=2π/(365.256×86400)，μ 为质量比，d 为地球到 L1 距离（AU），满足 1−μ−d−(1−μ)/(1−d)²+μ/d²=0。c=(1−μ)/(1−d)³+μ/d³。偏差 x″=2ny′+n²(1+2c)x，y″=−2nx′+n²(1−c)y，初始位置偏差为零，RK4 每步一小时。',
    });
  if (['geo', 'constellation'].includes(sc.type))
    p.model += '，startLon、shift、tol 为度，调相后自动反向圆化';
  return p;
}
export function describe(item, practice = false) {
  const { scenario: sc, type, difficulty, bodyId, goal, constraints } = item;
  const q = {
    type,
    difficulty,
    bodyId,
    goal,
    description: sc.description,
    initial: initial(sc),
    physics: physics(sc),
    actions: actions(sc),
    constraints,
    scoring:
      '须在飞行时限及预算内通过全部约束且操作时机有效。未达标计 0。达标后耗油与基准之比 x ≤ 1.005 得 100，否则 round(max(60,100 exp(−1.35(x−1))))。',
  };
  if (practice === true) {
    q.answer = answer(item);
    q.guide = k.buildPrincipleGuide(sc, k.resolveAndSimulate(sc, sc.refBurns), sc.refBurns);
    q.hint = sc.hint ?? q.guide.intuition;
  }
  return structuredClone(q);
}
export function workbench(item, plan) {
  const burns = validate(item, plan).map((b, i) => {
    const id = 'b-' + (i + 1);
    if (k.extendedTypes.includes(item.type)) return { id: 'mission', ...b };
    if (item.type === 'docking') return { id: 'dock', ...b };
    const timingMode = i === 0 ? 'now' : item.type === 'lunar' ? 'perilune' : 'periapsis';
    return { id, enabled: true, dvR: 0, dvN: 0, timingMode, ...b };
  });
  return {
    seed: item.seed,
    scenarioType: item.type,
    difficulty: item.difficulty,
    bodyId: item.bodyId,
    burns,
  };
}
function run(item, plan) {
  const { burns } = workbench(item, plan);
  const res = k.resolveAndSimulate(item.scenario, burns);
  if (typeof res.passed !== 'boolean' || (res.passed && !Number.isFinite(res.score)))
    throw Error('未取得有效仿真结果');
  return { res, burns };
}
// Compute deviations from measured values, never expose the kernel's instructional tips.
function deviation(sc, res, burns, c) {
  const fallback = { diffText: c.passed ? '达标' : '未达标' };
  function delta(value, base, unit, kind = '目标') {
    if (!Number.isFinite(value) || !Number.isFinite(base)) return fallback;
    const difference = value - base;
    return {
      difference,
      unit,
      baseline: base,
      diffText:
        '相对' + kind + ' ' + (difference > 0 ? '+' : '') + Number(difference.toFixed(5)) + ' ' + unit,
    };
  }
  const upper = (v, b, u) => delta(v, b, u, '上限');
  const lower = (v, b, u) => delta(v, b, u, '下限');
  switch (c.key) {
    case 'ha':
    case 'hp': {
      const orbit = sc.type === 'lunar' || sc.bodyId ? res.orbit : res.finalElements;
      const value = orbit?.[c.key];
      if (sc.type === 'deorbit') return upper(value, k.ATM_ALT_KM, 'km');
      const target = sc.bodyId
        ? c.key === 'hp'
          ? sc.targetHp
          : sc.targetHa
        : (sc.lunarAlt ?? sc.keepAltKm ?? sc.targetAltKm);
      return delta(value, target, 'km');
    }
    case 'fuel':
    case 'c-6':
      if (res.fuelFailure?.requiredKg != null)
        return delta(
          res.fuelFailure.requiredKg,
          res.fuelFailure.availableKg ?? sc.fuelBudgetKg,
          'kg',
          '本次可用燃料',
        );
      if (res.fuelFailure && res.totalFuelUsed <= sc.fuelBudgetKg) return { diffText: '燃料不足' };
      return upper(res.totalFuelUsed, sc.fuelBudgetKg, 'kg');
    case 'arrival':
      // Post-capture verification can continue past the arrival deadline.
      return res.arrived ? upper(res.encounter?.t, sc.deadlineSec, 's') : fallback;
    case 'entry':
      if (!['deorbit', 'freeReturn'].includes(sc.type)) return fallback;
      return upper(res.entryEvent?.time, sc.deadlineSec, 's');
    case 'bound':
      return upper(res.orbit?.energy, 0, 'km²/s²');
    case 'keep': {
      // Check both the flown arc and the final osculating orbit. A short
      // observation window need not contain either apsis of the final orbit.
      const low = sc.keepAltKm - sc.keepTolKm,
        high = sc.keepAltKm + sc.keepTolKm;
      const orbit = res.finalElements;
      const edges = [
        ['途中最低', res.minAltAll, low, 1],
        ['途中最高', res.maxAltAll, high, -1],
        ['末轨近地点', orbit.hp, low, 1],
        ['末轨远地点', orbit.ha, high, -1],
      ].filter(([, v]) => Number.isFinite(v));
      const margins = edges.map(([label, value, base, sign]) => ({
        label,
        ...delta(value, base, 'km', sign === 1 ? '下限' : '上限'),
      }));
      const closest = edges.reduce(
        (best, [, v, b, sign], i) => ((v - b) * sign < best.gap ? { gap: (v - b) * sign, i } : best),
        { gap: Infinity },
      );
      if (closest.i === undefined) return fallback;
      const { label, ...critical } = margins[closest.i];
      return { ...critical, diffText: label + critical.diffText, margins };
    }
    case 'safe':
      if (sc.bodyId)
        return !res.crashed && res.orbit
          ? lower(Math.min(res.approachAlt, res.orbit.hp), sc.hazard.alt, 'km')
          : fallback;
      if (sc.type === 'lunar') return fallback;
      if (sc.type === 'asteroid') return lower(res.encounter.alt, 20, 'km');
      return lower(res.minAltAll, k.ATM_ALT_KM, 'km');
    case 'photo':
      return res.photo ? delta(res.lag, 0, 's', '最近点') : fallback;
    case 'altitude':
      return delta(res.encounter.alt, sc.targetAlt, 'km');
    case 'peak':
      return upper(res.peak, sc.tol, 'km');
    case 'drift':
      return upper(res.final.drift, sc.driftTol, 'm/s');
    case 'miss':
      return res.landed ? delta(res.miss, 0, 'm') : fallback;
    case 'speed':
      return res.landed ? upper(res.final.down, sc.speedLimit, 'm/s') : fallback;
    case 'cross':
      return upper(Math.abs(res.final.vx), 1, 'm/s');
    case 'touch':
      if (sc.type === 'landing' && !res.landed) return fallback;
      return sc.type === 'landing'
        ? upper(res.endTime, sc.deadlineSec, 's')
        : upper(res.landing?.speed, sc.maxTouchSpeed, 'm/s');
    case 'load':
      return res.entryEvent ? upper(res.peakG, sc.maxG, 'g') : fallback;
    case 'chute':
      return upper(res.openAttempt?.speed, sc.maxOpenSpeed, 'm/s');
    case 'deploy':
      return sc.type === 'constellation' ? delta(res.final.positions.length, sc.count, '星') : fallback;
    case 'hold':
      return res.complete ? lower((res.endTime - res.last) / sc.period, 1, '圈') : fallback;
    case 'phase':
      return res.complete ? upper(res.error, sc.tol, '°') : fallback;
    case 'angle':
      return delta(res.angle, -6.5, '°');
    case 'planeAngle':
      return upper(res.planeAngleDeg, sc.angleTolDeg, '°');
    case 'dca':
      return lower(res.debrisProfile.dcaKm, sc.safeDistKm, 'km');
    case 'flyby':
      if (!res.arrived) return fallback;
      return res.approachAlt < 1550 ? lower(res.approachAlt, 100, 'km') : upper(res.approachAlt, 3000, 'km');
    case 'c-1':
      return res.reachedGate ? delta(100 * res.offset, 0, 'cm') : fallback;
    case 'c-2':
      return res.reachedGate ? delta(res.yaw, 0, '°') : fallback;
    case 'c-3':
      if (!res.reachedGate) return fallback;
      return burns[0].speed < 3
        ? lower(burns[0].speed, 3, 'cm/s')
        : upper(burns[0].speed, sc.maxSpeed, 'cm/s');
    case 'c-5':
      return upper(res.endTime, sc.deadlineSec, 's');
    default:
      return fallback;
  }
}
export function simulate(item, plan, practice = false) {
  const sc = item.scenario,
    { res, burns } = run(item, plan);
  const constraints = k.buildMissionConstraintsView(sc, res).items.map((c) => ({
    ...pick(c, 'key label targetText actualText passed'),
    ...deviation(sc, res, burns, c),
  }));
  const actual = pick(
    res,
    'endTime peak lag crashed landed miss error interval complete gaps angle status approachAlt approachSpeed captured arrived minAltAll maxAltAll planeAngleDeg lastBurnTime timingError nodeError lateBurn peakG peakHeat openTime landing openAttempt offset yaw go withdrew reachedGate releaseOK',
  );
  if (sc.type === 'reentry' && res.landing) actual.touchdownTime = res.landing.time;
  if (res.debrisProfile) Object.assign(actual, pick(res.debrisProfile, 'dcaKm tcaSec'));
  if (res.finalElements) actual.elements = pick(res.finalElements, 'hp ha incDeg e a');
  if (res.entryEvent) actual.entryTime = res.entryEvent.time;
  if (res.encounter) actual.encounter = pick(res.encounter, 't alt speed');
  return {
    passed: res.passed,
    score: res.score ?? 0,
    constraints,
    actual,
    units: {
      time: 's',
      distance: 'km',
      speed: 'km/s',
      angle: '°',
      totalFuelUsed: 'kg',
      totalDvMs: 'm/s',
      ...(sc.type === 'reentry'
        ? { peakG: 'g', peakHeat: '相对热指标', 'landing.speed': 'm/s', 'openAttempt.speed': 'm/s' }
        : {}),
      ...(sc.type === 'landing' ? { miss: 'm' } : {}),
      ...(sc.type === 'docking' ? { offset: 'm', yaw: '°' } : {}),
      ...(['geo', 'constellation'].includes(sc.type) ? { gaps: '°', error: '°' } : {}),
    },
    resources: pick(res, 'totalFuelUsed totalDvMs fuelFailure'),
    ...(practice === true ? { diagnosis: k.diagnosePrinciple(sc, res, burns) } : {}),
  };
}
export function replay(item, plan, instructor = true) {
  const sc = item.scenario,
    { res, burns } = run(item, plan);
  const radius =
    sc.body?.radius ??
    (sc.type === 'asteroid' ? sc.radius : ['landing', 'docking', 'l1'].includes(sc.type) ? 0 : k.RE);
  const times = new Set(Array.from({ length: 601 }, (_, i) => res.endTime * (i / 600)));
  for (const b of res.resolvedBurns) times.add(b.time);
  const points = [...times]
    .sort((a, b) => a - b)
    .map((t) => {
      const s = res.stateAt(t);
      let r = s.r,
        target,
        alt = null,
        speed = null;
      if (r) {
        alt = Math.hypot(...r) - radius;
        speed = sc.type === 'reentry' ? s.speed : Math.hypot(...s.v) * 1000;
        if (['freeReturn', 'lunar'].includes(sc.type)) target = k.moonAt(sc, t).r;
        if (sc.type === 'debris') target = k.propagateTwoBody3D(sc.debrisR0, sc.debrisV0, t).r;
        if (sc.type === 'constellation') target = s.positions[0];
      } else if (sc.type === 'l1') {
        r = [s.x, s.y, 0];
        target = [s.nominal.x, s.nominal.y, 0];
      } else if (sc.type === 'asteroid') {
        r = [s.x, s.y, 0];
        alt = s.alt;
        speed = s.speed * 1000;
      } else {
        r = [s.x / 1000, (s.h ?? s.y) / 1000, 0];
        speed = Math.hypot(s.vx, s.down ?? s.vy);
        if (sc.type === 'landing') {
          alt = s.h / 1000;
          target = [sc.targetX / 1000, 0, 0];
        } else target = [0, 0, 0];
      }
      return { t, r, target, alt, speed, fuel: s.fuelSoFar, dv: s.dvSoFar };
    });
  const result = {
    points,
    radius,
    unit: 'km',
    speedUnit: 'm/s',
    burns: res.resolvedBurns.map((b) => pick(b, 'time dvMagMs')),
  };
  if (instructor === true) {
    const d = k.diagnosePrinciple(sc, res, burns);
    result.diagnosis = d.title + '。' + d.body;
  }
  return result;
}
