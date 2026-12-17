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
      .update(JSON.stringify([scenario.stations,scenario.utc,difficulty]))
      .digest('hex'),
  };
}
// Depth-buffer projection of the local terrain into a small, unannotated camera frame.
function frame(q,p, pcam) {
  const sun=Y.solar(q,p.time), photo=pcam&&p.lastOp==='photo'?p.image:null;
  const light=(x,y,z,v)=>{
    if(!q.utc)return v;
    const lit=Y.lit(x,y,z,sun);
    const level=.026+(lit?Math.max(0,sun.u):0);
    return Math.min(255, Math.round(v*level*(photo?.gain??.82/Math.max(.12,sun.u))+255*(photo?.glare||0)));
  };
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
      plot(x, y, z, light(x,y,z,Math.max(30, Math.min(195, 125 + 380 * (z - Y.surface(x + 0.09, y))))), d * 0.008);
    }
  if(p.track){
    const {x,y}=p.track;
    for(let i=-6;i<=6;i++)plot(x,y+i*.03,Y.surface(x,y+i*.03)+.012,i%2?43:72,.045);
  }
  const z = Y.ground(0, 0);
  for (let i = 0; i < 100; i++)
    for (let j = 0; j < 36; j++) {
      const t = (i * Math.PI) / 50;
      plot(1.24 * Math.cos(t), 1.24 * Math.sin(t), z + 0.45 + 0.05 * j, light(1.24*Math.cos(t),1.24*Math.sin(t),z+2.1,j % 8 === 0 ? 130 : 205), 0.06);
    }
  for (let i = 0; i < 19; i++) plot(0, 0, z + 2.1 + i * 0.04, light(0,0,z+2.82,i > 15 ? 255 : 170), 0.08);
  return png(w,h,rows);
}
function png(w,h,rows) {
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
// CPU preview for agents. Rays use the same sensor coordinates as the WebGL
// shader. Cache terrain samples and shading across the two eyes, never poses.
const hazSize = 160;
const rays = Array.from({ length: hazSize ** 2 }, (_, i) => {
  const x = 2 * (i % hazSize + .5) / hazSize - 1;
  const y = 1 - 2 * (Math.floor(i / hazSize) + .5) / hazSize;
  const r = Math.hypot(x, y), theta = r * Y.hazSpec.halfAngleRad;
  const k = r ? Math.sin(theta) / r : 0;
  return [x * k, y * k, Math.cos(theta)];
});

export function hazPair(q, p) {
  const body = Y.pose(p), sun = Y.solar(q, p.time);
  const rover = {x:p.x, y:p.y, z:body.z};
  const deck = Y.ground(0, 0);
  const gain = .82 / Math.max(.12, sun.u);
  // Multiresolution height field around this station. Lazily sample only
  // cells visited by rays. The deck and mast use the existing simple envelope.
  function grid(step, radius) {
    const stride = 2 * Math.ceil(radius / step) + 4;
    const heights = new Float32Array(stride ** 2).fill(NaN);
    const shades = new Uint8Array(heights.length);
    const x0 = Math.round(p.x / step) - stride / 2;
    const y0 = Math.round(p.y / step) - stride / 2;
    function height(i) {
      if (!Number.isNaN(heights[i])) return heights[i];
      const x = (x0 + i % stride) * step, y = (y0 + Math.floor(i / stride)) * step;
      const r2 = x*x + y*y;
      return heights[i] = r2 < .011 ? deck + 2.82 : r2 < 1.24**2 ? deck + 2.1 : Y.surface(x,y);
    }
    return function sample(x,y,z) {
      const i = Math.round(x / step) - x0 + (Math.round(y / step) - y0) * stride;
      const h = height(i);
      if (h < z) return 0;
      if (shades[i]) return shades[i];
      const east = (x0 + i % stride) * step, north = (y0 + Math.floor(i / stride)) * step;
      const radius = Math.hypot(east,north);
      if (radius < 1.24) {
        // A vertical wall needs a radial normal even between grid cells.
        const wall = (sun.e*east + sun.n*north) / Math.max(.01,radius);
        return shades[i] = Math.min(255, Math.round(215*gain*(.026+Math.max(0,wall))));
      }
      const dx = (height(i-1)-height(i+1)) / (2*step);
      const dy = (height(i-stride)-height(i+stride)) / (2*step);
      const incidence = (dx*sun.e + dy*sun.n + sun.u) / Math.hypot(dx,dy,1);
      const direct = incidence > 0 && Y.lit(east,north,h,sun,rover) ? incidence : 0;
      // World-locked albedo gives the pair common texture for matching.
      const albedo = 154 + 9*Math.sin(43758*Math.sin(127*east+311*north));
      return shades[i] = Math.max(1, Math.min(255, Math.round(albedo * gain * (.026 + direct))));
    };
  }
  const near = grid(.025, 9), far = grid(.16, 52);
  const a = p.h * Math.PI/180, sin = Math.sin(a), cos = Math.cos(a);
  const wheels = [0,3].map(j => {
    const [x,y] = Y.xy(p,...Y.wheels[j]);
    return [x,y,body.w[j]+.15];
  });
  function eye(side) {
    if (sun.u<=0) return png(hazSize,hazSize,Buffer.alloc((hazSize+1)*hazSize));
    const {origin:[x,y,z], right, up, forward} = Y.hazPose(p, side, body);
    const rows = Buffer.alloc((hazSize+1)*hazSize);
    for (let i=0; i<rays.length; i++) {
      const [u,v,w] = rays[i];
      const dx = right[0]*u + up[0]*v + forward[0]*w;
      const dy = right[1]*u + up[1]*v + forward[1]*w;
      const dz = right[2]*u + up[2]*v + forward[2]*w;
      const wheel = wheels[u < 0 ? 0 : 1];
      const pixel = i + Math.floor(i/hazSize) + 1;
      for (let d=.04; d<50; d+=Math.max(.025,d*.018)) {
        const e = x+d*dx, n = y+d*dy, h = z+d*dz;
        if (d<1 && Math.abs((e-wheel[0])*cos-(n-wheel[1])*sin)<.071 &&
            ((e-wheel[0])*sin+(n-wheel[1])*cos)**2+(h-wheel[2])**2 < .15**2) {
          rows[pixel] = 40;
          break;
        }
        const shade = (d<8 ? near : far)(e,n,h);
        if (shade) {
          rows[pixel] = shade;
          break;
        }
      }
    }
    return png(hazSize,hazSize,rows);
  }
  return {left:eye(-1), right:eye(1), size:hazSize, projection:Y.hazSpec.projection,
    baselineM:Y.hazSpec.baseline, depressionDeg:Y.hazSpec.depression,
    focalPx:hazSize/(2*Y.hazSpec.halfAngleRad)};
}

export function observation(q, p) {
  return { ...Y.observe(q, p), localENZ: Y.scan(q, p), nav: frame(q,p,false), pcam: frame(q,p,true), hazcam: hazPair(q,p) };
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
    ...(item.scenario.utc ? {stations:item.scenario.stations.map(g=>({...g,target:Y.targets[g.target]})),
      order:item.scenario.rough===2?'any':'listed',capacityWh:item.scenario.power.capacity}:{}),
    budget,
    maxCommands: 120,
    simulationRates: { blindMps: Y.speed, turnDegPerSec: Y.spinRate },
    actions: {
      blind:
        'direction=forward/backward，closedLoop 布尔值，curvature 曲率 m⁻¹（前进右正，绝对值≤2/3），distance 指令里程 m（0–20），duration 时间 s（≥0）。0 停用单项，至少一项有效，先到为准。仅按时间时等效指令里程≤20 m。',
      turn: 'direction=left/right，angle 相对转角 °，大于 0 且不超过 360。原地转向独立于盲走。',
      aim: 'v 相对车头方位±180，r 仰角±80',
      photo: '默认自动曝光，可选 ev 数值 −6 至 6',
      ...(item.scenario.utc?{wait:'seconds 等待秒数，1–172800'}:{}),
      fix: '视觉定位',
      end: '放弃',
    },
    observation: observation(item.scenario, p),
    ...(answers ? { reference } : {}),
  };
}
export function play(q, segments, record) {
  return segments.reduce((p, segment) => Y.restoreStep(q, p, segment, record), Y.initial(q));
}
export function replay(item, segments) {
  const q = item.scenario,
    points = [Y.initial(q)];
  play(q, segments, (p) => points.push(p));
  const { seed, reference, baseline, ...goal } = q;
  return { type: 'rover', unit: 'm', goal, points };
}
export function result(q, p) {
  return {
    passed: p.passed,
    score: p.passed ? (100 * q.baseline) / p.meters : 0,
    reason: p.done,
    actual: { endTime: p.time, meters: p.meters, photos: p.photos, energyWh:p.energy, remainingWh:p.wh, completed:p.completed },
    ratio: p.passed ? p.meters / q.baseline : 0,
  };
}
