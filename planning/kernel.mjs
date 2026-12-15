// km, s, kg. Inertial velocities in km/s, commanded impulses in m/s.
export const OrbitLab = (() => {
  const { abs, sqrt, sin, cos, sinh, cosh, atan2, PI, min, max } = Math;
  const tau = 2 * PI,
    D = PI / 180,
    E = 398600.4418,
    R = 6378.137,
    L = 4902.8,
    LD = 384400,
    LR = 1737.4,
    W = sqrt((E + L) / LD ** 3),
    Sun = 132712440018,
    AU = 149597870.7,
    day = 86400;
  const version = 'planning-1.0',
    names = {
      orbit: '多约束轨道转移',
      meet: '多目标交会',
      capture: '地月转移与捕获',
      return: '绕月自由返回',
      deploy: '多阶段星座部署',
      tour: '多天体巡访',
    };
  const levels = ['easy', 'medium', 'hard'],
    zero = () => [0, 0, 0],
    copy = structuredClone;
  const add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]),
    sub = (a, b) => add(a, b, -1),
    mul = (a, k) => a.map((x) => x * k),
    dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0),
    norm = (a) => Math.hypot(...a),
    unit = (a) => mul(a, 1 / norm(a)),
    cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x],
    dist = (a, b) => norm(sub(a, b)),
    wrap = (x) => atan2(sin(x), cos(x));
  const circular = (r, mu = E) => sqrt(mu / r),
    period = (r, mu = E) => (tau * r) / circular(r, mu);
  const vec = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  function check(test, msg = '指令或参数无效') {
    if (!test) throw Object.assign(Error(msg), { statusCode: 400, code: 'INVALID_INPUT' });
  }
  function rng(seed) {
    let n = seed | 0;
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function elements({ r, v }, mu = E) {
    const h = cross(r, v),
      eVec = sub(mul(cross(v, h), 1 / mu), unit(r)),
      e = norm(eVec),
      a = 1 / (2 / norm(r) - dot(v, v) / mu),
      node = [-h[1], h[0], 0],
      N = norm(node) > 1e-9 ? unit(node) : [1, 0, 0];
    const angle = (u, v) => atan2(dot(cross(u, v), unit(h)), dot(u, v)) / D;
    return {
      a,
      e,
      inc: atan2(Math.hypot(h[0], h[1]), h[2]) / D,
      raan: atan2(N[1], N[0]) / D,
      arg: e > 1e-9 ? angle(N, eVec) : 0,
      nu: angle(e > 1e-9 ? eVec : N, r),
      rp: dot(h, h) / mu / (1 + e),
      ra: e < 1 ? a * (1 + e) : null,
    };
  }
  function cart({ a, e = 0, inc = 0, raan = 0, arg = 0, nu = 0 }, mu = E) {
    const i = inc * D,
      n = raan * D,
      f = nu * D,
      u = f + arg * D,
      p = a * (1 - e * e),
      x = [cos(n), sin(n), 0],
      y = [-sin(n) * cos(i), cos(n) * cos(i), sin(i)];
    check(p > 0 && 1 + e * cos(f) > 0);
    return {
      r: mul(add(mul(x, cos(u)), y, sin(u)), p / (1 + e * cos(f))),
      v: mul(add(mul(x, -sin(u) - e * sin(arg * D)), y, cos(u) + e * cos(arg * D)), sqrt(mu / p)),
    };
  }
  function stump(z) {
    if (abs(z) < 1e-5) return [0.5 - z / 24 + (z * z) / 720, 1 / 6 - z / 120 + (z * z) / 5040];
    const u = sqrt(abs(z));
    return z > 0 ? [(1 - cos(u)) / z, (1 - sin(u) / u) / z] : [(1 - cosh(u)) / z, (1 - sinh(u) / u) / z];
  }
  // Universal Kepler equation. Safeguarded root on the increasing time branch.
  function propagate({ r, v }, dt, mu = E) {
    if (!dt) return { r: r.slice(), v: v.slice() };
    if (dt < 0) {
      let p = propagate({ r, v: mul(v, -1) }, -dt, mu);
      return { r: p.r, v: mul(p.v, -1) };
    }
    const r0 = norm(r),
      u = sqrt(mu),
      k = dot(r, v) / u,
      a = 2 / r0 - dot(v, v) / mu;
    if (a > 0) dt %= period(1 / a, mu);
    let x = a > 0 ? a * u * dt : Math.min(1, (u * dt) / r0),
      lo = 0,
      hi = Infinity;
    for (let i = 0; i < 95; i++) {
      const [C, S] = stump(a * x * x),
        f = k * x * x * C + (1 - a * r0) * x ** 3 * S + r0 * x - u * dt,
        df = k * x * (1 - a * x * x * S) + (1 - a * r0) * x * x * C + r0;
      if (abs(f) < 1e-11 * max(1, u * dt) || hi - lo < 1e-11) {
        const y = add(mul(r, 1 - (x * x * C) / r0), v, dt - (x ** 3 * S) / u);
        return {
          r: y,
          v: add(mul(r, (u * x * (a * x * x * S - 1)) / (norm(y) * r0)), v, 1 - (x * x * C) / norm(y)),
        };
      }
      if (f > 0 || !Number.isFinite(f)) hi = x;
      else lo = x;
      let nx = x - f / df;
      x = nx > lo && nx < hi ? nx : Number.isFinite(hi) ? (lo + hi) / 2 : x * 2;
    }
    check(false, '轨道传播未收敛');
  }
  function lambert(r, b, dt, mu = E, long = false) {
    const x = norm(r),
      y = norm(b),
      A = (long ? -1 : 1) * sqrt(max(0, x * y + dot(r, b)));
    check(dt > 0 && abs(A) > 1e-6, '转移时间或几何退化');
    let l = -4 * tau * tau,
      h = tau * tau;
    for (let i = 0; i < 85; i++) {
      const z = (l + h) / 2,
        [C, S] = stump(z),
        Y = x + y + (A * (z * S - 1)) / sqrt(C);
      if (Y <= 0) {
        l = z;
        continue;
      }
      const t = ((Y / C) ** 1.5 * S + A * sqrt(Y)) / sqrt(mu);
      if (abs(t - dt) < max(1e-7, dt * 1e-11)) {
        const g = A * sqrt(Y / mu);
        return { v: mul(sub(b, mul(r, 1 - Y / x)), 1 / g), end: mul(sub(mul(b, 1 - Y / y), r), 1 / g) };
      }
      if (t > dt) h = z;
      else l = z;
    }
    check(false, '该转移支路无解');
  }
  function hohmann(a, b, mu = E) {
    return {
      dv1: 1000 * circular(a, mu) * (sqrt((2 * b) / (a + b)) - 1),
      dv2: 1000 * circular(b, mu) * (1 - sqrt((2 * a) / (a + b))),
      time: period((a + b) / 2, mu) / 2,
    };
  }
  function moon(q, t) {
    let a = q.phase + t * W;
    return { r: [LD * cos(a), LD * sin(a), 0], v: [-W * LD * sin(a), W * LD * cos(a), 0] };
  }
  function rel(p, m) {
    return { r: sub(p.r, m.r), v: sub(p.v, m.v) };
  }
  function gravity(r, mu) {
    return mul(r, -mu / norm(r) ** 3);
  }
  function accel(q, r, t) {
    let a = gravity(r, q.mu);
    if (q.lunar) {
      let m = moon(q, t).r;
      a = add(add(a, gravity(m, L)), gravity(sub(r, m), L));
    }
    if (q.j2) {
      let k = 5 * (r[2] / norm(r)) ** 2;
      a = add(
        a,
        mul(
          r.map((x, i) => x * (k - (i === 2 ? 3 : 1))),
          (1.5 * E * 0.00108262668 * R ** 2) / norm(r) ** 5,
        ),
      );
    }
    return a;
  }
  function step(q, p, t, h) {
    if (!q.lunar && !q.j2) return propagate(p, h, q.mu);
    const { r, v } = p,
      a = accel(q, r, t),
      vb = add(v, a, h / 2),
      b = accel(q, add(r, v, h / 2), t + h / 2),
      vc = add(v, b, h / 2),
      c = accel(q, add(r, vb, h / 2), t + h / 2),
      vd = add(v, c, h),
      d = accel(q, add(r, vc, h), t + h);
    return {
      r: add(r, add(add(v, vd), add(vb, vc), 2), h / 6),
      v: add(v, add(add(a, d), add(b, c), 2), h / 6),
    };
  }
  function radial(p) {
    return dot(p.r, p.v);
  }
  function advance(q, p, t, end, event, trace) {
    let near = Infinity,
      far = 0,
      n = 0,
      peri = null,
      entry = null,
      reason = '';
    while (t < end - 1e-8) {
      check(++n < 90000, '推进过长，请分段');
      let m = q.lunar ? rel(p, moon(q, t)) : null;
      let h = min(
        end - t,
        q.lunar
          ? min(360, 0.014 * sqrt(norm(p.r) ** 3 / E), 0.014 * sqrt(norm(m.r) ** 3 / L))
          : q.j2
            ? 12
            : q.mu === Sun
              ? min(15 * day, 0.09 * sqrt(norm(p.r) ** 3 / Sun))
              : 60,
      );
      let b = step(q, p, t, h);
      function root(fn) {
        let l = 0,
          u = h;
        for (let j = 0; j < 34; j++) {
          let mid = (l + u) / 2;
          if (fn(step(q, p, t, mid), t + mid)) u = mid;
          else l = mid;
        }
        h = u;
        b = step(q, p, t, h);
      }
      let stop = false;
      if (m && radial(m) < 0 && radial(rel(b, moon(q, t + h))) >= 0 && norm(m.r) < 70000) {
        root((v, time) => radial(rel(v, moon(q, time))) >= 0);
        peri = { t: t + h, alt: norm(sub(b.r, moon(q, t + h).r)) - LR };
        if (event === 'moonPeri') stop = true;
      }
      if (q.type === 'return' && norm(b.r) <= R + 120 && radial(b) < 0) {
        root((v) => norm(v.r) <= R + 120);
        entry = atan2(radial(b), norm(cross(b.r, b.v))) / D;
        stop = true;
      } else if (event === 'peri' || event === 'apo') {
        const sign = event === 'peri' ? 1 : -1;
        if (sign * radial(p) < -1e-8 && sign * radial(b) >= 0) {
          root((v) => sign * radial(v) >= 0);
          stop = true;
        }
      }
      t += h;
      p = b;
      near = min(near, norm(p.r));
      far = max(far, norm(p.r));
      if (near < q.floor - 1e-4 || far > q.ceiling) reason = '超出安全高度范围';
      if (m && norm(sub(p.r, moon(q, t).r)) < LR + 30) reason = '月面安全高度不足';
      if (trace) trace(t, p);
      if (stop || reason) break;
    }
    return { r: p.r, v: p.v, t, peri, entry, reason };
  }

  // Mean elements at J2000 and secular longitude rates (degrees / century).
  // JPL approximate planetary positions: https://ssd.jpl.nasa.gov/planets/approx_pos.html
  const planets = [
    ['地球', 1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 35999.37244981, E, R],
    [
      '金星',
      0.72333566,
      0.00677672,
      3.39467605,
      181.9790995,
      131.60246718,
      76.67984255,
      58517.81538729,
      324859,
      6052,
    ],
    [
      '火星',
      1.52371034,
      0.0933941,
      1.84969142,
      -4.55343205,
      -23.94362959,
      49.55953891,
      19140.30268499,
      42828,
      3396,
    ],
    [
      '水星',
      0.38709927,
      0.20563593,
      7.00497902,
      252.2503235,
      77.45779628,
      48.33076593,
      149472.67411175,
      22032,
      2440,
    ],
    ['木星', 5.202887, 0.048386, 1.3044, 34.39644, 14.72848, 100.4739, 3034.746, 126686534, 71492],
    ['土星', 9.536676, 0.053862, 2.48599, 49.95424, 92.59888, 113.66242, 1222.493, 37931187, 60268],
    ['天王星', 19.189165, 0.047257, 0.77264, 313.2381, 170.9543, 74.01693, 428.482, 5793939, 25559],
    ['海王星', 30.06992, 0.00859, 1.77004, -55.12, 44.9648, 131.784, 218.459, 6836529, 24764],
  ];
  function planet(i, days) {
    let [name, a, e, inc, l, w, raan, rate, gm, radius] = planets[i],
      M = (l + (rate * days) / 36525 - w) * D,
      F = M;
    for (let k = 0; k < 10; k++) F -= (F - e * sin(F) - M) / (1 - e * cos(F));
    return {
      name,
      gm,
      radius,
      ...cart(
        { a: a * AU, e, inc, raan, arg: w - raan, nu: atan2(sqrt(1 - e * e) * sin(F), cos(F) - e) / D },
        Sun,
      ),
    };
  }
  function build({
    type,
    level = 'L2',
    difficulty = 'easy',
    size,
    scenarios,
    real = false,
    fuelScale = 1,
    timeScale = 1,
    seed = 1,
    errors = {},
  }) {
    check(size == null || ['deploy', 'meet', 'tour'].includes(type), '此类任务不使用自定义星数');
    check(!scenarios || level === 'L3', '仅 L3 允许设置扰动场景数');
    check(!real || type === 'tour', '真实星历仅用于巡访');
    check(
      errors &&
        typeof errors === 'object' &&
        !Array.isArray(errors) &&
        Object.keys(errors).every((k) =>
          ['positionKm', 'magnitude', 'directionDeg', 'delaySec', 'deadlineFraction'].includes(k),
        ),
      '扰动设置无效',
    );
    const d = levels.indexOf(difficulty),
      random = rng(seed),
      pick = (a) => a[d],
      tour = type === 'tour',
      lunar = ['capture', 'return'].includes(type);
    check(
      Object.hasOwn(names, type) &&
        d >= 0 &&
        ['L2', 'L3'].includes(level) &&
        Number.isInteger(seed) &&
        typeof real === 'boolean',
      '任务规格无效',
    );
    check([fuelScale, timeScale].every((x) => x > 0 && x <= 10 && Number.isFinite(x)));
    let q = {
      type,
      level,
      difficulty,
      d,
      version,
      real: tour && real,
      count: level === 'L3' ? (scenarios ?? pick([3, 5, 10])) : 1,
      extreme: !!size || !!scenarios || timeScale !== 1 || fuelScale !== 1,
      mu: tour ? Sun : E,
      isp: tour ? (real ? 7000 : 2000) : 450,
      mass: 1000,
      fuel: 990,
      targets: [],
      floor: tour ? 0.08 * AU : R + (type === 'return' ? 119 : 150),
      ceiling: tour ? 70 * AU : 1e6,
      lunar,
      deadline: 10 * day,
      objective: 'cost',
      initial: cart({ a: R + 400 }),
      errors: {
        positionKm: lunar ? 0.00003 : 0.02,
        magnitude: lunar ? 0.000000015 : 0.000015,
        directionDeg: lunar ? 0.0000003 : 0.0004,
        delaySec: lunar ? 0.00002 : 0.002,
        deadlineFraction: 0.02,
        ...errors,
      },
    };
    check(
      q.count >= 1 &&
        q.count <= 100 &&
        Number.isInteger(q.count) &&
        Object.values(q.errors).every((x) => Number.isFinite(x) && x >= 0) &&
        q.errors.deadlineFraction < 0.8 &&
        q.errors.magnitude < 1,
      '扰动设置无效',
    );
    if (lunar && d > 0) {
      Object.assign(
        q.errors,
        { positionKm: 0.01, magnitude: 0.00004, directionDeg: 0.0008, delaySec: 0.02 },
        errors,
      );
    }
    const base = R + 650 + random() * 300,
      T = period(base);
    if (type === 'orbit') {
      q.initial = cart({ a: base, inc: 10, nu: d ? 30 : 0 });
      q.j2 = d === 2;
      let high = base + 500 + random() * 900,
        half = hohmann(base, high).time;
      const mid = advance(
        q,
        { r: q.initial.r, v: mul(unit(q.initial.v), circular(base) + hohmann(base, high).dv1 / 1000) },
        0,
        half,
      );
      const goal = cart({
        a: high + (d ? 130 : 0),
        e: d ? 130 / (high + 130) : 0,
        inc: 15 + d * 4 + random() * 3,
        raan: d ? 3 + d : 0,
        nu: 180,
      });
      // Terminal velocity is tangent to the transfer arrival radius.
      const p = unit(mid.r),
        h = unit(cross(goal.r, goal.v));
      const v = mul(unit(cross(h, p)), circular(norm(mid.r)) * sqrt(1 + (d ? 0.035 : 0)));
      q.target = { r: mid.r, v };
      q.goal = elements(q.target);
      q.arrival = half;
      q.deadline = 2 * half;
      q.tol = pick([35, 18, 8]);
      q.ceiling = high + 1800;
    } else if (lunar) {
      q.phase = (129.9568 + 0.035 * random()) * D;
      q.deadline = type === 'return' ? 9 * day : 5 * day;
      q.goal =
        type === 'return'
          ? { alt: [100, 3000], angle: -6.5, tol: pick([2, 1, 0.4]), correction: pick([0, 100, 25]) }
          : {
              alt: 170 + 60 * random(),
              tol: pick([50, 20, 8]),
              inc: d === 2 ? 165 : 180,
              window: d ? [2 * day, 4.95 * day] : [0, 5 * day],
            };
    } else if (type === 'deploy') {
      const n = size ?? pick([4, 8, 12 + 2 * Math.floor(random() * 7)]);
      check(Number.isInteger(n) && n >= 2 && n <= 80);
      q.initial = cart({ a: base });
      q.period = T;
      q.radius = base;
      q.planes = pick([1, 2, 3]);
      q.separation = 0.05;
      q.deadline = T * (n + 22);
      q.targets = Array.from({ length: n }, (_, i) => ({
        name: 'S' + (i + 1),
        inc: (i % q.planes) * 1.5,
        phase: (-(i + 0.38) * 360) / n,
      }));
    } else {
      q.objective = 'gain';
      let n = size ?? pick(tour ? [3, 8, 20 + Math.floor(random() * 31)] : [3, 6, 12]);
      check(Number.isInteger(n) && n >= 2 && n <= 120);
      q.required = min(n, pick(tour ? [2, 3, min(10, Math.floor(n / 4))] : [2, 4, 6]));
      q.epoch = 9500 + Math.floor(random() * 2000);
      q.initial = real && tour ? planet(0, q.epoch) : cart({ a: tour ? AU : base }, q.mu);
      const stepTime = tour ? (real ? 180 : 108) * day : T * 0.32;
      let time = 0;
      for (let i = 0; i < n; i++) {
        const index = (i + 1) % 8;
        let target;
        if (tour && real) {
          target = planet(index, q.epoch);
          time += day * [210, 150, 220, 165, 900, 3000, 9400, 21000][index];
        } else {
          time += stepTime * (0.93 + 0.14 * random());
          const delta = random() - 0.5;
          target = cart(
            {
              a: (tour ? AU : base) * (1 + delta * (tour ? 0.035 : 0.009)),
              nu: delta * (tour ? 1 : 2),
              inc: random() * (tour ? 0.5 : 0.7),
            },
            q.mu,
          );
        }
        q.targets.push({
          ...target,
          name: target.name ?? (tour ? 'A' : 'T') + (i + 1),
          mode: tour && real ? 'flyby' : 'match',
          value: 10 + Math.floor(random() * 90),
          time,
          window: stepTime * 0.45,
          distance: tour ? (real ? 200000 : 5000) : 1.5,
          speed: tour ? 0.002 : 0.004,
        });
      }
      q.deadline = q.targets.at(-1).time + stepTime;
    }
    q.deadline *= timeScale;
    return q;
  }
  function noise(key, index, kind, i) {
    if (!key) return 0;
    // Counter-based draws: observation queries and replay do not advance the sequence.
    let n = (key ^ Math.imul(index + 3, 73428767) ^ Math.imul(i + 9, 910369) ^ (kind * 60167)) >>> 0;
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  }
  function start(q) {
    return {
      ...copy(q.initial),
      t: 0,
      deadline: q.deadline,
      used: 0,
      shots: 0,
      visited: [],
      gain: 0,
      craft: [],
      closest: null,
      reason: '',
      done: false,
      correction: 0,
      event: null,
      entry: null,
      peri: null,
    };
  }
  function targetAt(q, i, t, s) {
    const target = q.targets[i];
    if (q.type === 'deploy')
      return cart({ a: q.radius, inc: target.inc, nu: target.phase + (360 * t) / q.period });
    let p = propagate(target, t, q.mu);
    if (s?.event?.index === i) p.r = add(p.r, s.event.offset);
    return p;
  }
  function snapshot(q, s) {
    let p = q.type === 'capture' ? rel(s, moon(q, s.t)) : s;
    return {
      ...s,
      elements: elements(p, q.type === 'capture' ? L : q.mu),
      remaining: q.type === 'deploy' ? q.fuel * q.targets.length - s.used : q.fuel - s.used,
      timeLeft: s.deadline - s.t,
    };
  }
  function run(q, state, cmd, key = 0, index = 0, trace) {
    const s = copy(state),
      { op } = cmd ?? {},
      err = q.errors,
      N = (kind, i = 0) => noise(key, index, kind, i);
    check(!s.done, '任务已结束');
    check(cmd && typeof cmd === 'object' && !Array.isArray(cmd));
    if (op === 'advance')
      check(
        (cmd.at === undefined && cmd.event) || (Number.isFinite(cmd.at) && cmd.at > s.t),
        '推进时刻必须晚于当前时刻',
      );
    if (op === 'coast') check(Number.isFinite(cmd.dt) && cmd.dt > 0, '时长必须为正');
    if (!s.started && key) {
      s.r = add(
        s.r,
        [0, 1, 2].map((i) => N(1, i) * err.positionKm),
      );
    }
    s.started = true;
    const fail = (m) => {
      s.reason = m;
      s.done = true;
    };
    function move(to, event) {
      check(Number.isFinite(to) && to >= s.t, '目标时间无效');
      const trigger = key && !s.event ? q.deadline * (0.12 + 0.06 * N(2)) : Infinity;
      let end = min(to, s.deadline, trigger);
      if (q.type === 'deploy') {
        for (let t = s.t; t < end - 1e-6; ) {
          const dt = min(end - t, 90);
          t += dt;
          for (let i = 0; i < s.craft.length; i++) {
            const c = s.craft[i],
              p = propagate(c, dt);
            if (norm(p.r) < q.floor) fail('卫星低于安全高度');
            for (let j = 0; j < i; j++) {
              const a = s.craft[j],
                u = sub(p.r, a.r),
                v = sub(p.v, a.v);
              const d = norm(add(u, v, max(-dt, min(0, -dot(u, v) / max(1e-16, dot(v, v))))));
              s.closest = min(s.closest ?? Infinity, d);
              if (d < q.separation) fail('星间距离不足');
            }
            Object.assign(c, p);
          }
          Object.assign(s, propagate(s, dt));
          s.t = t;
          trace?.(t, s);
          if (s.done) break;
        }
      } else {
        const p = advance(q, s, s.t, end, event, trace);
        s.t = p.t;
        s.r = p.r;
        s.v = p.v;
        if (p.peri && !s.peri) s.peri = p.peri;
        if (p.entry != null) {
          s.entry = p.entry;
          s.done = true;
        }
        if (p.reason) fail(p.reason);
      }
      if (!s.done && s.t >= trigger - 1e-6 && Number.isFinite(trigger)) {
        s.deadline *= 1 - (err.deadlineFraction * (1 + N(3))) / 2;
        s.event = { t: s.t, deadline: s.deadline };
        if (q.type === 'meet')
          Object.assign(s.event, {
            index: min(q.targets.length - 1, s.visited.length + 1),
            offset: [0.1 * N(4), 0.2 * N(5), 0],
          });
        return false;
      }
      return !s.done;
    }
    if (op === 'finish') s.done = true;
    else if (op === 'coast' || op === 'advance') {
      check(
        !s.entry &&
          ['peri', 'apo', 'moonPeri', undefined].includes(cmd.event) &&
          (!cmd.event || q.type !== 'deploy') &&
          (cmd.event !== 'moonPeri' || q.lunar),
      );
      move(op === 'coast' ? s.t + cmd.dt : (cmd.at ?? s.deadline), cmd.event);
    } else if (op === 'burn') {
      check(vec(cmd.dv) && norm(cmd.dv) > 0 && norm(cmd.dv) <= 300000, 'dv 必须为非零三维向量，单位 m/s');
      check(q.type !== 'return' || (!s.peri && (!s.shots || q.d > 0)), '自由返回已锁定修正');
      const c = q.type === 'deploy' ? s.craft.find((c) => c.id === cmd.id) : s;
      check(c, '须先释放目标卫星');
      const j = s.shots,
        delay = (err.delaySec * (1 + N(6, j))) / 2;
      if (key && delay && !move(s.t + delay)) return s;
      let axis = unit(cmd.dv),
        other = unit(cross(axis, abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
      const theta = err.directionDeg * D * N(7, j);
      const impulse = mul(
        add(mul(axis, cos(theta)), other, sin(theta)),
        norm(cmd.dv) * (1 + err.magnitude * N(8, j)),
      );
      const cost = (q.mass - c.used) * (1 - Math.exp(-norm(impulse) / (9.80665 * q.isp)));
      if (c.used + cost > q.fuel) return Object.assign(s, { done: true, reason: '燃料不足' });
      if (q.type === 'return' && s.peri) return Object.assign(s, { done: true, reason: '飞越后禁止点火' });
      if (q.type === 'return' && s.shots && (s.correction += norm(impulse)) > q.goal.correction)
        return Object.assign(s, { done: true, reason: '修正超出预算' });
      c.v = add(c.v, impulse, 0.001);
      c.used += cost;
      if (c !== s) s.used += cost;
      s.lastDv = impulse;
      s.shots++;
    } else if (op === 'release') {
      check(
        q.type === 'deploy' &&
          Number.isInteger(cmd.id) &&
          q.targets[cmd.id] &&
          !s.craft.some((c) => c.id === cmd.id),
        '卫星编号或释放状态无效',
      );
      check(
        s.craft.every((c) => dist(c.r, s.r) >= q.separation),
        '释放位置存在近邻卫星',
      );
      s.craft.push({ id: cmd.id, r: s.r.slice(), v: s.v.slice(), used: 0 });
    } else if (op === 'visit') {
      let i = cmd.id,
        a = q.targets[i];
      check(q.objective === 'gain' && Number.isInteger(i) && a && !s.visited.includes(i));
      const z = rel(s, targetAt(q, i, s.t, s));
      check(
        abs(s.t - a.time) <= a.window &&
          norm(z.r) <= a.distance &&
          (a.mode === 'flyby' || norm(z.v) <= a.speed),
        '未满足访问窗口、距离或速度条件',
      );
      if (cmd.periKm !== undefined) {
        check(
          a.gm &&
            a.mode === 'flyby' &&
            Number.isFinite(cmd.periKm) &&
            cmd.periKm > a.radius + 200 &&
            norm(z.v) > 1e-6,
        );
        const bend = 2 * Math.asin(1 / (1 + (cmd.periKm * dot(z.v, z.v)) / a.gm)),
          side = cmd.reverse ? -1 : 1;
        const out = add(
          mul(z.v, cos(bend)),
          unit(cross(abs(z.v[2]) < 0.9 * norm(z.v) ? [0, 0, 1] : [1, 0, 0], z.v)),
          side * norm(z.v) * sin(bend),
        );
        s.v = add(s.v, sub(out, z.v));
      }
      s.visited.push(i);
      s.gain += a.value;
    } else check(false, '未知操作');
    if (s.t >= s.deadline - 1e-6) s.done = true;
    check(vec(s.r) && vec(s.v) && s.craft.every((c) => vec(c.r) && vec(c.v)), '传播结果非有限值');
    return s;
  }

  function assess(q, s) {
    const tests = {},
      metric = {};
    function test(k, x, ok) {
      tests[k] = !!ok;
      metric[k] = x;
    }
    test('安全与预算', s.reason || '正常', !s.reason && s.t <= s.deadline + 1e-5);
    if (q.type === 'orbit') {
      const el = elements(s);
      test('近远地点偏差 km', max(abs(el.rp - q.goal.rp), abs((el.ra ?? 1e9) - q.goal.ra)), checkApsides(el));
      function checkApsides(x) {
        return x.ra !== null && max(abs(x.rp - q.goal.rp), abs(x.ra - q.goal.ra)) < q.tol;
      }
      test('倾角误差 °', abs(el.inc - q.goal.inc), abs(el.inc - q.goal.inc) < 0.15);
      if (q.d)
        test(
          '升交点误差 °',
          wrap((el.raan - q.goal.raan) * D) / D,
          abs(wrap((el.raan - q.goal.raan) * D)) < 0.003,
        );
      if (q.d === 2) {
        test('到达时差 s', s.t - q.arrival, abs(s.t - q.arrival) < 2);
        test('到达偏差 km', dist(s.r, q.target.r), dist(s.r, q.target.r) < q.tol);
      }
    } else if (q.type === 'return') {
      test(
        '近月高度 km',
        s.peri?.alt ?? null,
        s.peri?.alt >= 100 && s.peri.alt <= 3000 && s.peri.t <= 5 * day,
      );
      test('入界角 °', s.entry, s.entry != null && abs(s.entry + 6.5) <= q.goal.tol);
    } else if (q.type === 'capture') {
      let el = elements(rel(s, moon(q, s.t)), L);
      test('近月点高度 km', el.rp - LR, abs(el.rp - LR - q.goal.alt) <= q.goal.tol);
      test('远月点高度 km', el.ra && el.ra - LR, el.ra && abs(el.ra - LR - q.goal.alt) <= q.goal.tol);
      test('到达时间 s', s.t, s.t >= q.goal.window[0] && s.t <= q.goal.window[1]);
      if (q.d === 2) {
        test('月心倾角 °', el.inc, abs(el.inc - q.goal.inc) < 0.4);
        test('到达纬度 °', Math.asin(s.r[2] / norm(rel(s, moon(q, s.t)).r)) / D, abs(s.r[2]) < 30);
      }
    } else if (q.type === 'deploy') {
      test('已释放', s.craft.length, s.craft.length === q.targets.length);
      let dr = 0,
        dv = 0;
      for (const c of s.craft) {
        const a = targetAt(q, c.id, s.t);
        dr = max(dr, dist(a.r, c.r));
        dv = max(dv, dist(a.v, c.v));
      }
      test('构型偏差 km', dr, dr < 30);
      test('速度偏差 m/s', dv * 1000, dv < 0.04);
    } else test('访问数', s.visited.length, s.visited.length >= q.required);
    const reason = Object.keys(tests)
      .filter((k) => !tests[k])
      .join('、');
    const fraction = s.used / (q.fuel * (q.type === 'deploy' ? q.targets.length : 1));
    return {
      passed: !reason,
      reason: s.reason || reason,
      tests,
      metric,
      used: s.used,
      gain: s.gain,
      t: s.t,
      margin: max(0, 50 * (2 - fraction - s.t / s.deadline)),
      value:
        q.objective === 'gain'
          ? s.gain
          : q.type === 'deploy'
            ? s.used / q.targets.length + (10 * s.t) / q.deadline + metric['构型偏差 km'] / 3
            : s.used,
    };
  }
  function evaluate(q, s, ref) {
    let r = assess(q, s),
      B = ref?.value ?? r.value,
      X = r.value;
    r.score = !r.passed ? 0 : B === X ? 100 : (200 * (q.objective === 'gain' ? X : B)) / (B + X);
    r.improvement = B ? (100 * (q.objective === 'gain' ? X - B : B - X)) / B : null;
    return r;
  }
  function grade(q, results, eff = 100) {
    let a = Array.from({ length: q.count }, (_, i) => (results[i]?.passed ? results[i] : null));
    const mean = (xs) => xs.reduce((s, x) => x + s, 0) / xs.length;
    const completion = mean(a.map((x) => (x ? 100 : 0))),
      scores = a.map((x) => x?.score || 0),
      quality = mean(scores),
      margin = mean(a.map((x) => x?.margin || 0));
    const robust = mean(scores.sort((x, y) => x - y).slice(0, Math.ceil(q.count / 5)));
    const score =
      (eff * 0.05 * completion) / 100 +
      (q.level === 'L2'
        ? 0.4 * completion + 0.4 * quality + 0.15 * margin
        : 0.35 * completion + 0.25 * quality + 0.25 * robust + 0.1 * margin);
    return { completion, quality, robust, margin, score, worst: scores[0], passed: completion === 100 };
  }
  function play(q, plan, key = 0, index = 0, s = start(q), trace) {
    check(Array.isArray(plan) && plan.length <= 1024);
    for (const cmd of plan) {
      if (s.done) break;
      if (cmd?.op === 'advance' && cmd.at === s.t) continue;
      const event = s.event;
      s = run(q, s, cmd, key, index, trace);
      if (trace) trace(s.t, s);
      if (!event && s.event) break;
    }
    return s;
  }
  // Feedback policy only sees the public problem and observations after each action.
  // Beam search over ordered candidate windows, with Lambert cost and target rewards.
  function route(q) {
    const base = Array.from({ length: q.required }, (_, i) => i);
    if (q.real) return base;
    let beam = [{ ids: [], cost: 0, value: 0, t: 0, p: q.initial }];
    for (let k = 0; k < q.required; k++) {
      const next = [];
      for (let row of beam) {
        const first = (row.ids.at(-1) ?? -1) + 1;
        for (let j = first; j <= min(first + 4, q.targets.length - (q.required - k)); j++) {
          const a = q.targets[j],
            b = targetAt(q, j, a.time),
            dt = a.time - row.t;
          if (dt > period(norm(row.p.r), q.mu) * 0.94) continue;
          try {
            const leg = lambert(row.p.r, b.r, dt, q.mu, cross(row.p.r, b.r)[2] < 0);
            const cost = row.cost + dist(leg.v, row.p.v) + dist(leg.end, b.v);
            const value = row.value + a.value;
            next.push({
              ids: row.ids.concat(j),
              cost,
              value,
              t: a.time,
              p: b,
              rank: value - cost * (q.type === 'tour' ? 8 : 130),
            });
          } catch {
            /* no admissible transfer on this branch */
          }
        }
      }
      beam = next.sort((a, b) => b.rank - a.rank).slice(0, 8);
    }
    return beam[0]?.ids ?? base;
  }
  function solve(q, act) {
    let s = start(q);
    function doIt(cmd) {
      if (s.done) return;
      const ev = s.event;
      s = act(cmd);
      if (!ev && s.event && !s.done && cmd.op === 'advance' && s.t < (cmd.at ?? s.deadline)) s = act(cmd);
    }
    const burn = (v, id) => {
      const c = id == null ? s : s.craft.find((x) => x.id === id);
      if (norm(sub(v, c.v)) > 1e-10)
        doIt({ op: 'burn', dv: mul(sub(v, c.v), 1000), ...(id == null ? {} : { id }) });
    };
    const wait = (at, event) => {
      if (at > s.t) doIt({ op: 'advance', at, ...(event ? { event } : {}) });
    };
    if (q.type === 'orbit') {
      burn(
        mul(
          unit(s.v),
          circular(norm(s.r)) +
            hohmann(norm(s.r), 2 * Math.cbrt(E * (q.arrival / PI) ** 2) - norm(s.r)).dv1 / 1000,
        ),
      );
      wait(q.arrival);
      burn(q.target.v);
    } else if (q.lunar) {
      const a = injection(q);
      doIt({ op: 'burn', dv: [0, a, 0] });
      if (q.d > 0) {
        wait(3600);
        const capture = q.type === 'capture';
        const pred = advance(q, s, s.t, s.deadline, capture ? 'moonPeri' : null);
        if (
          capture
            ? !pred.peri || abs(pred.peri.alt - q.goal.alt) > 0.5
            : pred.entry === null || abs(pred.entry + 6.5) > 0.08
        ) {
          let lo = -1.5,
            hi = 1.5;
          for (let j = 0; j < 19; j++) {
            const mid = (lo + hi) / 2;
            const p = advance(
              q,
              { r: s.r, v: add(s.v, unit(s.v), mid * 0.001) },
              s.t,
              s.deadline,
              capture ? 'moonPeri' : null,
            );
            if (capture ? p.peri?.alt > q.goal.alt : p.entry !== null && p.entry < -6.5) hi = mid;
            else lo = mid;
          }
          doIt({ op: 'burn', dv: mul(unit(s.v), (lo + hi) / 2) });
        }
      }
      wait(s.deadline, 'moonPeri');
      if (q.type === 'capture') {
        const m = moon(q, s.t),
          p = rel(s, m),
          tangent = unit(cross([0, 0, -1], p.r)),
          i = (180 - q.goal.inc) * D;
        burn(add(m.v, mul(add(mul(tangent, cos(i)), [0, 0, 1], sin(i)), circular(norm(p.r), L))));
      } else wait(s.deadline);
    } else if (q.type === 'deploy') {
      let events = [];
      q.targets.forEach((a, i) => {
        const cycles = 13 + -a.phase / 360;
        events.push({ i, t: i * q.period, cycles }, { i, t: (i + cycles) * q.period, end: true });
      });
      for (let { i, t, cycles, end } of events.sort((a, b) => a.t - b.t)) {
        wait(t);
        if (s.done) break;
        if (!end) {
          doIt({ op: 'release', id: i });
          let angle = q.targets[i].inc * D;
          const a = q.radius * (cycles / 13) ** (2 / 3);
          const craft = s.craft.find((c) => c.id === i);
          const normal = [0, -sin(angle), cos(angle)];
          burn(mul(unit(cross(normal, craft.r)), sqrt(E * (2 / norm(craft.r) - 1 / a))), i);
        } else {
          const craft = s.craft.find((c) => c.id === i),
            goal = targetAt(q, i, t);
          const normal = cross(goal.r, goal.v);
          burn(mul(unit(cross(normal, craft.r)), circular(norm(craft.r))), i);
        }
      }
    } else {
      for (let i of route(q)) {
        if (s.done) break;
        const a = q.targets[i],
          b = targetAt(q, i, a.time, s);
        const link = () => lambert(s.r, b.r, a.time - s.t, q.mu, cross(s.r, b.r)[2] < 0);
        burn(link().v);
        if (q.type === 'tour') {
          wait(s.t + (a.time - s.t) * 0.8);
          burn(link().v);
        }
        wait(a.time);
        if (a.mode === 'match') burn(b.v);
        doIt({ op: 'visit', id: i });
      }
    }
    doIt({ op: 'finish' });
    return s;
  }
  const injectionCache = new Map();
  function injection(q) {
    const id = [q.phase, q.type, q.goal.alt].join();
    if (injectionCache.has(id)) return injectionCache.get(id);
    let l = 3097,
      h = 3101;
    for (let i = 0; i < 24; i++) {
      const x = (l + h) / 2,
        b = advance(
          q,
          { r: q.initial.r, v: add(q.initial.v, [0, x / 1000, 0]) },
          0,
          q.deadline,
          q.type === 'capture' ? 'moonPeri' : null,
        );
      if (q.type === 'return' ? b.entry !== null && b.entry < -6.5 : b.peri?.alt > q.goal.alt) h = x;
      else l = x;
    }
    const a = (l + h) / 2;
    if (injectionCache.size > 80) injectionCache.clear();
    injectionCache.set(id, a);
    return a;
  }
  function baseline(q, key = 0, index = 0) {
    let live = start(q),
      plan = [];
    const s = solve(q, (cmd) => {
      plan.push(cmd);
      live = run(q, live, cmd, key, index);
      return copy(live);
    });
    return { plan, s, result: assess(q, s) };
  }
  function generate(spec, secret = 0) {
    const q = build(spec);
    const key = q.level === 'L3' ? secret || (spec.seed || 1) ^ 13197 || 1 : 0;
    const nominal = baseline(q);
    check(nominal.result.passed, '基准未达标 ' + nominal.result.reason);
    const used = q.type === 'deploy' ? max(...nominal.s.craft.map((c) => c.used)) : nominal.s.used;
    q.fuel = min(q.mass - 0.00001, (used * (1.32 - 0.1 * q.d) + 0.2) * (spec.fuelScale ?? 1));
    const refs = [];
    for (let i = 0; i < q.count; i++) {
      let { plan, result } = baseline(q, key, i);
      check(result.passed, '场景 ' + (i + 1) + ' 未通过 ' + result.reason);
      refs.push({ plan, ...result });
    }
    return { q, key, refs, version, generatorSeed: spec.seed ?? 1, scoringVersion: 1, disturbanceVersion: 1 };
  }
  return {
    names,
    levels,
    version,
    build,
    baseline,
    generate,
    start,
    snapshot,
    run,
    play,
    assess,
    evaluate,
    grade,
    solve,
    advance,
    targetAt,
    cart,
    elements,
    propagate,
    moon,
    hohmann,
    lambert,
    period,
    planet,
    check,
  };
})();
