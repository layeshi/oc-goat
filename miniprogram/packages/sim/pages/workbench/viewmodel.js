'use strict';

/**
 * Pure, deterministic ViewModel builder for the Mini Program 3D Workbench.
 * Covers all 15 scenarios (plus Lesson 01 stages 1-3 and all 24 solar bodies)
 * in both Basic (入门) and Pro (进阶) control modes.
 */
const physics = require('../../../../core/physics.js');
const catalog = require('../../../../core/catalog.js');

const {
  MU, RE, ATM_ALT_KM, RAD2DEG,
  SCENARIO_META, SOLAR_BODY_LIST, MOON_MU, MOON_R, standardAir,
  v3Norm, v3Sub, propagateTwoBody3D, moonRelative,
  missionFields, extendedTypes, canSimplify, planeRotation,
  referenceAnswer, longitudeError, formatTimeMMSS, signedValue,
  fuelFailureText, lunarApproach, planetaryApproach,
  buildMissionConstraintsView, buildPrincipleGuide, principleMathParts,
} = physics;

function isPlanetaryType(t) { return t === 'planet' || t === 'moon'; }
function isMissionType(t) { return extendedTypes.includes(t); }
function isDeepType(t) { return t === 'l1' || t === 'asteroid'; }
function isLongClock(t) {
  return ['lunar', 'freeReturn', 'geo', 'constellation', 'planet', 'moon'].includes(t);
}

function firstStepOf(state) {
  return state.mode === 'lesson' && state.lessonStage === 1;
}

function stepReadyOf(state) {
  if (!firstStepOf(state) || !state.simResult) return false;
  const haC = state.simResult.constraints.find((c) => c.key === 'ha');
  return !state.simResult.fuelFailure && !!(haC && haC.passed);
}

/**
 * Scale floating-point slider range to integer steps so WeChat <slider>
 * never loses decimal precision (e.g., 0.001 m/s for lunar/planetary B1).
 */
function makeSliderField({
  key, label, value, min, max, step, unit = '', digits, accent = 'cyan',
  nudges = null, disabled = false, info = '',
}) {
  const prec = digits != null ? digits : Math.max(0, Math.round(-Math.log10(step)));
  const scale = Math.pow(10, prec);
  const clamped = Math.max(min, Math.min(max, Number(value) || 0));
  const sMin = Math.round(min * scale);
  const sMax = Math.round(max * scale);
  const sStep = Math.max(1, Math.round(step * scale));
  const sVal = Math.round(clamped * scale);
  const mid = Number(((min + max) / 2).toFixed(prec));
  return {
    key,
    label,
    value: clamped,
    valueText: clamped.toFixed(prec),
    min,
    max,
    mid,
    step,
    digits: prec,
    unit,
    accent,
    disabled: !!disabled,
    info,
    sMin,
    sMax,
    sStep,
    sVal,
    sScale: scale,
    nudges: Array.isArray(nudges)
      ? nudges.map((n) => ({
          delta: n,
          label: n === 0 ? (min > 0 ? '居中' : '归零') : (n > 0 ? '+' + n : String(n)),
        }))
      : [],
  };
}

function dockEditable(key, at) {
  if (key === 'speed' || key === 'retreat') return true;
  if (key === 'approachSec') return at === 2;
  return key !== 'minutes' && at <= 4;
}

function returnEventsList(r) {
  return [
    ['离轨点火', r.burnTime],
    ['120 km 入界', r.entryEvent && r.entryEvent.time],
    ['热峰', r.heatTime],
    ['过载峰', r.peakTime],
    ['开伞点', r.openAttempt && r.openAttempt.time],
    ['着陆', r.landing && r.landing.time],
  ].filter((item) => item[1] != null);
}

function buildMissionTelemetry(state, live) {
  const sc = state.scenario;
  const r = state.simResult;
  const planning = state.simStatus === 'planning';
  const deg = (x) => signedValue(x, 2) + '°';
  let cards, preview, stage;

  if (sc.type === 'l1') {
    cards = [
      { label: '距 L1 点', value: Math.hypot(live.x, live.y).toFixed(0), unit: 'km', badge: '', badgeOk: true },
      { label: '位置偏差', value: live.error.toFixed(1), unit: 'km', badge: '', badgeOk: true },
      { label: '速度偏差', value: live.drift.toFixed(3), unit: 'm/s', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '最大位置偏差', value: r.peak.toFixed(1) + ' km' },
      { label: '末端速度偏差', value: r.final.drift.toFixed(3) + ' m/s' },
    ];
    stage = '轨道维持 · ' + (live.t / 86400).toFixed(1) + ' 天';
  } else if (sc.type === 'asteroid') {
    cards = [
      { label: '距小行星表面', value: live.alt.toFixed(2), unit: 'km', badge: '', badgeOk: true },
      { label: '相对速率', value: live.speed.toFixed(3), unit: 'km/s', badge: '', badgeOk: true },
      { label: '拍摄状态', value: !r.photo ? '无法拍摄' : live.t >= r.photo.t ? '已拍摄' : '待拍摄', unit: '', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '最近点高度', value: r.crashed ? '撞击' : r.encounter.alt.toFixed(2) + ' km' },
      { label: '拍摄时差', value: r.photo ? signedValue(r.lag, 2) + ' s' : '—' },
    ];
    stage = live.t < r.encounter.t ? '接近小行星' : r.crashed ? '撞击' : '飞离小行星';
  } else if (sc.type === 'landing') {
    cards = [
      { label: '月面高度', value: live.h.toFixed(1), unit: 'm', badge: '', badgeOk: true },
      { label: '下降速度', value: live.down.toFixed(2), unit: 'm/s', badge: '', badgeOk: true },
      { label: '水平速度', value: live.vx.toFixed(1), unit: 'm/s', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '落点偏差', value: r.landed ? signedValue(r.miss) + ' m' : '—' },
      { label: '触地垂速', value: r.landed ? r.final.down.toFixed(2) + ' m/s' : '超时' },
    ];
    stage = live.h === 0 ? (r.crashed ? '硬着陆' : '已触地') : `${live.stage} · 距目标 ${(sc.targetX - live.x).toFixed(1)} m`;
  } else if (sc.type === 'freeReturn') {
    const rel = moonRelative(sc, live);
    cards = [
      { label: '距月面', value: Math.max(0, rel.altitude).toFixed(0), unit: 'km', badge: '', badgeOk: true },
      { label: '距地表', value: live.elements.alt.toFixed(0), unit: 'km', badge: '', badgeOk: true },
      { label: '地心速率', value: live.elements.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '近月高度', value: r.arrived ? r.approachAlt.toFixed(1) + ' km' : r.status },
      { label: '入界角', value: r.angle == null ? '—' : deg(r.angle) },
    ];
    stage = live.t >= r.endTime ? r.status : (r.encounter && live.t < r.encounter.t ? '飞向月球' : '无动力返航');
  } else if (sc.type === 'geo') {
    const lonE = longitudeError(live.longitude);
    cards = [
      { label: '星下点经度', value: Math.abs(lonE).toFixed(2) + (lonE < 0 ? '° W' : '° E'), unit: '', badge: '', badgeOk: true },
      { label: '目标偏差', value: deg(live.delta), unit: '', badge: '', badgeOk: true },
      { label: '距地高度', value: live.elements.alt.toFixed(0), unit: 'km', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '定点偏差', value: r.complete ? r.error.toFixed(3) + '°' : '未完成' },
      { label: '漂移用时', value: formatTimeMMSS(Math.min(r.last, r.endTime), true) },
    ];
    stage = live.released ? '定点保持' : '经度漂移';
  } else {
    cards = [
      { label: '已入列', value: `${live.positions.length} / ${sc.count}`, unit: '', badge: '', badgeOk: true },
      { label: '调相星高度', value: live.elements.alt.toFixed(1), unit: 'km', badge: '', badgeOk: true },
      { label: '轨道速率', value: live.elements.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true },
    ];
    preview = [
      { label: '最大间隔误差', value: r.complete ? r.error.toFixed(3) + '°' : '未完成' },
      { label: '部署用时', value: formatTimeMMSS(Math.min(r.last, r.endTime), true) },
    ];
    stage = live.positions.length === sc.count ? '组网结束' : '分批入列';
  }

  const dispFuel = planning ? r.totalFuelUsed : live.fuelSoFar;
  const dispDv = planning ? r.totalDvMs : live.dvSoFar;
  const longC = sc.type !== 'landing' && sc.type !== 'asteroid';
  const passText = r.passed
    ? '满足目标'
    : r.fuelFailure
    ? '推进剂不足'
    : r.crashed
    ? (sc.type === 'asteroid' ? '撞击小行星' : '撞击月球')
    : r.totalFuelUsed > sc.fuelBudgetKg
    ? '燃料超支'
    : '待调整';

  return {
    cards,
    fuelLabel: planning ? '预计 / 预算' : '实耗 / 预算',
    fuelUsed: dispFuel.toFixed(2),
    fuelBudget: sc.fuelBudgetKg.toFixed(1),
    fuelOver: dispFuel > sc.fuelBudgetKg,
    dvTotal: `Δv ${dispDv.toFixed(1)} m/s`,
    prev1: preview[0],
    prev2: preview[1],
    prevFuelLabel: r.fuelFailure ? '已接受指令燃耗' : '预计燃耗',
    prevFuel: r.totalFuelUsed.toFixed(2) + ' kg',
    prevFuelOver: r.totalFuelUsed > sc.fuelBudgetKg,
    passGood: !!r.passed,
    passText,
    altLive: stage,
    timeCurrent: 'T+' + formatTimeMMSS(state.simTime, longC),
    timeMax: 'T+' + formatTimeMMSS(sc.deadlineSec, longC),
    dockInfo: null,
    returnEvents: [],
  };
}

function buildDockTelemetry(state, live) {
  const sc = state.scenario;
  const r = state.simResult;
  const planning = state.simStatus === 'planning';
  const i = r.phases.indexOf(live.stage);
  const names = ['追赶', '交会', '400m', '接近', '30m', '对准', '5m'].concat(
    r.go ? ['靠拢', '捕获', '锁紧', '组合'] : ['撤离', '停泊']
  );

  const statusText = r.fuelFailure && live.t >= r.endTime
    ? '推进剂不足 · ' + r.fuelFailure.name + '未执行'
    : live.lock === 1
    ? '机械锁紧 · 组合体飞行'
    : live.lock > 0
    ? '锁紧进度 ' + Math.round(live.lock * 100) + '%'
    : i === 8 && r.go
    ? '捕获环缓冲'
    : i >= 6 && !r.go && !r.fuelFailure
    ? '停止对接 · 返回 30 m'
    : i >= 4
    ? `径向 ${(live.x * 100).toFixed(1)} cm · 夹角 ${live.angle.toFixed(1)}°`
    : `径向 ${live.x.toFixed(0)} m · 沿轨 ${live.y.toFixed(0)} m`;

  const dispFuel = planning ? r.totalFuelUsed : live.fuelSoFar;
  const dispDv = planning ? r.totalDvMs : live.dvSoFar;

  const passText = r.passed
    ? '满足目标'
    : r.fuelFailure
    ? '推进剂不足'
    : r.withdrew
    ? (state.burns[0].retreat ? '主动撤离' : '保护撤离')
    : r.endTime > sc.deadlineSec
    ? '任务超时'
    : '燃料超支';

  return {
    cards: [
      {
        label: '接口距离',
        value: live.distance >= 1000 ? (live.distance / 1000).toFixed(2) : live.distance.toFixed(2),
        unit: live.distance >= 1000 ? 'km' : 'm',
        badge: '',
        badgeOk: true,
      },
      {
        label: '轴向接近速度',
        value: (live.vy * 100).toFixed(1),
        unit: 'cm/s',
        badge: '',
        badgeOk: true,
      },
      {
        label: '相对速率',
        value: Math.hypot(live.vx, live.vy).toFixed(3),
        unit: 'm/s',
        badge: '',
        badgeOk: true,
      },
    ],
    fuelLabel: planning ? '预计 / 预算' : '实耗 / 预算',
    fuelUsed: dispFuel.toFixed(2),
    fuelBudget: sc.fuelBudgetKg.toFixed(1),
    fuelOver: dispFuel > sc.fuelBudgetKg,
    dvTotal: `Δv ${dispDv.toFixed(2)} m/s`,
    prev1: { label: '任务用时', value: formatTimeMMSS(r.endTime) },
    prev2: { label: '最终状态', value: r.fuelFailure ? '推进剂不足' : r.go ? '机械锁紧' : '撤离停泊' },
    prevFuelLabel: r.fuelFailure ? '已接受指令燃耗' : '预计燃耗',
    prevFuel: r.totalFuelUsed.toFixed(2) + ' kg',
    prevFuelOver: r.totalFuelUsed > sc.fuelBudgetKg,
    passGood: !!r.passed,
    passText,
    altLive: `${i + 1}/${r.phases.length} ${live.stage.name}`,
    timeCurrent: 'T+' + formatTimeMMSS(live.t),
    timeMax: 'T+' + formatTimeMMSS(sc.deadlineSec),
    dockInfo: {
      phaseTitle: `${i + 1} / ${r.phases.length} ${live.stage.name}`,
      status: statusText,
      activeIdx: i,
      steps: r.phases.map((p, idx) => ({
        idx,
        label: names[idx] || p.name,
        t0: p.t0,
        active: idx === i,
        complete: idx < i,
      })),
    },
    returnEvents: [],
  };
}

function buildTelemetry(state) {
  const sc = state.scenario;
  const res = state.simResult;
  if (!sc || !res) return null;
  const live = res.stateAt(state.simTime);

  if (isMissionType(sc.type)) return buildMissionTelemetry(state, live);
  if (sc.type === 'docking') return buildDockTelemetry(state, live);

  const dispEl = live.elements;
  const planning = state.simStatus === 'planning';
  const cards = [];
  let prev1 = { label: '近地点', value: '—' };
  let prev2 = { label: '远地点', value: '—' };
  let returnEvents = [];
  let liveAir = '';

  if (sc.type === 'reentry') {
    cards.push(
      {
        label: '距地高度',
        value: dispEl.alt < 1 ? (dispEl.alt * 1000).toFixed(0) : dispEl.alt.toFixed(1),
        unit: dispEl.alt < 1 ? 'm' : 'km',
        badge: '',
        badgeOk: true,
      },
      { label: '实时过载', value: live.loadG.toFixed(2), unit: 'g', badge: '', badgeOk: true },
      {
        label: '相对大气速率',
        value: live.speed >= 1000 ? (live.speed / 1000).toFixed(2) : live.speed.toFixed(1),
        unit: live.speed >= 1000 ? 'km/s' : 'm/s',
        badge: '',
        badgeOk: true,
      }
    );
    prev1 = { label: '峰值过载', value: res.entryEvent ? res.peakG.toFixed(2) + ' g' : '—' };
    prev2 = { label: '触地速率', value: res.landing ? res.landing.speed.toFixed(2) + ' m/s' : '未触地' };
    const evs = returnEventsList(res);
    let activeEvIdx = -1;
    for (let k = 0; k < evs.length; k++) {
      if (evs[k][1] <= live.t + 0.5) activeEvIdx = k;
    }
    returnEvents = evs.map(([name, t], idx) => ({
      name,
      time: t,
      timeText: formatTimeMMSS(t),
      active: idx === activeEvIdx,
    }));
    liveAir = `${(live.dynamicPressure / 1000).toFixed(2)} kPa / ${(live.inflation * 100).toFixed(1)}%`;
  } else if (isPlanetaryType(sc.type)) {
    const body = sc.body;
    const fmtK = (v) => (body.id === 'phobos' ? v.toFixed(2) : v.toFixed(v < 10000 ? 1 : 0));
    const fmtV = (v) => (body.id === 'phobos' ? (v * 1000).toFixed(2) : v.toFixed(3));
    const spdUnit = body.id === 'phobos' ? 'm/s' : 'km/s';
    cards.push(
      { label: `距${body.short}表面`, value: fmtK(Math.max(0, dispEl.alt)), unit: 'km', badge: '', badgeOk: true },
      { label: `相对${body.short}速率`, value: fmtV(dispEl.vMag), unit: spdUnit, badge: '', badgeOk: true },
      { label: '轨道态势', value: dispEl.isElliptical ? '环绕' : '双曲', unit: `e=${dispEl.e.toFixed(2)}`, badge: '', badgeOk: true }
    );
    prev1 = { label: '捕获近心点', value: res.orbit ? fmtK(res.orbit.hp) + ' km' : '—' };
    prev2 = { label: '捕获远心点', value: !res.orbit ? '—' : res.orbit.isElliptical ? fmtK(res.orbit.ha) + ' km' : '未捕获' };
  } else if (sc.type === 'lunar') {
    const rel = moonRelative(sc, live);
    cards.push(
      { label: '距月面高度', value: Math.max(0, rel.altitude).toFixed(rel.altitude < 10000 ? 1 : 0), unit: 'km', badge: '', badgeOk: true },
      { label: '月心相对速率', value: v3Norm(rel.v).toFixed(3), unit: 'km/s', badge: '', badgeOk: true },
      { label: '地心速率', value: dispEl.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true }
    );
    prev1 = { label: '制动后近月点', value: res.orbit ? res.orbit.hp.toFixed(1) + ' km' : '—' };
    prev2 = { label: '制动后远月点', value: !res.orbit ? '—' : res.orbit.isElliptical ? res.orbit.ha.toFixed(1) + ' km' : '未捕获' };
  } else if (sc.type === 'transfer') {
    const tLow = sc.targetAltKm - sc.tolKm;
    const tHigh = sc.targetAltKm + sc.tolKm;
    const ok1 = dispEl.hp >= tLow && dispEl.hp <= tHigh;
    const ok2 = dispEl.ha >= tLow && dispEl.ha <= tHigh;
    cards.push(
      {
        label: '当前近地点',
        value: Number.isFinite(dispEl.hp) ? dispEl.hp.toFixed(1) : '逃逸',
        unit: Number.isFinite(dispEl.hp) ? 'km' : '',
        badge: ok1 ? '达标' : `${(dispEl.hp < tLow ? dispEl.hp - tLow : dispEl.hp - tHigh).toFixed(0)} km`,
        badgeOk: ok1,
      },
      {
        label: '当前远地点',
        value: Number.isFinite(dispEl.ha) ? dispEl.ha.toFixed(1) : '逃逸',
        unit: Number.isFinite(dispEl.ha) ? 'km' : '',
        badge: ok2 ? '达标' : `${(dispEl.ha < tLow ? dispEl.ha - tLow : dispEl.ha - tHigh).toFixed(0)} km`,
        badgeOk: ok2,
      },
      { label: '实时速率', value: dispEl.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true }
    );
    prev1 = { label: '近地点', value: Number.isFinite(res.finalElements.hp) ? res.finalElements.hp.toFixed(1) + ' km' : '逃逸' };
    prev2 = { label: '远地点', value: Number.isFinite(res.finalElements.ha) ? res.finalElements.ha.toFixed(1) + ' km' : '逃逸' };
  } else if (sc.type === 'deorbit') {
    cards.push(
      {
        label: '理论近地点',
        value: Number.isFinite(dispEl.hp) ? dispEl.hp.toFixed(1) : '逃逸',
        unit: Number.isFinite(dispEl.hp) ? 'km' : '',
        badge: dispEl.hp < ATM_ALT_KM ? '<120km' : `差${(dispEl.hp - ATM_ALT_KM).toFixed(0)}km`,
        badgeOk: dispEl.hp < ATM_ALT_KM,
      },
      {
        label: '预计入界时刻',
        value: res.entryEvent ? 'T+' + formatTimeMMSS(res.entryEvent.time) : '未穿越',
        unit: '',
        badge: res.entryEvent ? '按时穿越' : '未达标',
        badgeOk: !!res.entryEvent,
      },
      { label: '实时速率', value: dispEl.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true }
    );
    prev1 = { label: '理论近地点', value: res.finalElements.hp.toFixed(1) + ' km' };
    prev2 = { label: '穿越时刻', value: res.entryEvent ? 'T+' + formatTimeMMSS(res.entryEvent.time) : '未穿越' };
  } else if (sc.type === 'plane') {
    const low = sc.keepAltKm - sc.keepTolKm;
    const high = sc.keepAltKm + sc.keepTolKm;
    const okKeep = dispEl.hp >= low && dispEl.ha <= high;
    cards.push(
      {
        label: '当前倾角',
        value: dispEl.incDeg.toFixed(2) + '°',
        unit: '',
        badge: `夹角 ${res.planeAngleDeg.toFixed(2)}°`,
        badgeOk: res.planeAngleDeg <= sc.angleTolDeg,
      },
      {
        label: '近 / 远地点',
        value: `${dispEl.hp.toFixed(0)}×${dispEl.ha.toFixed(0)}`,
        unit: 'km',
        badge: okKeep ? '保轨合格' : '偏心拉长',
        badgeOk: okKeep,
      },
      { label: '实时速率', value: dispEl.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true }
    );
    prev1 = { label: '目标面夹角', value: res.planeAngleDeg.toFixed(2) + '°' };
    prev2 = { label: '近 / 远地点', value: `${res.finalElements.hp.toFixed(0)}×${res.finalElements.ha.toFixed(0)} km` };
  } else if (sc.type === 'debris') {
    const debSt = propagateTwoBody3D(sc.debrisR0, sc.debrisV0, state.simTime);
    const liveDist = v3Norm(v3Sub(live.r, debSt.r));
    const safeOk = !res.entryEvent && res.debrisProfile.dcaKm >= sc.safeDistKm;
    cards.push(
      {
        label: res.entryEvent ? '入界前 DCA' : '预测 DCA',
        value: res.debrisProfile.dcaKm.toFixed(1),
        unit: 'km',
        badge: res.entryEvent ? '窗口未完成' : safeOk ? '安全' : '碰撞风险',
        badgeOk: safeOk,
      },
      {
        label: '实时相对距',
        value: liveDist.toFixed(1),
        unit: 'km',
        badge: `TCA ${formatTimeMMSS(res.debrisProfile.tcaSec)}`,
        badgeOk: true,
      },
      { label: '实时速率', value: dispEl.vMag.toFixed(2), unit: 'km/s', badge: '', badgeOk: true }
    );
    prev1 = { label: '预测 DCA', value: res.debrisProfile.dcaKm.toFixed(1) + ' km' };
    prev2 = { label: '近 / 远地点', value: `${res.finalElements.hp.toFixed(0)}×${res.finalElements.ha.toFixed(0)} km` };
  }

  const dispFuel = planning ? res.totalFuelUsed : live.fuelSoFar;
  const dispDv = planning ? res.totalDvMs : live.dvSoFar;
  const ok = stepReadyOf(state) || !!res.passed;
  const fs = firstStepOf(state);
  let passText = res.fuelFailure
    ? '推进剂不足'
    : res.lateBurn
    ? '入界后未执行'
    : res.nodeError
    ? '无唯一交点'
    : res.timingError
    ? '检查点火时间'
    : (sc.type === 'lunar' || isPlanetaryType(sc.type)) && (res.crashed || !res.arrived || (isPlanetaryType(sc.type) && !res.captured))
    ? res.status
    : res.crashed
    ? '进入大气层'
    : res.totalFuelUsed > sc.fuelBudgetKg
    ? '燃料超支'
    : stepReadyOf(state)
    ? '远地点达标'
    : ok
    ? '满足目标'
    : fs
    ? (res.finalElements.ha > 610 ? '远地点偏高' : '待抬升远地点')
    : '待调整';
  if (res.experiment) passText = '实验 · ' + passText;

  const pStageMap = { approach: '进近段', orbit: '捕获环绕', escape: '双曲飞掠', miss: '偏离错过', post: '捕获后轨' };
  const altLive = sc.type === 'reentry'
    ? live.stage
    : isPlanetaryType(sc.type)
    ? `${sc.body.name} · ${pStageMap[live.phase] || res.status} · ${(v3Norm(live.r) / sc.body.radius).toFixed(2)} R`
    : `${sc.type === 'lunar' ? '距地表' : '高度'} ${dispEl.alt.toFixed(1)} km`;

  const longC = sc.type === 'lunar' || isPlanetaryType(sc.type);

  return {
    cards,
    fuelLabel: planning ? '预计 / 预算' : '实耗 / 预算',
    fuelUsed: dispFuel.toFixed(2),
    fuelBudget: sc.fuelBudgetKg.toFixed(1),
    fuelOver: dispFuel > sc.fuelBudgetKg,
    dvTotal: `Δv ${dispDv.toFixed(1)} m/s`,
    prev1,
    prev2,
    prevFuelLabel: res.fuelFailure ? '已接受指令燃耗' : '预计燃耗',
    prevFuel: res.totalFuelUsed.toFixed(2) + ' kg',
    prevFuelOver: res.totalFuelUsed > sc.fuelBudgetKg,
    passGood: ok,
    passText,
    altLive,
    timeCurrent: 'T+' + formatTimeMMSS(state.simTime, longC),
    timeMax: 'T+' + formatTimeMMSS(sc.deadlineSec, longC),
    dockInfo: null,
    returnEvents,
    liveAir,
  };
}

function buildEditorModel(state) {
  const sc = state.scenario;
  const res = state.simResult;
  if (!sc || !res) return { kind: 'empty' };

  const isLesson = state.mode === 'lesson';
  const isBasic = !isLesson && state.control === 'basic';
  const isPro = !isLesson && state.control === 'pro';
  const limited = isBasic && !canSimplify(sc, state.burns);

  if (limited) {
    return {
      kind: 'limited',
      notice: '当前包含进阶指令（如多脉冲、自定义时机、径向分量或模型实验），入门界面已锁定以保留完整方案。',
    };
  }

  // 1. Extended missions (l1, asteroid, landing, geo, constellation, freeReturn)
  if (isMissionType(sc.type)) {
    const b = state.burns[0];
    const fields = missionFields(sc);
    const controls = fields
      .filter((f) => !f[6] || isPro)
      .map(([key, label, min, max, step, unit]) =>
        makeSliderField({ key, label, value: b[key], min, max, step, unit })
      );
    const autoList = fields
      .filter((f) => f[6] && isBasic)
      .map(([key, label, , , , unit]) => `${label} ${b[key]} ${unit}`);
    return {
      kind: 'mission',
      title: sc.goal,
      controls,
      autoNote: autoList.length ? '自动设置 · ' + autoList.join(' · ') : '',
    };
  }

  // 2. Reentry
  if (sc.type === 'reentry') {
    const plan = state.burns[0];
    const controls = [
      makeSliderField({ key: 'brake', label: '制动量 −T', value: -plan.dvT, min: 0, max: 190, step: 0.1, unit: 'm/s', accent: 'amber' }),
      makeSliderField({ key: 'openKm', label: '开伞高度', value: plan.openKm, min: 0.1, max: 12, step: 0.01, unit: 'km', accent: 'cyan' }),
    ];
    if (isPro) {
      controls.push(
        makeSliderField({ key: 'delay', label: '制动前等待', value: plan.delay || 0, min: 0, max: 1800, step: 1, unit: 's', accent: 'sky' })
      );
    }
    const model = plan.model || standardAir;
    const airFields = isPro
      ? [
          { key: 'scaleHeight', label: '大气标高 H', value: model.scaleHeight, min: 6, max: 9, step: 0.1, unit: 'km' },
          { key: 'bodyArea', label: '舱体 Cd·A', value: model.bodyArea, min: 7, max: 15, step: 0.1, unit: 'm²' },
          { key: 'chuteArea', label: '主伞 Cd·A', value: model.chuteArea, min: 500, max: 1100, step: 1, unit: 'm²' },
          { key: 'inflateSec', label: '展开时间', value: model.inflateSec, min: 8, max: 20, step: 0.5, unit: 's' },
        ]
      : [];
    return {
      kind: 'return',
      title: '飞船返回再入',
      isPro,
      controls,
      isExperiment: !!plan.model,
      airFields,
    };
  }

  // 3. Docking
  if (sc.type === 'docking') {
    const plan = state.burns[0];
    const live = res.stateAt(state.simTime);
    const at = res.phases.indexOf(live.stage);
    const lock = state.simStatus === 'paused' && [2, 4, 6].includes(at);
    const specs = [
      ['minutes', '远程交会用时', 'min', 14, 38, 1, plan.minutes],
      ['trim', '径向修正', 'cm', -20, 20, 1, plan.trim],
      ['angle', '轴线角修正', '°', -5, 5, 0.1, plan.angle],
      ['speed', '接触速度', 'cm/s', 1, 20, 1, plan.speed],
      ['approachSec', '400 → 30 m', 's', 400, 1200, 1, plan.approachSec != null ? plan.approachSec : 740],
      ['alignSec', '30 → 5 m', 's', 60, 360, 1, plan.alignSec != null ? plan.alignSec : 180],
    ].filter(([key]) => isPro || key === 'minutes' || key === 'speed');

    const controls = specs.map(([key, label, unit, min, max, step, val]) =>
      makeSliderField({
        key, label, value: val, min, max, step, unit,
        disabled: lock && !dockEditable(key, at),
      })
    );
    const readings = res.constraints.slice(1, 4).map((c, idx) => ({
      label: ['径向余差', '轴线夹角', '接触速度'][idx],
      actual: c.actualText,
      target: c.targetText,
      passed: c.passed,
    }));
    return {
      kind: 'dock',
      title: '交会与对接指令',
      isBasic,
      controls,
      note: isBasic
        ? `自动对准 · 径向 ${signedValue(plan.trim, 0)} cm，轴线 ${signedValue(plan.angle)}°`
        : '目标旋转系 · 径向向外为正，沿轨向前为正。修正量加在初始偏差上。',
      decisionText: res.fuelFailure ? '推进剂不足' : res.go ? '允许靠拢' : plan.retreat ? '主动撤离' : '超限撤离',
      decisionOk: !!res.go,
      readings,
      holdAtGates: !!state.holdAtGates,
      retreat: !!plan.retreat,
      retreatDisabled: lock && !dockEditable('retreat', at),
    };
  }

  // 4. Basic Mode: Planetary / Moon (24 bodies)
  if (isBasic && isPlanetaryType(sc.type)) {
    const b = state.burns[0];
    const body = sc.body;
    const stepHp = body.id === 'phobos' ? 0.5 : 1;
    const minHp = Math.ceil((sc.hazard.alt + (body.id === 'phobos' ? 1 : Math.max(10, body.radius * 0.01))) / stepHp) * stepHp;
    const maxHp = Math.floor((sc.captureMaxR - body.radius) / stepHp) * stepHp;
    const defaultTarget = Math.min(maxHp, Math.max(minHp, Math.round((sc.targetHp + sc.tolHp * 2) / stepHp) * stepHp));
    const targetKm = state.pendingTargetKm != null ? state.pendingTargetKm : (b.targetKm != null ? b.targetKm : defaultTarget);
    const brakeStep = 1 / Math.pow(10, sc.b2Digits);
    const pending = targetKm !== b.targetKm;
    return {
      kind: 'basic_planetary',
      minHp,
      maxHp,
      stepHp,
      targetKm,
      targetText: String(targetKm),
      hazardNote: `安全范围 ${minHp}–${maxHp} km（${sc.hazard.label} ${Math.round(sc.hazard.alt)} km）`,
      b1Status: pending ? '待反算' : `${signedValue(b.dvT, sc.b1Digits)} m/s`,
      canSolveB2: !!res.arrived,
      brakeField: makeSliderField({
        key: 'b2dvT',
        label: '逆向捕获制动 ΔvT',
        value: state.burns[1].dvT,
        min: sc.b2Min,
        max: 0,
        step: brakeStep,
        digits: sc.b2Digits,
        unit: 'm/s',
        accent: 'amber',
      }),
      commandNote: `B1 ${signedValue(b.dvT, sc.b1Digits)} m/s · B2 ${signedValue(state.burns[1].dvT, sc.b2Digits)} m/s · ${res.status}`,
    };
  }

  // 5. Basic Mode: Lunar Transfer
  if (isBasic && sc.type === 'lunar') {
    const b = state.burns[0];
    const targetKm = state.pendingTargetKm != null ? state.pendingTargetKm : (b.targetKm != null ? b.targetKm : Math.min(500, sc.lunarAlt + 80));
    const pending = targetKm !== b.targetKm;
    return {
      kind: 'basic_lunar',
      minHp: 50,
      maxHp: 500,
      stepHp: 1,
      targetKm,
      targetText: String(targetKm),
      b1Status: pending ? '待反算' : `+${b.dvT.toFixed(3)} m/s`,
      canCircularize: !pending && !!res.arrived,
      commandNote: `当前 B1 +${b.dvT.toFixed(3)} m/s · 月心 ΔvT ${signedValue(state.burns[1].dvT)} m/s · ${res.status}`,
    };
  }

  // 6. Basic Mode: Transfer / Plane / Deorbit / Debris
  if (isBasic) {
    const plane = sc.type === 'plane';
    const deorbit = sc.type === 'deorbit';
    const transfer = sc.type === 'transfer';
    const title = plane ? '转面角度 Δi' : deorbit ? '逆向制动量' : transfer ? '分步变轨' : '横向规避增量';
    const unit = plane ? '°' : 'm/s';
    const min = plane ? -16 : deorbit ? 0 : transfer ? -450 : -15;
    const max = plane ? 16 : (transfer || deorbit) ? 450 : 15;
    const step = plane ? 0.01 : 0.1;
    const accent = plane ? 'violet' : deorbit ? 'amber' : 'cyan';

    const channels = state.burns.map((cmd, i) => {
      const value = plane ? +planeRotation(sc, cmd).toFixed(2) : deorbit ? -cmd.dvT : cmd.dvT;
      const label = transfer ? (i ? 'B2 · 圆化轨道' : 'B1 · 改变对侧高度') : plane ? '倾角变化' : deorbit ? '沿 −T 制动' : '沿 T 调整';
      const rb = res.resolvedBurns.find((x) => x.id === cmd.id);
      const info = rb
        ? `T+${formatTimeMMSS(rb.time)} · 耗燃 ${(rb.dm || 0).toFixed(2)} kg${plane ? ` · ΔvN ${signedValue(cmd.dvN, 2)}` : ''}`
        : '等待触发条件';
      return makeSliderField({
        key: String(i),
        label,
        value,
        min,
        max,
        step,
        unit,
        accent,
        info,
      });
    });

    return {
      kind: 'basic_simple',
      title,
      channels,
      showAutoCircular: transfer,
    };
  }

  // 7. Lesson Mode & Pro Mode: Full Multi-Burn RTN Editor
  const lunar = sc.type === 'lunar';
  const planetary = isPlanetaryType(sc.type);
  const plane = sc.type === 'plane';
  const debris = sc.type === 'debris';
  const idx = Math.max(0, state.burns.findIndex((x) => x.id === state.selectedBurnId));
  const b = state.burns[idx] || state.burns[0];

  const center = lunar ? Math.round(sc.refBurns[0].dvT / 10) * 10 : 0;
  const fullDvMax = planetary ? (idx ? 0 : sc.b1Range) : lunar ? (idx ? 0 : center + 60) : isLesson ? 120 : debris ? 60 : 450;
  const fullDvMin = planetary ? (idx ? sc.b2Min : -sc.b1Range) : lunar ? (idx ? -1200 : center - 60) : isLesson ? 0 : -fullDvMax;
  const fine = (lunar || planetary) && idx === 0;
  const precision = planetary ? (idx ? sc.b2Digits : sc.b1Digits) : fine ? 3 : plane ? 4 : 1;
  const unitStep = 1 / Math.pow(10, precision);
  const fineZoomSpan = planetary ? +(Math.min(sc.b1Range, sc.body.b1Step * 25)).toFixed(precision) : 0.1;

  const zoomOn = fine && !!state.fineZoom;
  const dvMin = zoomOn ? Math.max(fullDvMin, +(b.dvT - fineZoomSpan).toFixed(precision)) : fullDvMin;
  const dvMax = zoomOn ? Math.min(fullDvMax, +(b.dvT + fineZoomSpan).toFixed(precision)) : fullDvMax;

  const tName = planetary
    ? (idx ? `${sc.body.short}心逆向制动` : '途中横向修正')
    : lunar
    ? (idx ? '月心横向减速' : '地心横向加速')
    : isLesson
    ? '沿横向加速'
    : '横向速度增量';

  const mkSteps = (s) => [-100 * s, -10 * s, -s, 0, s, 10 * s, 100 * s].map((x) => +(x).toFixed(precision));
  const tSteps = planetary
    ? mkSteps(idx ? sc.body.dvStep : sc.body.b1Step)
    : fine
    ? [-0.1, -0.01, -0.001, 0, 0.001, 0.01, 0.1]
    : debris
    ? [-5, -1, -0.2, 0, 0.2, 1, 5]
    : [-10, -1, -0.1, 0, 0.1, 1, 10];

  const channels = [];
  if (plane) {
    channels.push(
      makeSliderField({
        key: 'dvN', label: '法向速度增量 ΔvN', value: b.dvN || 0,
        min: -2200, max: 2200, step: unitStep, digits: precision, unit: 'm/s', accent: 'violet',
        nudges: [-100, -10, -1, 0, 1, 10, 100],
      })
    );
  }
  channels.push(
    makeSliderField({
      key: 'dvT', label: `${tName} ΔvT`, value: b.dvT || 0,
      min: dvMin, max: dvMax, step: unitStep, digits: precision, unit: 'm/s', accent: 'cyan',
      nudges: tSteps,
    })
  );
  const pRadialLim = planetary ? Math.min(250, sc.b1Range) : 250;
  if (!lunar && (!planetary || idx === 0) && isPro) {
    channels.push(
      makeSliderField({
        key: 'dvR', label: '径向速度增量 ΔvR', value: b.dvR || 0,
        min: -pRadialLim, max: pRadialLim, step: unitStep, digits: precision, unit: 'm/s', accent: 'rose',
      })
    );
  }
  if (!lunar && !planetary && !plane && isPro) {
    channels.push(
      makeSliderField({
        key: 'dvN', label: '法向速度增量 ΔvN', value: b.dvN || 0,
        min: -250, max: 250, step: unitStep, digits: precision, unit: 'm/s', accent: 'violet',
      })
    );
  }

  const timingOptions = !isLesson && !lunar && !planetary
    ? [
        { mode: 'now', label: idx ? '上次后10s' : '立即' },
        ...(plane
          ? [{ mode: 'an', label: '升交点' }, { mode: 'dn', label: '降交点' }]
          : [{ mode: 'apogee', label: '远地点' }, { mode: 'perigee', label: '近地点' }]),
        { mode: 'half', label: '等半圈' },
        { mode: 'full', label: '等一圈' },
        { mode: 'custom', label: '自定义' },
      ].map((o) => ({ ...o, active: o.mode === b.timingMode }))
    : [];

  const rb = res.resolvedBurns.find((x) => x.id === b.id);
  const burnTabs = state.burns.map((burn, i) => {
    const rbi = res.resolvedBurns.find((x) => x.id === burn.id);
    return {
      id: burn.id,
      label: `B${i + 1}`,
      active: i === idx,
      sub: rbi ? `${rbi.dvMagMs.toFixed(1)}` : '待定',
    };
  });

  const delayField = fine
    ? makeSliderField({
        key: 'delay',
        label: planetary ? '修正前等待' : '注入前等待',
        value: b.delay || 0,
        min: 0,
        max: planetary ? Math.floor(sc.approachTime * 0.65) : 600,
        step: 1,
        digits: 0,
        unit: 's',
        accent: 'amber',
      })
    : null;

  const customTimeField = !isLesson && !lunar && !planetary && b.timingMode === 'custom'
    ? makeSliderField({
        key: 'customTime',
        label: '自定义点火时刻 T+',
        value: b.customTime || 0,
        min: 0,
        max: sc.deadlineSec,
        step: 1,
        digits: 0,
        unit: 's',
        accent: 'amber',
      })
    : null;

  const titleName = planetary
    ? (idx ? `${sc.body.short}近心捕获制动` : '进近途中修正')
    : lunar
    ? (idx ? '近月制动' : '地月转移注入')
    : '第' + ['一', '二', '三', '四'][idx] + '次点火';

  return {
    kind: 'advanced',
    showBurnTabs: !(isLesson && state.burns.length === 1),
    canAddBurn: !lunar && !planetary && !isLesson && state.burns.length < 4,
    canDeleteBurn: !lunar && !planetary && !isLesson && state.burns.length > 1,
    burnTabs,
    activeIdx: idx,
    activeBurnId: b.id,
    burnTitle: `B${idx + 1} ${titleName}`,
    burnTimeText: rb ? `T+${formatTimeMMSS(rb.time, lunar || planetary)}` : '未触发',
    burnFuelText: rb ? `燃耗 ${(rb.dm || 0).toFixed(2)} kg` : '',
    timingOptions,
    customTimeField,
    delayField,
    channels,
    showFineZoom: fine,
    fineZoomOn: zoomOn,
    fineZoomLabel: zoomOn ? '恢复全范围' : `局部精调 ±${fineZoomSpan} m/s`,
    showCompensate: plane && idx === 0,
    showLunarCircular: lunar && idx === 1,
    showPlanetaryBrake: planetary && idx === 1,
    coordNote: isPro
      ? (planetary
          ? `${sc.body.short}心 · 点火前 RTN · ${idx ? '首次近心点捕获制动' : '进近途中修正'}`
          : `${lunar && idx ? '月心' : '地心'} · 点火前 RTN`)
      : '',
  };
}

function buildTeachingAndStats(state) {
  const sc = state.scenario;
  const res = state.simResult;
  if (!sc || !res) return { hint: '', chartType: 'none', statCards: [], factBar: '' };

  let hint = '';
  let chartType = 'none';
  let statCards = [];
  let factBar = '';

  if (isPlanetaryType(sc.type)) {
    const body = sc.body;
    const near = res.approachAlt;
    const rp = body.radius + near;
    const vEsc = Math.sqrt((2 * body.mu) / rp);
    const vCirc = Math.sqrt(body.mu / rp);
    const aTgt = (rp + Math.max(rp, body.radius + sc.targetHa)) * 0.5;
    const vTgt = Math.sqrt(body.mu * (2 / rp - 1 / aTgt));
    const fmtSpd = (kmS) => (body.id === 'phobos' ? (kmS * 1000).toFixed(2) + ' m/s' : kmS.toFixed(3) + ' km/s');
    const fmtKm = (km) => (body.id === 'phobos' ? km.toFixed(2) + ' km' : km.toFixed(1) + ' km');
    const aligned = res.arrived && Math.abs(near - sc.targetHp) <= sc.tolHp;

    if (res.passed) hint = `目标 ${sc.goal}。近/远心点均已达标！点击执行仿真，观察探测器被${body.short}引力捕获进入环绕轨道。`;
    else if (res.fuelFailure) hint = `目标 ${sc.goal}。${fuelFailureText(res.fuelFailure)}，请减小速度增量。`;
    else if (res.crashed && !(res.hazardEvent && res.hazardEvent.postBurn)) hint = `进近轨迹过低导致${res.status}！请提高 B1 期望近心高度。`;
    else if (res.crashed && res.hazardEvent && res.hazardEvent.postBurn) hint = `B2 制动过强导致远侧跌入${sc.hazard.label}！请减小逆向制动幅度。`;
    else if (!aligned) hint = `目标 ${sc.goal}。调节 B1 途中修正使近心高度落入 ${sc.targetHp} ± ${sc.tolHp} km 范围。`;
    else if (!res.orbit || !res.orbit.isElliptical) hint = `已安全抵达近心点！当前仍处于双曲线逃逸，请增大 B2 逆向制动（至少减至逃逸速率 ${fmtSpd(vEsc)} 以下）。`;
    else hint = `已被${body.short}捕获，微调 B2 逆向制动使远心点落入 ${sc.targetHa} ± ${sc.tolHa} km。`;

    statCards = [
      { label: '到达近心高度', value: res.arrived ? fmtKm(near) : '—' },
      { label: '到达 / 逃逸速率', value: res.arrived ? `${fmtSpd(res.approachSpeed)} / ${fmtSpd(vEsc)}` : '—' },
      { label: '目标入轨速率', value: res.arrived ? `${fmtSpd(vTgt)} (圆 ${fmtSpd(vCirc)})` : '—' },
    ];
    factBar = `${body.name} (${body.en}) · μ=${body.mu} km³/s² · R=${body.radius} km · ${body.fact}`;
  } else if (sc.type === 'lunar') {
    const vCirc = res.arrived ? Math.sqrt(MOON_MU / (MOON_R + res.approachAlt)) : 0;
    hint = res.passed
      ? `目标环月高度 ${sc.lunarAlt} ± ${sc.tolKm} km。两端高度达标，跟踪检查通过。`
      : res.fuelFailure
      ? fuelFailureText(res.fuelFailure) + '。'
      : !res.arrived
      ? `状态：${res.status}。请调整 B1 注入速度使飞船安全抵达近月点。`
      : `已抵达近月点（${res.approachAlt.toFixed(1)} km），请调整 B2 月心逆向制动完成捕获圆化。`;
    statCards = [
      { label: '近月高度', value: res.arrived ? res.approachAlt.toFixed(1) + ' km' : res.status },
      { label: '到达速率', value: res.arrived ? res.approachSpeed.toFixed(3) + ' km/s' : '—' },
      { label: '当地圆轨速率', value: res.arrived ? vCirc.toFixed(3) + ' km/s' : '—' },
    ];
  } else if (sc.type === 'reentry') {
    const tip = res.fuelFailure
      ? '燃料不足，减小制动量。'
      : !res.entryEvent
      ? '制动不足，未下降穿越 120 km。'
      : res.peakG > sc.maxG
      ? '过载超限，试着减小制动量。'
      : !res.openAttempt
      ? '未能及时降至开伞高度，尝试增加制动量。'
      : res.openTime === null
      ? '开伞时超速，降低开伞高度。'
      : !res.landing
      ? '伞降超时，尝试降低开伞高度。'
      : !res.passed
      ? '触地过快，提高开伞高度。'
      : '方案达标。点击事件可跳至关键时刻。';
    hint = `从 ${sc.initHp} km 圆轨道返回，过载 ≤ ${sc.maxG} g，开伞 ≤ ${sc.maxOpenSpeed} m/s，触地 ≤ ${sc.maxTouchSpeed} m/s。${tip}`;
    statCards = [
      { label: '入界速率', value: res.entryEvent ? (res.stateAt(res.entryEvent.time).speed / 1000).toFixed(2) + ' km/s' : '—' },
      { label: '开伞速率', value: res.openAttempt ? res.openAttempt.speed.toFixed(1) + ' m/s' : '—' },
      { label: '主伞状态', value: !res.openAttempt ? '未到达' : res.openTime === null ? '超速锁止' : res.endTime - res.openTime < res.model.inflateSec ? '未全开' : '已展开' },
    ];
    if (state.control === 'pro' && res.entryEvent) chartType = 'return';
  } else if (sc.type === 'docking') {
    const plan = state.burns[0];
    const issue = res.constraints.find((c) => !c.passed);
    const tip = res.fuelFailure
      ? res.fuelFailure.name + '所需推进剂不足。'
      : plan.retreat
      ? '已安排撤离演练，飞船将在 30 m 处重新停泊。'
      : !issue
      ? '检查通过。开始仿真或点击视图下方阶段查看过程。'
      : !res.go
      ? '修正偏差并检查接触速度，超限将自动撤离。'
      : issue.diffText + '，使方案满足预算和时限。';
    hint = `低轨追赶 ${sc.lead / 1000} km，依次停泊于 400、30 和 5 m。初始偏差 ${signedValue(sc.biasCm, 0)} cm / ${signedValue(sc.biasDeg, 1)}°。${tip}`;
  } else if (isMissionType(sc.type)) {
    hint = sc.hint || sc.goal;
    if (sc.type === 'l1') {
      statCards = [
        { label: '初速偏差 X/Y', value: `${signedValue(sc.biasX, 2)} / ${signedValue(sc.biasY, 2)} m/s` },
        { label: '最大位置偏差', value: res.peak.toFixed(1) + ' km' },
        { label: '末端速度偏差', value: res.final.drift.toFixed(3) + ' m/s' },
      ];
    } else if (sc.type === 'asteroid') {
      statCards = [
        { label: '预计最近点', value: res.crashed ? '撞击' : `T+${res.encounter.t.toFixed(2)} s` },
        { label: '最近高度', value: res.crashed ? '0 km' : res.encounter.alt.toFixed(2) + ' km' },
        { label: '拍摄高度', value: res.photo ? res.photo.alt.toFixed(2) + ' km' : '未拍摄' },
      ];
    } else if (sc.type === 'landing') {
      statCards = [
        { label: '起始高度/下沉', value: `${sc.height} m · ${sc.down} m/s` },
        { label: '预计触地时刻', value: res.landed ? res.endTime.toFixed(2) + ' s' : '超时' },
        { label: '制动后水平速', value: signedValue(res.final.vx, 2) + ' m/s' },
      ];
    } else if (sc.type === 'freeReturn') {
      statCards = [
        { label: '首次近月', value: res.arrived ? formatTimeMMSS(res.encounter.t, true) : res.status },
        { label: '最近月高', value: res.arrived ? res.approachAlt.toFixed(1) + ' km' : '—' },
        { label: '离地注入', value: state.burns[0].dvT.toFixed(3) + ' m/s' },
      ];
    } else {
      const geo = sc.type === 'geo';
      const delta = longitudeError((-360 * res.interval) / sc.period);
      statCards = [
        { label: '调相轨道', value: `${res.orbit.hp.toFixed(0)} × ${res.orbit.ha.toFixed(0)} km` },
        { label: geo ? '预计漂移量' : '释放间隔', value: geo ? signedValue(delta, 2) + '°' : formatTimeMMSS(res.interval, true) },
        { label: geo ? '目标经度' : '最大间隔误差', value: geo ? `${sc.startLon + sc.shift}° E` : (res.complete ? res.error.toFixed(2) + '°' : '未完成') },
      ];
    }
  } else if (sc.type === 'debris') {
    chartType = 'debris';
    hint = res.passed
      ? `最小交会距离 DCA = ${res.debrisProfile.dcaKm.toFixed(1)} km（安全门槛 ${sc.safeDistKm} km），轨道保持在允许高度带内。`
      : `当前预测 DCA = ${res.debrisProfile.dcaKm.toFixed(1)} km（要求 ≥ ${sc.safeDistKm} km）。提前施加微小 ±T 脉冲错开交会时刻。`;
    statCards = [
      { label: '预测 DCA', value: res.debrisProfile.dcaKm.toFixed(1) + ' km' },
      { label: '交会时刻 TCA', value: 'T+' + formatTimeMMSS(res.debrisProfile.tcaSec) },
      { label: '安全门槛', value: `≥ ${sc.safeDistKm} km` },
    ];
  } else if (sc.type === 'transfer') {
    chartType = 'altitude';
    if (firstStepOf(state)) {
      hint = stepReadyOf(state)
        ? '远地点已达 600 ± 10 km！点击「执行仿真」观看升轨过程，再解锁第二次圆化点火。'
        : '第一步：沿飞行方向（+T）加速，将轨道另一端的远地点抬升至 600 ± 10 km。';
    } else if (state.mode === 'lesson') {
      hint = res.passed
        ? '近地点与远地点均已进入 600 ± 10 km 圆轨容差！点击「执行仿真」完成霍曼转移。'
        : '第二步：滑行半圈到达远地点后，再次施加 +T 脉冲将近地点抬升至 600 km 完成圆化。';
    } else {
      hint = res.passed
        ? `目标圆轨 ${sc.targetAltKm} ± ${sc.tolKm} km 已达标！`
        : `目标圆轨 ${sc.targetAltKm} ± ${sc.tolKm} km。先以 B1 改变对侧高度，再在到达目标高度处以 B2 圆化。`;
    }
  } else if (sc.type === 'plane') {
    hint = res.passed
      ? `目标面夹角 ${res.planeAngleDeg.toFixed(2)}° ≤ ${sc.angleTolDeg}°，高度保持合格！`
      : `在轨道交点（AN/DN）施加法向脉冲改变倾角至 ${sc.targetIncDeg.toFixed(1)}°，进阶模式可配合微弱逆向 ΔvT 保持圆轨。`;
  } else if (sc.type === 'deorbit') {
    hint = res.passed
      ? `近地点已压低至 ${res.finalElements.hp.toFixed(1)} km，预计 T+${formatTimeMMSS(res.entryEvent.time)} 穿越 120 km 大气界。`
      : '施加逆向 −T 制动，将近地点压低至 120 km 以下并在任务截止前向下穿越。';
  }

  return { hint, chartType, statCards, factBar };
}

function buildDiagnostics(state) {
  const sc = state.scenario;
  const r = state.simResult;
  if (!sc || !r) return [];

  const sections = [];
  const longC = isLongClock(sc.type);

  // Section 1: Constraint Check
  sections.push({
    title: '约束检查',
    badge: r.passed ? '全部通过' : '待调整',
    rows: r.constraints.map((c) => ({
      label: c.label,
      value: `${c.actualText} · ${c.passed ? c.targetText : c.diffText}`,
      ok: c.passed,
    })),
  });

  // Section 2: Maneuvers / Resolved Burns
  if (Array.isArray(r.resolvedBurns) && r.resolvedBurns.length) {
    sections.push({
      title: '脉冲执行清单',
      badge: `总 Δv ${r.totalDvMs.toFixed(1)} m/s`,
      rows: r.resolvedBurns.map((b, i) => ({
        label: `B${i + 1} · T+${formatTimeMMSS(b.time, longC)}`,
        value: `Δv ${(b.dvMagMs || 0).toFixed(2)} m/s · 耗燃 ${(b.dm || 0).toFixed(2)} kg`,
        ok: true,
      })),
    });
  }

  // Section 3: Physical / Orbital Parameters
  const paramRows = [
    { label: '航天器干重 / 比冲', value: `${sc.dryMassKg} kg / ${sc.isp} s`, ok: null },
    { label: '推进剂预算 / 预计', value: `${sc.fuelBudgetKg.toFixed(1)} kg / ${r.totalFuelUsed.toFixed(2)} kg`, ok: r.totalFuelUsed <= sc.fuelBudgetKg },
    { label: '仿真截止时间', value: `T+${formatTimeMMSS(sc.deadlineSec, longC)}`, ok: null },
  ];
  if (r.finalElements && Number.isFinite(r.finalElements.hp)) {
    paramRows.push(
      { label: '终态近 / 远心点', value: `${r.finalElements.hp.toFixed(1)} × ${Number.isFinite(r.finalElements.ha) ? r.finalElements.ha.toFixed(1) : '逃逸'} km`, ok: null },
      { label: '偏心率 / 倾角', value: `e=${r.finalElements.e.toFixed(4)} · i=${r.finalElements.incDeg.toFixed(2)}°`, ok: null }
    );
  }
  if (r.orbit) {
    paramRows.push({
      label: '捕获后轨道',
      value: r.orbit.isElliptical ? `${r.orbit.hp.toFixed(1)} × ${r.orbit.ha.toFixed(1)} km` : '未捕获（双曲逃逸）',
      ok: !!r.orbit.isElliptical,
    });
  }
  sections.push({
    title: '轨道与推进参数',
    badge: sc.seed,
    rows: paramRows,
  });

  return sections;
}

function buildBriefing(state) {
  const sc = state.scenario;
  if (!sc) return null;
  let desc = sc.description || '';
  if (sc.type === 'lunar') {
    desc += ` 初始地月连线与出发半径夹角 ${(sc.phase * RAD2DEG).toFixed(4)}°，比冲 ${sc.isp} s。`;
  }

  let initLabel = '初始轨道 (hp × ha)';
  let initVal = `${sc.initHp} × ${sc.initHa} km`;
  if (isPlanetaryType(sc.type)) {
    initLabel = '进近状态 (v∞ / 起始距)';
    initVal = `${sc.body.id === 'phobos' ? (sc.vInf * 1000).toFixed(2) + ' m/s' : sc.vInf.toFixed(2) + ' km/s'} · ${(sc.rStart / sc.body.radius).toFixed(1)} R`;
  } else if (sc.type === 'l1') {
    initLabel = '初始速度偏差 X / Y';
    initVal = `${sc.biasX} / ${sc.biasY} m/s`;
  } else if (sc.type === 'asteroid') {
    initLabel = '初始位置 X / Y';
    initVal = `−600 / ${sc.offset} km`;
  } else if (sc.type === 'landing') {
    initLabel = '末段初始高度';
    initVal = `${sc.height} m`;
  }

  let targetLabel = '任务目标';
  let targetVal = sc.goal || '';
  if (isPlanetaryType(sc.type)) {
    targetLabel = '目标捕获轨道';
    targetVal = sc.isCircular ? `${sc.targetHp} ± ${sc.tolHp} km 圆轨` : `${sc.targetHp} × ${sc.targetHa} km`;
  } else if (sc.type === 'reentry') {
    targetLabel = '过载 / 开伞 / 触地';
    targetVal = `${sc.maxG} g · ${sc.maxOpenSpeed} / ${sc.maxTouchSpeed} m/s`;
  } else if (sc.type === 'docking') {
    targetLabel = '对接允许范围';
    targetVal = `±${sc.maxCm} cm · ±${sc.maxDeg}° · 3–${sc.maxSpeed} cm/s`;
  } else if (sc.type === 'lunar') {
    targetLabel = '目标环月圆轨';
    targetVal = `${sc.lunarAlt} ± ${sc.tolKm} km`;
  } else if (sc.type === 'transfer') {
    targetLabel = '目标圆轨范围';
    targetVal = `${sc.targetAltKm - sc.tolKm} ~ ${sc.targetAltKm + sc.tolKm} km`;
  } else if (sc.type === 'deorbit') {
    targetLabel = '离轨再入条件';
    targetVal = 'hp < 120 km 且按时穿越';
  } else if (sc.type === 'plane') {
    targetLabel = '目标倾角 / 夹角';
    targetVal = `${sc.targetIncDeg.toFixed(1)}° (≤ ${sc.angleTolDeg}°)`;
  } else if (sc.type === 'debris') {
    targetLabel = '安全规避门槛';
    targetVal = `DCA ≥ ${sc.safeDistKm} km`;
  }

  return {
    seed: sc.seed,
    desc,
    cells: [
      { label: initLabel, value: initVal, tone: 'default' },
      { label: targetLabel, value: targetVal, tone: 'good' },
      { label: `推进剂预算 (干重 ${sc.dryMassKg} kg)`, value: `≤ ${sc.fuelBudgetKg.toFixed(1)} kg`, tone: 'amber' },
      { label: '任务截止时间', value: `${formatTimeMMSS(sc.deadlineSec, isLongClock(sc.type))} (${Math.round(sc.deadlineSec / 60)} min)`, tone: 'default' },
    ],
  };
}

function buildDebrief(state) {
  const sc = state.scenario;
  const res = state.simResult;
  if (!sc || !res || state.simStatus !== 'finished') return null;

  if (firstStepOf(state)) {
    const ready = stepReadyOf(state);
    return {
      isLessonStep1: true,
      ready,
      title: ready ? '第一步完成' : '继续调整第一次点火',
      summary: `远地点 ${res.finalElements.ha.toFixed(1)} km，近地点 ${res.finalElements.hp.toFixed(1)} km。`,
      detail: ready
        ? '第一次加速抬高了轨道另一端。卫星仍会回到 400 km，需在远地点再次加速才能抬高近地点。'
        : res.finalElements.ha > 610
        ? '远地点过高，减小加速量后再试。'
        : '远地点还未达到 590 km，增加沿飞行方向的速度后再观察。',
      ctaLabel: ready ? '继续第二次点火 →' : '返回调整',
    };
  }

  const isLessonComplete = state.mode === 'lesson' && state.lessonStage === 3 && res.passed;
  const dockReview = sc.type === 'docking'
    ? [
        { label: '5 m 放行条件', value: !res.reachedGate ? '未到达' : res.releaseOK ? '满足' : '不满足' },
        { label: '执行决策', value: !res.reachedGate ? '未执行' : state.burns[0].retreat ? '主动撤离' : !res.releaseOK ? '保护撤离' : res.go ? '允许靠拢' : '中止' },
        { label: '撤离执行', value: res.withdrew ? '成功 · 30 m 相对静止' : res.reachedGate && !res.go ? '未完成' : '未触发' },
      ]
    : null;

  const title = res.experiment
    ? '实验模式 · 不计分'
    : res.passed
    ? '任务通关'
    : res.withdrew
    ? '撤离成功 · 未对接'
    : '未通关';

  const summary = res.experiment
    ? `自定义大气与阻力模型 · ${res.passed ? '满足' : '未满足'}任务约束。参考轨为标准模型。`
    : res.passed
    ? `总 Δv ${res.totalDvMs.toFixed(1)} m/s · 实耗 ${res.totalFuelUsed.toFixed(2)} kg（参考 ${sc.refResult.totalFuelUsed.toFixed(2)} kg）`
    : '请查看下方逐项差距，切回「操控台」调整后重试。';

  return {
    isLessonStep1: false,
    passed: !!res.passed,
    experiment: !!res.experiment,
    title,
    summary,
    score: res.score,
    grade: res.grade,
    dockReview,
    isLessonComplete,
    constraints: res.constraints.map((c) => ({
      label: c.label,
      target: c.targetText,
      actual: c.actualText,
      diff: c.diffText,
      passed: !!c.passed,
    })),
    canGoPractice: state.mode === 'lesson' && !!res.passed,
    canNextPractice: state.mode === 'practice' && !!res.passed,
  };
}

function buildReferenceAnswer(state) {
  const sc = state.scenario;
  if (!sc) return null;
  const { rows, note } = referenceAnswer(sc);
  return {
    title: `参考答案 · ${SCENARIO_META[sc.type].short}`,
    rows: rows.map(([label, value]) => ({ label, value })),
    note,
  };
}

function buildConstraintsCard(state) {
  if (!state || !state.scenario || !state.simResult) return null;
  return buildMissionConstraintsView(state.scenario, state.simResult, {
    mode: state.mode,
    lessonStage: state.lessonStage,
  });
}

function buildPrincipleGuideVM(state, quizChoice = '') {
  if (!state || !state.scenario || !state.simResult) return null;
  const guide = buildPrincipleGuide(state.scenario, state.simResult, state.burns || [], {
    mode: state.mode,
    lessonStage: state.lessonStage,
    control: state.control,
    difficulty: state.difficulty,
  });
  const chosen = guide.quiz && Array.isArray(guide.quiz.options)
    ? guide.quiz.options.find((o) => o.id === quizChoice) || null
    : null;
  return {
    ...guide,
    diagnosisParts: principleMathParts(guide.diagnosis.body),
    mechanismParts: guide.mechanism.map(principleMathParts),
    formulaParts: guide.formulas.map(f => ({
      expr: principleMathParts(f.expr), desc: principleMathParts(f.desc),
    })),
    optionParts: guide.quiz ? guide.quiz.options.map(o => principleMathParts(o.label)) : [],
    explainParts: chosen ? principleMathParts(chosen.explain) : [],
    modeLabel: state.mode === 'lesson' ? '引导模式' : state.control === 'pro' ? '进阶模式' : '入门模式',
    quizChoice: quizChoice || '',
    quizExplain: chosen ? chosen.explain : '',
    quizCorrect: chosen ? !!chosen.correct : false,
  };
}

function buildBurnTicks(state) {
  const sc = state.scenario;
  const res = state.simResult;
  if (!sc || !res || !Array.isArray(res.resolvedBurns) || sc.deadlineSec <= 0) return [];
  return res.resolvedBurns.map((b, i) => ({
    label: `B${i + 1}`,
    pct: Math.max(0, Math.min(100, (b.time / sc.deadlineSec) * 100)).toFixed(1),
  }));
}

function buildHeaderMeta(state) {
  const sc = state.scenario;
  if (!sc) return {};
  const isPlanetOrMoon = isPlanetaryType(sc.type);
  const bodyList = isPlanetOrMoon
    ? SOLAR_BODY_LIST.filter((b) => b.kind === sc.type).map((b) => ({
        id: b.id,
        short: b.short,
        name: b.name,
        en: b.en,
        accent: b.accent,
        active: sc.bodyId === b.id,
      }))
    : [];

  return {
    mode: state.mode,
    lessonStage: state.lessonStage,
    scenarioType: sc.type,
    scenarioTitle: isPlanetOrMoon
      ? `${SCENARIO_META[sc.type].short} · ${sc.body.name}`
      : SCENARIO_META[sc.type].name,
    stationLabel: catalog.getStationLabel(sc),
    difficulty: state.difficulty,
    control: state.control,
    seed: sc.seed,
    isPlanetOrMoon,
    bodyKindLabel: sc.type === 'planet' ? '行星' : '卫星',
    bodyTitle: sc.body ? `${sc.body.name} · ${sc.body.en}` : '',
    bodyList,
    showAnalysisTab: state.mode !== 'lesson',
  };
}

module.exports = {
  buildTelemetry,
  buildEditorModel,
  buildTeachingAndStats,
  buildDiagnostics,
  buildBriefing,
  buildDebrief,
  buildReferenceAnswer,
  buildConstraintsCard,
  buildPrincipleGuideVM,
  buildBurnTicks,
  buildHeaderMeta,
  firstStepOf,
  stepReadyOf,
  isPlanetaryType,
  isMissionType,
  isDeepType,
  isLongClock,
  dockEditable,
};
