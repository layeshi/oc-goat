// Load exactly the offline model, including the landing site elevation sample.
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
const block = readFileSync(new URL('../3d.html', import.meta.url), 'utf8').split('/* YUTU-KERNEL */');
if (block.length !== 3) throw Error('月面内核标记缺失');
export const Y = compileFunction(block[1] + '\nreturn Yutu')();
export const task = { id: 'rover', name: '月面巡视器探测' };
export function generate(seed, difficulty) {
  const scenario = Y.generate(seed, difficulty);
  return {
    type: 'rover',
    difficulty,
    scenario,
    fingerprint: createHash('sha256')
      .update(JSON.stringify([scenario.x, scenario.y, scenario.h, difficulty]))
      .digest('hex'),
  };
}
// Depth-buffer projection of the local terrain into a small, unannotated camera frame.
function frame(p, pcam) {
  const w = 160,
    h = pcam ? 118 : 160,
    rows = Buffer.alloc((w + 1) * h),
    zbuf = new Float32Array(w * h).fill(Infinity);
  const D = Math.PI / 180,
    a = (p.h + (pcam ? p.yaw : 0)) * D,
    b = (pcam ? p.el : -12) * D;
  const f = (w * 0.5) / Math.tan(D * (pcam ? 9.85 : 23.3)),
    z0 = Y.pose(p).z + 1.49;
  function plot(x, y, z, color, size) {
    const dx = x - p.x,
      dy = y - p.y,
      dz = z - z0,
      t = dx * Math.sin(a) + dy * Math.cos(a),
      depth = t * Math.cos(b) + dz * Math.sin(b);
    if (depth < 0.1) return;
    const u = Math.round(w / 2 + (f * (dx * Math.cos(a) - dy * Math.sin(a))) / depth),
      v = Math.round(h / 2 - (f * (dz * Math.cos(b) - t * Math.sin(b))) / depth),
      s = Math.min(35, Math.ceil((f * size) / depth));
    for (let j = Math.max(0, v - s); j <= Math.min(h - 1, v + s); j++)
      for (let i = Math.max(0, u - s); i <= Math.min(w - 1, u + s); i++)
        if (depth < zbuf[j * w + i]) {
          zbuf[j * w + i] = depth;
          rows[j * (w + 1) + 1 + i] = color;
        }
  }
  for (let d = 0.35; d < 50; d *= 1.024)
    for (let i = -100; i <= 100; i++) {
      const angle = a + i * 0.0055,
        x = p.x + d * Math.sin(angle),
        y = p.y + d * Math.cos(angle);
      const z = Y.surface(x, y);
      plot(x, y, z, Math.max(30, Math.min(195, 125 + 380 * (z - Y.surface(x + 0.09, y)))), d * 0.008);
    }
  const z = Y.ground(0, 0);
  for (let i = 0; i < 100; i++)
    for (let j = 0; j < 36; j++) {
      const t = (i * Math.PI) / 50;
      plot(1.24 * Math.cos(t), 1.24 * Math.sin(t), z + 0.45 + 0.05 * j, j % 8 === 0 ? 130 : 205, 0.06);
    }
  for (let i = 0; i < 19; i++) plot(0, 0, z + 2.1 + i * 0.04, i > 15 ? 255 : 170, 0.08);
  const n = (v) => {
    let r = Buffer.alloc(4);
    r.writeUInt32BE(v);
    return r;
  };
  const chunk = (key, value) => {
    const data = Buffer.concat([Buffer.from(key), value]);
    return Buffer.concat([n(value.length), data, n(crc32(data))]);
  };
  return (
    'data:image/png;base64,' +
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([n(w), n(h), Buffer.from([8, 0, 0, 0, 0])])),
      chunk('IDAT', deflateSync(rows)),
      chunk('IEND', Buffer.alloc(0)),
    ]).toString('base64')
  );
}
export function observation(q, p) {
  return { ...Y.observe(q, p), localENZ: Y.scan(q, p), nav: frame(p, false), pcam: frame(p, true) };
}
export function describe(item, answers = false, p = Y.initial()) {
  const { x, y, h, tol, angle, budget, target, reference } = item.scenario;
  return {
    id: item.id,
    type: 'rover',
    difficulty: item.difficulty,
    goal: '安全停稳并拍摄指定部位，单位米、度、秒。东、北坐标，航向从北顺时针。',
    parking: { x, y, h, tol, angle },
    target: Y.targets[target],
    budget,
    maxCommands: 120,
    simulationRates: { blindMps: Y.speed, turnDegPerSec: Y.spinRate },
    actions: {
      blind:
        'direction=forward/backward，closedLoop 布尔值，curvature 曲率 m⁻¹（前进右正，绝对值≤2/3），distance 指令里程 m（0–20），duration 时间 s（≥0）。0 停用单项，至少一项有效，先到为准。仅按时间时等效指令里程≤20 m。',
      turn: 'direction=left/right，angle 相对转角 °，大于 0 且不超过 360。原地转向独立于盲走。',
      aim: 'v 相对车头方位±180，r 仰角±80',
      photo: '拍照判定',
      fix: '视觉定位',
      end: '放弃',
    },
    observation: observation(item.scenario, p),
    ...(answers ? { reference } : {}),
  };
}
export function play(q, segments, record) {
  return segments.reduce((p, segment) => Y.restoreStep(q, p, segment, record), Y.initial());
}
export function replay(item, segments) {
  const q = item.scenario,
    points = [Y.initial()];
  play(q, segments, (p) => points.push(p));
  const { seed, reference, baseline, ...goal } = q;
  return { type: 'rover', unit: 'm', goal, points };
}
export function result(q, p) {
  return {
    passed: p.passed,
    score: p.passed ? (100 * q.baseline) / p.meters : 0,
    reason: p.done,
    actual: { endTime: p.time, meters: p.meters, photos: p.photos },
    ratio: p.passed ? p.meters / q.baseline : 0,
  };
}
