(() => {
  const K = OrbitLab,
    root = document.getElementById('orbitLab'),
    $ = (id) => document.getElementById('ol-' + id),
    val = (id) => $(id).value,
    num = (id) => Number(val(id)),
    text = (id, v) => ($(id).textContent = v),
    fmt = (n, d = 2) => (typeof n === 'number' ? Number(n.toFixed(d)) : '—'),
    json = JSON.stringify;
  let storage = 'perigee-lab-v1:';
  const ops = {
    burn: '点火',
    advance: '推进',
    coast: '滑行',
    release: '释放',
    visit: '访问',
    finish: '结束',
  };
  let item,
    q,
    state,
    index = 0,
    history = [],
    results = [],
    selection = -1,
    pred = [],
    actual = [],
    extra = [],
    toolPlan = [],
    replay = false,
    anim,
    view = [0.16, 0.48, 1],
    log = [];
  const vstr = (v) => v.map((n) => fmt(n, 6)).join(', ');
  const arr = () =>
    val('plan')
      .split('\n')
      .filter((x) => x.trim())
      .map((x) => JSON.parse(x));
  const put = (plan) => {
    $('plan').value = plan.map((x) => json(x)).join('\n');
  };
  const msg = (v) => text('msg', v);
  const guard = (f) => async (e) => {
    try {
      await f(e);
    } catch (err) {
      msg(err.message);
    }
  };
  const on = (id, f) => ($(id).onclick = guard(f));
  const date = () => new Date().toLocaleString('zh-CN', { hour12: false });
  for (const [type, label] of Object.entries(K.names)) $('type').add(new Option(label, type));
  function pack() {
    return { item, index, history, results, plan: val('plan'), date: date() };
  }
  function slots() {
    try {
      $('slots').replaceChildren(
        ...Object.keys(localStorage)
          .filter((k) => k.startsWith(storage))
          .sort()
          .map((k) => new Option(k.slice(storage.length), k)),
      );
    } catch {
      text('saved', '浏览器禁止本地存储，请导出文件');
    }
  }
  function save(name = '自动') {
    if (replay || !item) return;
    try {
      localStorage.setItem(storage + name, json(pack()));
      slots();
      $('slots').value = storage + name;
      text('saved', '已保存 · ' + date());
    } catch {
      text('saved', '本地保存失败，请导出文件');
    }
  }
  function record(list) {
    return (t, p) => {
      if (!list.length || t - list.at(-1).t > q.deadline / 3500 || p.shots != null)
        list.push({ t, r: p.r, used: p.used, gain: p.gain, craft: p.craft?.map((c) => c.r) });
    };
  }
  function trace(it, i, plan, live = true) {
    const path = [],
      details = [];
    let s = K.start(it.q);
    const tick = record(path);
    tick(0, s);
    for (const c of plan) {
      if (s.done) break;
      s = K.run(it.q, s, c, live ? it.key : 0, i, tick);
      tick(s.t, s);
      details.push({
        at: fmt(s.t),
        cmd: c,
        gain: s.gain,
        used: fmt(s.used, 5),
        actual: c.op === 'burn' ? s.lastDv : undefined,
        event: s.event,
      });
    }
    return { s, path, details };
  }
  function enter(a, i = 0, plan = [], future = '', totals = []) {
    K.check(a.q.version === K.version || replay, '该训练存档需要对应版本内核');
    item = a;
    q = a.q;
    index = i;
    history = plan.slice();
    results = totals.slice();
    selection = -1;
    $('level').value = q.level;
    $('type').value = q.type;
    $('diff').value = q.difficulty;
    let result = trace(item, index, history);
    state = result.s;
    if (q.level === 'L2' && history.length) state.done = true;
    actual = result.path;
    log = result.details;
    pred = [];
    extra = [];
    toolPlan = [];
    $('plan').value = future;
    text(
      'spec',
      json(q, (k, v) => (typeof v === 'number' ? fmt(v, 9) : v), 2),
    );
    text('title', q.level + '　' + K.names[q.type] + (q.extreme ? ' · 极限' : ''));
    text(
      'goal',
      {
        orbit:
          '目标近 / 远地点高度 ' +
          fmt(q.goal?.rp - 6378.137) +
          ' / ' +
          fmt(q.goal?.ra - 6378.137) +
          ' km，倾角 ' +
          fmt(q.goal?.inc) +
          '°。允差 ' +
          q.tol +
          ' km。' +
          (q.d === 2 ? 'T+' + fmt(q.arrival) + ' s 到达。' : ''),
        capture: '捕获至 ' + fmt(q.goal?.alt) + ' ± ' + q.goal?.tol + ' km 环月圆轨道。',
        return: '5 天内飞越月球，近月高度 100–3000 km，自然返回 120 km 入界角 −6.5° ± ' + q.goal?.tol + '°。',
        deploy: q.targets.length + ' 星 · ' + q.planes + ' 轨道面，位置偏差 < 30 km，最小间隔 50 m。',
        meet: '从 ' + q.targets.length + ' 个目标中交会至少 ' + q.required + ' 个，优先获得更高总价值。',
        tour: (q.real ? '真实行星近似轨道' : '模拟小行星群') + ' · 至少访问 ' + q.required + ' 个目标。',
      }[q.type],
    );
    $('edit').hidden = replay;
    $('buttons').hidden = replay;
    $('branchbar').hidden = replay;
    for (const id of ['new', 'reset', 'load', 'save', 'export', 'import', 'compare', 'type', 'diff', 'level'])
      $(id).disabled = replay;
    $('slider').value = 1000;
    view = [0.16, 0.48, 1];
    render();
  }
  function report() {
    const r = K.evaluate(q, state, item.refs[index]);
    if (state.done || replay) {
      if (state.done) results[index] = r;
      const g = K.grade(q, results);
      msg(
        (r.passed ? '任务达标' : '未达标 · ' + r.reason) +
          '　优化分 ' +
          fmt(r.score) +
          '　相对基准 ' +
          fmt(r.improvement) +
          '%' +
          (state.reason ? '　' + state.reason : ''),
      );
      text(
        'report',
        Object.entries(r.metric)
          .map(([k, v]) => k + ' ' + (typeof v === 'number' ? fmt(v, 4) : v))
          .join('　') +
          '\n' +
          results
            .filter(Boolean)
            .map((x, i) => '场景 ' + (i + 1) + ' · ' + fmt(x.score))
            .join(' / ') +
          (results.filter(Boolean).length === q.count
            ? '　综合 ' + fmt(g.score) + '　鲁棒 ' + fmt(g.robust)
            : ''),
      );
    } else {
      msg(
        state.event
          ? '任务条件已变化 · T+' + fmt(state.event.t) + ' s，检查新的截止时间和目标。'
          : '规划预演不改变当前飞行状态。',
      );
      text('report', '');
    }
  }
  function render() {
    const a = K.snapshot(q, state);
    $('kpi').replaceChildren(
      ...[
        ['仿真时间 / s', fmt(a.t)],
        ['剩余推进剂 / kg', fmt(a.remaining)],
        ['扰动场景', index + 1 + ' / ' + q.count],
      ].map(([l, v]) => {
        let el = document.createElement('div');
        el.innerHTML = '<small>' + l + '</small><strong>' + v + '</strong>';
        return el;
      }),
    );
    text(
      'state',
      '剩余时间　' +
        fmt(a.timeLeft) +
        ' s\n位置 km\n' +
        vstr(a.r) +
        '\n速度 km/s\n' +
        vstr(a.v) +
        '\n点火 ' +
        a.shots +
        ' 次 · 收益 ' +
        a.gain +
        '\n实际消耗 ' +
        fmt(a.used, 4) +
        ' kg',
    );
    text('el', json({ elements: a.elements, craft: a.craft, update: a.event }, null, 2));
    text(
      'audit',
      log
        .map((x) => {
          const delta = x.actual && x.cmd.dv ? x.actual.map((v, i) => v - x.cmd.dv[i]) : null;
          return (
            'T+' +
            x.at +
            ' s　' +
            ops[x.cmd.op] +
            ' · 已耗 ' +
            fmt(x.used) +
            ' kg' +
            (delta
              ? '\n计划 ' + vstr(x.cmd.dv) + '\n实际 ' + vstr(x.actual) + '\n偏差 ' + vstr(delta) + ' m/s'
              : '') +
            (x.event ? '\n事件 ' + json(x.event) : '')
          );
        })
        .join('\n'),
    );
    text('step', q.level === 'L2' ? '提交完整方案' : '执行一步');
    $('step').disabled = state.done;
    $('next').disabled = !state.done || index + 1 >= q.count;
    $('end').disabled = state.done || q.level === 'L2';
    timeline();
    report();
    slots();
    draw();
  }
  function timeline() {
    let pending = [];
    try {
      pending = arr();
    } catch {}
    $('log').replaceChildren(
      ...history.concat(pending).map((c, i) => {
        let el = document.createElement('button'),
          past = i < history.length;
        el.textContent =
          (past ? '✓ ' + log[i].at + ' s' : '○ ' + (i + 1)) +
          '　' +
          (ops[c.op] || '?') +
          ' ' +
          (c.dv ? vstr(c.dv) : (c.event ?? c.at ?? c.dt ?? c.id ?? ''));
        el.className = (past ? 'done ' : '') + (i === selection ? 'selected' : '');
        el.onclick = () => {
          selection = i;
          if (past) {
            $('slider').value = (1000 * log[i].at) / Math.max(state.t, 0.00001);
            draw();
          }
          timeline();
        };
        return el;
      }),
    );
  }
  function generate() {
    let spec = {
      type: val('type'),
      level: val('level'),
      difficulty: val('diff'),
      real: val('type') === 'tour' && $('real').checked,
      seed: num('seed'),
      size: num('size') || undefined,
      scenarios: val('level') === 'L3' ? num('count') || undefined : undefined,
      timeScale: num('time'),
      fuelScale: num('fuel'),
    };
    const a = K.generate(spec);
    enter(a);
    save();
  }
  on('new', async () => {
    msg('正在验证基准轨迹和扰动场景…');
    await new Promise((r) => setTimeout(r, 30));
    generate();
  });
  on('reset', () => {
    enter(item, index, [], '', results.slice(0, index));
    save();
  });
  on('batch', () => {
    K.check(q.level === 'L3' && !replay, '批量挑战用于 L3');
    const plan = arr();
    K.check(plan.length && history.length === 0, '请在起点编排完整计划');
    let outcomes = [];
    for (let i = 0; i < q.count; i++) {
      let p = [];
      try {
        let s = K.start(q);
        for (let c of plan) {
          if (s.done) break;
          s = K.run(q, s, c, item.key, i);
          p.push(c);
        }
        outcomes.push(
          s.done ? K.evaluate(q, s, item.refs[i]) : { passed: false, reason: '方案尚未结束', score: 0 },
        );
      } catch (err) {
        outcomes.push({ passed: false, reason: err.message, score: 0 });
      }
    }
    const g = K.grade(q, outcomes);
    msg(
      '固定计划批量试飞 · 完成 ' + fmt(g.completion) + '%　鲁棒 ' + fmt(g.robust) + '　综合 ' + fmt(g.score),
    );
    text('report', outcomes.map((r, i) => '场景 ' + (i + 1) + ' · ' + (r.reason || fmt(r.score))).join('　'));
  });
  on('next', () => {
    enter(item, index + 1, [], '', results);
    save();
  });
  on('save', () => save(val('name').trim() || date()));
  const load = () => JSON.parse(localStorage.getItem(val('slots')));
  function restore(p) {
    K.check(p?.item?.q && p.history?.length <= 1024, '存档格式不正确');
    enter(p.item, p.index, p.history, p.plan, p.results);
  }
  on('load', () => restore(load()));
  on('compare', () => {
    let p = load();
    K.check(json(q) === json(p.item.q), '请选择同一道题的存档');
    extra = trace(p.item, p.index, p.history).path;
    text('overlay', '━ ' + val('slots').slice(storage.length));
    draw();
  });
  on('export', () => {
    let a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json(pack())], { type: 'application/json' }));
    a.download = 'perigee-' + q.type + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  on('import', () => $('file').click());
  $('file').onchange = guard(async (e) => {
    restore(JSON.parse(await e.target.files[0].text()));
    save();
    e.target.value = '';
  });
  on('branch', () => {
    K.check(selection >= 0 && selection < history.length, '先选择已执行的节点，从该指令之前继续');
    save('原历程 ' + date());
    enter(
      item,
      index,
      history.slice(0, selection),
      history
        .slice(selection)
        .map((c) => json(c))
        .join('\n'),
      results.slice(0, index),
    );
    save();
  });
  on('delete', () => {
    const a = arr();
    K.check(selection >= history.length, '请选中一条待执行指令');
    a.splice(selection - history.length, 1);
    put(a);
    selection = -1;
    timeline();
    save();
  });
  on('clear', () => {
    put([]);
    timeline();
    save();
  });
  function preview() {
    let path = [];
    const tick = record(path);
    tick(state.t, state);
    let s = K.play(q, arr(), 0, index, state, tick);
    pred = path;
    const r = K.evaluate(q, s, item.refs[index]);
    msg('预演 · ' + (r.passed ? '达标' : r.reason) + '　耗油 ' + fmt(s.used) + ' kg　T+' + fmt(s.t) + ' s');
    timeline();
    draw();
    save();
  }
  on('preview', preview);
  on('example', () => {
    K.check(!history.length, '请先重来，从初始状态载入');
    put(item.refs[index].plan);
    timeline();
    save();
    msg('教学基准已载入。预演使用名义模型，执行时才会发生扰动。');
  });
  on('ref', () => {
    extra = trace(item, index, item.refs[index].plan).path;
    text('overlay', '━ 基准方案');
    draw();
  });
  $('plan').oninput = () => {
    timeline();
    save();
  };
  function execute(end = false) {
    let a = end ? [{ op: 'finish' }] : arr();
    K.check(a.length && !state.done, '先添加待执行指令');
    let oldEvent = state.event;
    if (q.level === 'L2') {
      const next = trace(item, index, a);
      history = a;
      actual = next.path;
      log = next.details;
      state = next.s;
      state.done = true;
      put([]);
    } else {
      const cmd = a[0],
        tick = record(actual);
      state = K.run(q, state, cmd, item.key, index, tick);
      tick(state.t, state);
      history.push(cmd);
      log.push({
        at: fmt(state.t),
        cmd,
        gain: state.gain,
        used: state.used,
        actual: cmd.op === 'burn' ? state.lastDv : undefined,
        event: state.event,
      });
      if (!end) a.shift();
      put(a);
    }
    $('slider').value = 1000;
    pred = [];
    render();
    save();
    if (state.done) save('成绩 ' + fmt(results[index].score) + ' · ' + date());
  }
  on('step', () => execute());
  on('end', () => execute(true));
  $('op').onchange = () => {
    let op = val('op');
    text(
      'valueLabel',
      op === 'burn'
        ? '惯性 Δv（x, y, z）m/s'
        : op === 'advance'
          ? '目标时刻 s'
          : op === 'coast'
            ? '滑行时长 s'
            : op === 'visit'
              ? '可选引力辅助近心半径 km'
              : '使用上方编号或事件',
    );
    $('value').value = '';
  };
  on('add', () => {
    let op = val('op'),
      id = num('id'),
      v = num('value'),
      c =
        op === 'burn'
          ? { op, dv: val('value').split(',').map(Number), id }
          : op === 'release'
            ? { op, id }
            : op === 'visit'
              ? { op, id, ...(v ? { periKm: v } : {}) }
              : op === 'advance'
                ? { op, at: v }
                : op === 'coast'
                  ? { op, dt: v }
                  : op === 'finish'
                    ? { op }
                    : { op: 'advance', event: op };
    put([...arr(), c]);
    timeline();
    save();
  });
  const hints = [
    '目标半径 km',
    '目标 x,y,z km，飞行秒数',
    '预报秒数',
    '目标编号，首个到达秒数，步长 s',
    '使用当前状态',
    'a,e,i,Ω,ω,ν（km、度）',
    '目标速度 x,y,z km/s',
    'Δv m/s',
  ];
  $('tool').onchange = () => {
    text('hint', hints[$('tool').selectedIndex]);
    toolPlan = [];
    text('answer', '');
    $('args').value = '';
  };
  $('tool').onchange();
  on('solve', () => {
    let a = val('args').split(',').map(Number),
      u = state,
      mu = q.mu,
      b = $('tool').selectedIndex;
    K.check(a.every(Number.isFinite));
    const delta = (v) => ({ op: 'burn', dv: v.map((x, i) => 1000 * (x - u.v[i])) });
    toolPlan = [];
    let ans;
    if (!b) {
      K.check(a[0] > 0, '请输入目标半径');
      const x = K.hohmann(Math.hypot(...u.r), a[0], mu);
      const impulse = (v, n) => ({ op: 'burn', dv: v.map((x) => (x * n) / Math.hypot(...v)) });
      toolPlan = [impulse(u.v, x.dv1), { op: 'coast', dt: x.time }, impulse(u.v, -x.dv2)];
      ans = x;
    } else if (b === 1) {
      const x = K.lambert(u.r, a.slice(0, 3), a[3], mu);
      toolPlan = [delta(x.v), { op: 'coast', dt: a[3] }];
      ans = x;
    } else if (b === 2) {
      toolPlan = [{ op: 'coast', dt: a[0] }];
      ans = K.play(q, toolPlan, 0, index, u);
    } else if (b === 3) {
      const windows = [];
      for (let j = 0; j < 10; j++) {
        let dt = a[1] + j * a[2],
          target = K.targetAt(q, a[0], u.t + dt, u);
        let command = delta(K.lambert(u.r, target.r, dt, mu).v);
        windows.push({ dt, dv: Math.hypot(...command.dv), command });
      }
      windows.sort((x, y) => x.dv - y.dv);
      toolPlan = [windows[0].command, { op: 'coast', dt: windows[0].dt }];
      ans = windows.map(({ dt, dv }) => ({ dt, dv }));
    } else if (b === 4) ans = K.elements(u, mu);
    else if (b === 5) {
      const [a0, e, inc, raan, arg, nu] = a;
      ans = K.cart({ a: a0, e, inc, raan, arg, nu }, mu);
    } else if (b === 6) {
      K.check(a.length === 3);
      ans = delta(a);
      toolPlan = [ans];
    } else {
      let kg = (q.mass - u.used) * (1 - Math.exp(-a[0] / (q.isp * 9.80665)));
      ans = { kg, remaining: q.fuel - u.used - kg };
    }
    text('answer', json(ans, null, 2));
  });
  on('apply', () => {
    K.check(toolPlan.length, '当前工具没有可写入的指令');
    put([...arr(), ...toolPlan]);
    timeline();
    save();
  });

  const canvas = $('sky'),
    g = canvas.getContext('2d');
  function draw() {
    if (!q || !root.open) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      scale = Math.min(2, devicePixelRatio);
    canvas.width = w * scale;
    canvas.height = h * scale;
    g.scale(scale, scale);
    const [yaw, pitch, zoom] = view,
      co = Math.cos,
      si = Math.sin;
    const now = (state.t * num('slider')) / 1000;
    let reach = q.lunar ? 420000 : Math.hypot(...q.initial.r) * 1.18;
    for (let line of [actual, pred, extra])
      for (let a of line) reach = Math.max(reach, Math.hypot(...a.r) * 1.06);
    const u = (0.46 * Math.min(w, h) * zoom) / reach;
    function xy([x, y, z]) {
      return [
        w / 2 + u * (co(yaw) * x - si(yaw) * y),
        h / 2 - u * ((si(yaw) * x + co(yaw) * y) * co(pitch) + z * si(pitch)),
      ];
    }
    function path(points, color, dashed = false) {
      g.strokeStyle = color;
      g.setLineDash(dashed ? [5, 4] : []);
      g.beginPath();
      for (const p of points) g.lineTo(...xy(p.r));
      g.stroke();
      g.setLineDash([]);
    }
    function dot(p, size, c, label = '') {
      const [x, y] = xy(p);
      g.beginPath();
      g.arc(x, y, size, 0, 2 * Math.PI);
      g.fillStyle = c;
      g.fill();
      if (label) {
        g.fillStyle = '#cce5fa';
        g.fillText(label, x + 6, y - 6);
      }
    }
    g.fillStyle = '#060f1c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = i % 5 ? '#22384a' : '#647890';
      g.fillRect((i * 97.65) % w, (i * i * 1.87) % h, 1.2, 1.2);
    }
    let orbit = [];
    for (let i = 0; i <= 144; i++)
      orbit.push(K.propagate(q.initial, (K.period(K.elements(q.initial, q.mu).a, q.mu) * i) / 144, q.mu));
    path(orbit, '#324d6b');
    const sun = q.type === 'tour',
      radius = Math.max(4, (sun ? 695700 : 6378) * u);
    const grd = g.createRadialGradient(w / 2 - 0.3 * radius, h / 2 - 0.45 * radius, 0, w / 2, h / 2, radius);
    grd.addColorStop(0, sun ? '#fff4c7' : '#38789b');
    grd.addColorStop(0.8, sun ? '#ffbd6b' : '#112e50');
    grd.addColorStop(1, sun ? '#e78413' : '#1e5474');
    dot([0, 0, 0], radius, grd);
    if (q.lunar) dot(K.moon(q, now).r, 5, '#becddd', '月球');
    if (q.target) dot(q.target.r, 4, '#ffba71', '目标');
    q.targets.forEach((a, i) =>
      dot(K.targetAt(q, i, now, state).r, 2.8, '#66b9ff', q.targets.length <= 25 ? a.name : ''),
    );
    g.lineWidth = 1.6;
    path(extra, '#bd98ff');
    path(actual, '#5aead1');
    path(pred, '#ffc472', true);
    if (q.type === 'deploy')
      for (let i = 0; i < Math.min(24, q.targets.length); i++)
        path(
          actual.filter((p) => p.craft?.[i]).map((p) => ({ r: p.craft[i] })),
          '#5489ab',
        );
    const point = actual.findLast((x) => x.t <= now) ?? actual[0];
    if (point) {
      dot(point.r, 4.5, '#5aead1', '本船');
      for (const p of point.craft || []) dot(p, 3, '#fff');
    }
    if (state.event) {
      const a = actual.find((p) => p.t >= state.event.t);
      if (a) dot(a.r, 4, '#ff8577', '条件变化');
    }
    text('epoch', 'T+' + fmt(now) + ' s　·　' + fmt(1 / u) + ' km/px');
    const stats = log.filter((a) => a.at <= now + 0.01);
    if (stats.length) {
      const x0 = 12,
        y0 = h - 10;
      for (let [k, col] of [
        ['used', '#5aead1'],
        ['at', '#8abfff'],
        ['gain', '#ffc472'],
      ]) {
        g.strokeStyle = col;
        g.beginPath();
        const high = Math.max(1, ...log.map((a) => a[k] || 0));
        stats.forEach((a, i) =>
          g.lineTo(x0 + (i * (w - 28)) / Math.max(1, log.length - 1), y0 - (32 * (a[k] || 0)) / high),
        );
        g.stroke();
      }
      g.fillStyle = '#a9c1d7';
      g.fillText('各步累计 · 耗油 / 时间 / 收益', 12, h - 48);
    }
  }
  let drag;
  canvas.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, ...view];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onpointermove = (e) => {
    if (drag) {
      view[0] = drag[2] + (e.clientX - drag[0]) * 0.01;
      view[1] = drag[3] + (e.clientY - drag[1]) * 0.01;
      draw();
    }
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    view[2] = Math.max(0.1, Math.min(12, view[2] * Math.exp(-e.deltaY * 0.001)));
    draw();
  };
  new ResizeObserver(draw).observe(canvas);
  on('fit', () => {
    view = [0.16, 0.48, 1];
    draw();
  });
  $('slider').oninput = draw;
  on('play', () => {
    cancelAnimationFrame(anim);
    const t = performance.now();
    function update() {
      const f = Math.min(1, (performance.now() - t) / 8000);
      $('slider').value = 1000 * f;
      draw();
      if (f < 1 && root.open) anim = requestAnimationFrame(update);
    }
    update();
  });
  on('close', () => root.close());
  window.openOrbitLab = guard((tracks) => {
    replay = Array.isArray(tracks);
    storage = 'perigee-lab-v1:' + (window.orbitAccount?.() ?? 'guest') + ':';
    root.showModal();
    if (replay) {
      const a = tracks[0].replay;
      enter(a.item, a.index, a.plan);
      const measured = K.evaluate(q, state, item.refs[index]);
      text(
        'report',
        '原始 ' +
          tracks[0].attempt.kernelVersion +
          ' · ' +
          fmt(tracks[0].attempt.result.score) +
          ' 分　重算 ' +
          K.version +
          ' · ' +
          fmt(measured.score) +
          ' 分。' +
          $('report').textContent,
      );
      let predicted = K.start(q);
      pred = [];
      const tick = record(pred);
      tick(0, predicted);
      for (const c of a.plan) {
        if (predicted.done) break;
        if (c.op === 'advance' && c.at <= predicted.t) continue;
        try {
          predicted = K.run(q, predicted, c, 0, index, tick);
        } catch {
          break;
        }
      }
      if (tracks[1]) {
        let b = tracks[1].replay;
        extra = trace(b.item, b.index, b.plan).path;
        text('overlay', '━ ' + tracks[1].title);
      }
      draw();
    } else {
      let last;
      try {
        last = localStorage.getItem(storage + '自动');
      } catch {}
      if (last) restore(JSON.parse(last));
      else generate();
    }
  });
  $('type').onchange = () => {
    $('size').value = '';
  };
  document.getElementById('openOrbitLab').onclick = () => {
    document.getElementById('missionPicker').close();
    window.openOrbitLab();
  };
})();
