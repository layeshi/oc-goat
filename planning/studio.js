(() => {
  const K = OrbitLab,
    root = document.getElementById('orbitLab'),
    $ = (id) => document.getElementById('ol-' + id),
    val = (id) => $(id).value,
    num = (id) => Number(val(id)),
    text = (id, v) => ($(id).textContent = v),
    fmt = (n, d = 2) => (typeof n === 'number' && Number.isFinite(n) ? Number(n.toFixed(d)) : '—'),
    json = JSON.stringify;
  let storage = 'perigee-lab-v1:';
  const accountStorage = () => 'perigee-lab-v1:' + (window.orbitAccount?.() ?? 'guest') + ':';
  const autoName = (type, level) => '自动 · ' + level + ' · ' + K.names[type];
  function previous(type, level) {
    const prefix = accountStorage();
    for (const key of [autoName(type, level), '自动']) {
      try {
        const p = JSON.parse(localStorage.getItem(prefix + key));
        const goal = p?.item?.q;
        if (
          goal?.type === type &&
          goal.level === level &&
          goal.version === K.version &&
          K.levels.includes(goal.difficulty) &&
          Array.isArray(p.history)
        )
          return p;
      } catch {
        /* Ignore unavailable storage or an unreadable slot. */
      }
    }
  }
  const ops = {
    burn: '点火',
    advance: '推进',
    coast: '滑行',
    release: '释放',
    visit: '访问',
    finish: '结束',
  };
  const TYPE_TO_SUBJECT = {
    orbit: 'transfer',
    deploy: 'constellation',
    capture: 'lunar',
    return: 'freeReturn',
    meet: 'meet',
    tour: 'tour',
  };
  const DIFF_LABELS = { easy: '简单', medium: '中等', hard: '困难' };
  const OPS_BY_TYPE = {
    orbit: ['burn', 'advance', 'coast', 'peri', 'apo', 'finish'],
    deploy: ['release', 'burn', 'advance', 'coast', 'finish'],
    capture: ['burn', 'advance', 'coast', 'moonPeri', 'peri', 'apo', 'finish'],
    return: ['burn', 'advance', 'coast', 'moonPeri', 'peri', 'apo', 'finish'],
    meet: ['burn', 'advance', 'coast', 'visit', 'peri', 'apo', 'finish'],
    tour: ['burn', 'advance', 'coast', 'visit', 'peri', 'apo', 'finish'],
  };

  let item,
    q,
    state,
    index = 0,
    history = [],
    results = [],
    pendingPlan = [],
    planErrors = [],
    selection = -1,
    pred = [],
    actual = [],
    extra = [],
    baselineVisible = false,
    toolPlan = [],
    replay = false,
    replayMeta = null,
    anim = 0,
    playing = false,
    view = [0.16, 0.48, 1],
    log = [],
    previewState = 'none',
    lastFeedback = { tone: 'info', text: '' },
    lastExecDiff = null,
    leavingToHome = false,
    finishedNotified = false,
    confirmRestoreFocus = null;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node[k] = v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of children) {
      if (c == null || c === false) continue;
      node.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return node;
  }

  const fmtCompact = (n, d = 3) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) return '';
    if (Math.abs(n) >= 1e5 || (Math.abs(n) > 0 && Math.abs(n) < 1e-4)) return String(Number(n.toPrecision(6)));
    return String(Number(n.toFixed(d)));
  };
  const vstr = (v, d = 6) => (Array.isArray(v) ? v.map((n) => fmt(n, d)).join(', ') : '—');
  const vcompact = (v) => (Array.isArray(v) ? v.map((n) => fmtCompact(n, 2)).join(', ') : '—');
  const norm3 = (v) => (Array.isArray(v) && v.length === 3 ? Math.hypot(v[0], v[1], v[2]) : 0);
  const date = () => new Date().toLocaleString('zh-CN', { hour12: false });

  function opKeyOf(cmd) {
    if (!cmd) return 'burn';
    if (cmd.op === 'advance' && cmd.event) return cmd.event;
    return cmd.op || 'burn';
  }
  function opLabel(key) {
    const sun = q?.type === 'tour';
    return (
      {
        burn: q?.type === 'deploy' ? '指定卫星点火' : '在此时点火',
        advance: '飞到指定时刻',
        coast: '再飞一段时间',
        peri: sun ? '飞到近日点' : '飞到近地点',
        apo: sun ? '飞到远日点' : '飞到远地点',
        moonPeri: '飞到近月点',
        release: '释放卫星',
        visit: q?.type === 'tour' ? '访问天体' : '交会目标',
        finish: '结束并结算',
      }[key] ||
      ops[key] ||
      key
    );
  }
  function applicableOps() {
    return OPS_BY_TYPE[q?.type] || OPS_BY_TYPE.orbit;
  }
  function targetLabel(i) {
    const t = q?.targets?.[i];
    if (!t) return '#' + i;
    if (q.type === 'deploy') return `${t.name}（倾角 ${fmt(t.inc, 1)}°）`;
    const mode = t.mode === 'flyby' ? '飞越' : '交会';
    return `${t.name}（${mode} · 收益 ${t.value} · T+${fmt(t.time, 0)} s）`;
  }
  function cmdSummary(c) {
    if (!c) return '';
    if (c.op === 'burn') {
      const mag = norm3(c.dv);
      const who = q?.type === 'deploy' && c.id != null ? `${q.targets?.[c.id]?.name ?? '#' + c.id} · ` : '';
      return `${who}|Δv| ${fmt(mag, 2)} m/s`;
    }
    if (c.op === 'advance') {
      if (c.event) return Number.isFinite(c.at) ? `最晚到第 ${fmt(c.at, 1)} 秒` : '';
      return `任务第 ${fmt(c.at, 1)} 秒`;
    }
    if (c.op === 'coast') return `再飞 ${fmt(c.dt, 1)} 秒`;
    if (c.op === 'release') return q?.targets?.[c.id]?.name ?? `卫星 #${c.id}`;
    if (c.op === 'visit') {
      const name = q?.targets?.[c.id]?.name ?? `目标 #${c.id}`;
      return name + (Number.isFinite(c.periKm) ? ` · 引力辅助 ${fmt(c.periKm, 0)} km` : '');
    }
    if (c.op === 'finish') return '结束当前场景并结算';
    return '';
  }

  function validateCmd(c, stepNo) {
    if (!c || typeof c !== 'object' || Array.isArray(c)) {
      return { line: stepNo, field: '指令对象', message: `第 ${stepNo} 步必须是 JSON 对象` };
    }
    const allowed = applicableOps();
    const key = opKeyOf(c);
    if (!allowed.includes(key)) {
      return { line: stepNo, field: 'op', message: `第 ${stepNo} 步 [op]：当前题型不支持“${opLabel(key)}”指令` };
    }
    if (c.op === 'burn') {
      if (!Array.isArray(c.dv) || c.dv.length !== 3 || !c.dv.every(Number.isFinite)) {
        return { line: stepNo, field: 'dv', message: `第 ${stepNo} 步 [dv]：需要 3 个有效数字（x, y, z，单位 m/s）` };
      }
      const m = norm3(c.dv);
      if (m <= 0 || m > 300000) {
        return { line: stepNo, field: 'dv', message: `第 ${stepNo} 步 [dv]：速度增量须大于 0 且不超过 300000 m/s` };
      }
      if (q?.type === 'deploy' && (!Number.isInteger(c.id) || !q.targets[c.id])) {
        return { line: stepNo, field: 'id', message: `第 ${stepNo} 步 [id]：请选择有效的目标卫星编号` };
      }
    } else if (c.op === 'coast') {
      if (!Number.isFinite(c.dt) || c.dt <= 0) {
        return { line: stepNo, field: 'dt', message: `第 ${stepNo} 步：再飞的秒数必须大于 0` };
      }
    } else if (c.op === 'advance') {
      if (c.event) {
        if (!['peri', 'apo', 'moonPeri'].includes(c.event)) {
          return { line: stepNo, field: 'event', message: `第 ${stepNo} 步 [event]：未知的轨道事件` };
        }
        if (c.at !== undefined && (!Number.isFinite(c.at) || c.at <= 0)) {
          return { line: stepNo, field: 'at', message: `第 ${stepNo} 步 [at]：最晚时刻必须为正数（s）` };
        }
      } else if (!Number.isFinite(c.at) || (stepNo === 1 && state && c.at <= state.t)) {
        return {
          line: stepNo,
          field: 'at',
          message:
            stepNo === 1 && state && Number.isFinite(c.at) && c.at <= state.t
              ? `第 ${stepNo} 步：任务已到第 ${fmt(state.t, 1)} 秒，请填更晚的时刻`
              : `第 ${stepNo} 步：请填写要飞到任务的第几秒`,
        };
      }
    } else if (c.op === 'release') {
      if (!Number.isInteger(c.id) || !q?.targets?.[c.id]) {
        return { line: stepNo, field: 'id', message: `第 ${stepNo} 步 [id]：无效的释放卫星编号` };
      }
    } else if (c.op === 'visit') {
      const target = q?.targets?.[c.id];
      if (!Number.isInteger(c.id) || !target) {
        return { line: stepNo, field: 'id', message: `第 ${stepNo} 步 [id]：无效的目标编号` };
      }
      if (c.periKm !== undefined && (!Number.isFinite(c.periKm) || (target.radius && c.periKm <= target.radius + 200))) {
        return { line: stepNo, field: 'periKm', message: `第 ${stepNo} 步 [periKm]：引力辅助近心半径过小或无效` };
      }
    }
    return null;
  }

  function parsePlanText(raw) {
    const lines = String(raw || '').split('\n');
    const cmds = [];
    const errors = [];
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const lineNo = idx + 1;
      let obj;
      try {
        obj = JSON.parse(trimmed);
      } catch {
        errors.push({ line: lineNo, field: 'JSON', message: `第 ${lineNo} 行 [JSON]：语法无法解析，请检查逗号与括号` });
        return;
      }
      const err = validateCmd(obj, cmds.length + 1);
      if (err) errors.push({ ...err, line: lineNo, message: err.message.replace(/^第 \d+ 步/, `第 ${lineNo} 行`) });
      cmds.push(obj);
    });
    return { cmds, errors };
  }

  function validatePending() {
    planErrors = [];
    pendingPlan.forEach((c, i) => {
      const err = validateCmd(c, i + 1);
      if (err) planErrors.push({ ...err, index: i });
    });
    renderPlanError();
    return planErrors;
  }

  function arr() {
    if (planErrors.length) throw Error(planErrors[0].message);
    return JSON.parse(json(pendingPlan));
  }

  function put(plan) {
    pendingPlan = Array.isArray(plan) ? plan.map((x) => JSON.parse(json(x))) : [];

    validatePending();
    $('cards')
      .querySelector('.active')
      ?.classList.toggle(
        'is-error',
        planErrors.some((e) => e.index === activeStep),
      );
    if (previewState === 'fresh') {
      stopPlayback();
      previewState = 'stale';
      pred = [];
      if (!state?.done) {
        setFeedback('warn', '计划已修改，上次预演已过期；请重新点击“预演”核对轨迹。');
      }
    }
    renderCards();
    draw();
    schedulePreview();
    updateActionControls();
  }

  function setFeedback(tone, message) {
    lastFeedback = { tone: tone || 'info', text: message || '' };
    const box = $('msg');
    box.textContent = lastFeedback.text;
    box.className =
      'ol-status-box' + (tone === 'ok' ? ' is-ok' : tone === 'err' ? ' is-err' : tone === 'warn' ? ' is-warn' : '');
  }
  const msg = (v, tone = 'info') => setFeedback(tone, v);

  const guard = (f) => async (e) => {
    try {
      await f(e);
    } catch (err) {
      setFeedback('err', err?.message || String(err));
    }
  };
  const on = (id, f) => ($(id).onclick = guard(f));

  for (const [type, label] of Object.entries(K.names)) $('type').add(new Option(label, type));

  function touchTrain() {
    if (!replay) window.Train?.touch?.();
    syncTrainUi();
  }

  function pack() {
    return {
      item,
      index,
      history,
      results,
      burnFrames: pendingPlan.map((c) => bases.get(c) ?? null),
      plan: pendingPlan.map((x) => json(x)).join('\n'),
      date: date(),
    };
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

  function updateStorageScope() {
    const user = window.Train?.user?.();
    const acct = window.orbitAccount?.();
    text(
      'storage-scope',
      user
        ? `当前账号：${user.displayName || user.id}（本机隔离 + 云端同步）`
        : acct && acct !== 'guest'
          ? `存储范围：本机 · 账号 ${acct}`
          : '存储范围：本机浏览器（游客模式，清理数据将丢失，可导出 JSON 备份）',
    );
  }

  function save(name) {
    if (replay || !item) return;
    name ??= autoName(q.type, q.level);
    try {
      localStorage.setItem(storage + name, json(pack()));
      slots();
      $('slots').value = storage + name;
      text('saved', '已保存本机 · ' + date());
    } catch {
      text('saved', '本地保存失败，请导出文件');
    }
  }

  function syncTrainUi() {
    const tv = document.body.dataset.trainView || root.dataset.view || 'pro';
    root.dataset.view = tv;
    for (const btn of $('view-switch').querySelectorAll('button[data-view]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.view === tv));
    }
    const tMsg = window.Train?.message?.();
    text('train-msg', tMsg || $('saved').textContent || '');
    updateStorageScope();
    if (root.open && q) draw();
  }

  function setViewMode(v) {
    if (window.Train?.view) window.Train.view(v);
    else document.body.dataset.trainView = v;
    root.dataset.view = v;
    syncTrainUi();
  }

  $('view-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (btn) setViewMode(btn.dataset.view);
  });
  on('cinema-exit', () => setViewMode('guided'));

  let predictedState,
    timer,
    activeStep = 0,
    globalView = false;
  const right = root.querySelector('.ol-col-right');
  function showPanel(tab) {
    $('drawer').hidden = true;
    right.scrollTop = 0;
    if (tab === 'report') $('report').scrollIntoView({ block: 'nearest' });
  }
  on('dismiss', () => ($('drawer').hidden = true));
  for (const id of ['more', 'menu'])
    on(id, () => {
      $('drawer').hidden = false;
      $('drawer').scrollTop = id === 'more' ? $('checks').offsetTop - 90 : 0;
      $('dismiss').focus({ preventScroll: true });
    });

  function mission() {
    const s = (previewState === 'fresh' && predictedState) || state;
    const r = K.assess(q, s),
      a = K.assess(q, state);
    const v = q.goal,
      n = q.targets.length;
    const targets = { 安全与预算: '在截止前完成，遵守安全与燃料限制' };
    let goal,
      extraRule = '';
    if (q.type === 'orbit') {
      goal =
        '调至近地点 ' + fmt(v.rp - 6378.137, 1) + ' / 远地点 ' + fmt(v.ra - 6378.137, 1) + ' km，倾角 ' + fmt(v.inc) + '°';
      targets['近远地点偏差 km'] = '两端误差均 < ' + q.tol + ' km';
      targets['倾角误差 °'] = '< 0.15°';
      targets['升交点误差 °'] = '升交点赤经 ' + fmt(v.raan, 5) + '°，误差 < 0.003 rad';
      targets['到达时差 s'] = 'T+' + fmt(q.arrival) + ' s，误差 < 2 s';
      targets['到达偏差 km'] = '距目标位置 < ' + q.tol + ' km';
    } else if (q.type === 'return') {
      goal = '5 天内绕月，近月高度 100–3000 km，自然返回入界角 −6.5° ± ' + v.tol + '°';
      targets['近月高度 km'] = '100–3000 km，5 天内飞越';
      targets['入界角 °'] = '120 km 高度，−6.5° ± ' + v.tol + '°';
      extraRule = !v.correction
        ? '只允许初次注入'
        : s.peri
          ? '已飞越，修正锁定'
          : '飞越前剩余修正量 ' + fmt(v.correction - s.correction) + ' m/s';
    } else if (q.type === 'capture') {
      goal = '在时间窗内进入 ' + fmt(v.alt) + ' ± ' + v.tol + ' km 环月圆轨道';
      targets['近月点高度 km'] = targets['远月点高度 km'] = fmt(v.alt) + ' ± ' + v.tol + ' km';
      targets['到达时间 s'] = 'T+' + v.window.join('–') + ' s';
      targets['月心倾角 °'] = fmt(v.inc) + '°，误差 < 0.4°';
      targets['到达纬度 °'] = '月心赤道面距离 < 30 km';
    } else if (q.type === 'deploy') {
      goal = '部署 ' + n + ' 颗卫星到 ' + q.planes + ' 个轨道面，保持至少 50 m 间隔';
      targets['已释放'] = n + ' 颗';
      targets['构型偏差 km'] = '< 30 km';
      targets['速度偏差 m/s'] = '< 0.04 m/s';
    } else {
      goal = '从 ' + n + ' 个目标中至少' + (q.type === 'tour' ? '访问' : '交会') + q.required + ' 个，尽量提高总收益';
      targets['访问数'] = '≥ ' + q.required;
    }
    text('goal', goal);
    const optimize =
      q.objective === 'gain' ? '提高总收益' : q.type === 'deploy' ? '降低平均耗油、用时和构型偏差' : '节省推进剂';
    const value = (x) => (x == null ? '待发生' : typeof x === 'string' ? x : fmt(x, 5));
    const line = (k) => {
      const current = value(a.metric[k]),
        projected = value(r.metric[k]);
      if (k === '近远地点偏差 km')
        return '最大高度差 ' + current + (s === state ? '' : ' → 预计 ' + projected) + ' km · 要求 < ' + q.tol + ' km';
      return k + ' · 当前 ' + current + (s === state ? '' : ' → 预计 ' + projected) + ' · ' + targets[k];
    };
    const failed = Object.keys(r.tests).find((k) => !r.tests[k]);
    const summary = failed || Object.keys(a.tests).find((k) => !a.tests[k]);
    const result = s === state ? (state.done ? '实测' : '当前') : '预计';
    const diff = summary ? line(summary) : '';
    text('gap', s.reason || (r.passed ? '✓ ' + result + '达标' + (diff ? ' · ' + diff : '') : diff));
    $('gap').className = r.passed ? 'pass' : '';
    const snap = K.snapshot(q, state);
    text(
      'kpi',
      (q.level === 'L3' ? '场景 ' + (index + 1) + '/' + q.count + ' · ' : '') +
        '剩余 ' +
        fmt(snap.timeLeft, 1) +
        ' s · ' +
        fmt(snap.remaining) +
        ' kg' +
        (q.objective === 'gain' ? '' : ' · ' + optimize) +
        (q.objective === 'gain' ? ' · 收益 ' + state.gain : ''),
    );
    text(
      'checks',
      [
        goal,
        ...Object.entries(r.tests).map(
          ([k, ok]) => (ok ? '✓ ' : '○ ') + (k === '近远地点偏差 km' ? k + ' · ' : '') + line(k),
        ),
        extraRule,
        '截止 T+' +
          fmt(state.deadline) +
          ' s · ' +
          (q.type === 'deploy' ? '每星' : '') +
          '燃料上限 ' +
          fmt(q.fuel, 4) +
          ' kg',
        '安全半径 ' + fmt(q.floor) + '–' + fmt(q.ceiling) + ' km',
        '达标后尽量' + optimize,
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  function schedulePreview() {
    clearTimeout(timer);
    mission();
    renderDisturbance();
    if (
      !root.open ||
      replay ||
      state.done ||
      !pendingPlan.length ||
      planErrors.length ||
      !$('auto').checked ||
      $('auto').disabled
    )
      return;
    timer = setTimeout(
      guard(() => {
        if (root.open && !replay && !state.done) preview();
      }),
      350,
    );
  }
  $('auto').onchange = schedulePreview;

  function record(list) {
    return (t, p) => {
      if (!list.length || t - list.at(-1).t > q.deadline / 3500 || p.shots != null)
        list.push({
          t,
          r: p.r,
          used: p.used,
          gain: p.gain,
          craft: p.craft?.map((c) => c.r),
          ids: p.craft?.map((c) => c.id),
        });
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
      const beforeUsed = s.used;
      const beforeEvent = s.event;
      s = K.run(it.q, s, c, live ? it.key : 0, i, tick);
      tick(s.t, s);
      if (c.op === 'burn') path.at(-1).burn = s.craft.find((x) => x.id === c.id)?.r || s.r;
      details.push({
        at: fmt(s.t),
        cmd: c,
        gain: s.gain,
        used: fmt(s.used, 5),
        stepUsed: fmt(s.used - beforeUsed, 5),
        actual: c.op === 'burn' ? s.lastDv : undefined,
        event: !beforeEvent && s.event ? s.event : null,
      });
    }
    return { s, path, details };
  }

  function closeConfirm() {
    const modal = $('confirm');
    if (modal.hidden) return;
    modal.hidden = true;
    $('confirm-actions').replaceChildren();
    if (confirmRestoreFocus && typeof confirmRestoreFocus.focus === 'function') {
      confirmRestoreFocus.focus();
    }
    confirmRestoreFocus = null;
  }

  function openConfirm({ title, body, extraText, actions }) {
    confirmRestoreFocus = document.activeElement;
    text('confirm-title', title);
    text('confirm-body', body);
    const ex = $('confirm-extra');
    if (extraText) {
      ex.textContent = extraText;
      ex.hidden = false;
    } else {
      ex.hidden = true;
    }
    const bar = $('confirm-actions');
    bar.replaceChildren();
    let defaultBtn = null;
    actions.forEach((act) => {
      const btn = el('button', {
        type: 'button',
        className: act.primary ? 'go' : act.danger ? 'ol-btn-danger' : '',
        text: act.label,
        onclick: () => {
          closeConfirm();
          act.onClick?.();
        },
      });
      if (act.defaultFocus) defaultBtn = btn;
      bar.append(btn);
    });
    $('confirm').hidden = false;
    (defaultBtn || bar.firstElementChild)?.focus();
  }

  $('confirm').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeConfirm();
      return;
    }
    if (e.key === 'Tab') {
      const btns = Array.from($('confirm').querySelectorAll('button:not(:disabled)'));
      if (!btns.length) return;
      const idx = btns.indexOf(document.activeElement);
      if (e.shiftKey && idx <= 0) {
        e.preventDefault();
        btns.at(-1).focus();
      } else if (!e.shiftKey && (idx === btns.length - 1 || idx < 0)) {
        e.preventDefault();
        btns[0].focus();
      }
    }
  });

  function stopPlayback() {
    stopFinale();
    cancelAnimationFrame(anim);
    anim = 0;
    playing = false;
    text('play', '▶');
  }

  function defaultCmdForOp(key) {
    if (key === 'burn') {
      return q?.type === 'deploy'
        ? { op: 'burn', id: nextUnreleasedOrReleasedId(true), dv: [0, 0, 0] }
        : { op: 'burn', dv: [0, 0, 0] };
    }
    if (key === 'advance')
      return { op: 'advance', at: Math.round((state?.t || 0) + (q?.type === 'tour' ? 86400 * 30 : 1800)) };
    if (key === 'coast') return { op: 'coast', dt: q?.type === 'tour' ? 86400 * 15 : 1800 };
    if (key === 'peri' || key === 'apo' || key === 'moonPeri') return { op: 'advance', event: key };
    if (key === 'release') return { op: 'release', id: nextUnreleasedOrReleasedId(false) };
    if (key === 'visit') return { op: 'visit', id: nextUnvisitedTargetId() };
    if (key === 'finish') return { op: 'finish' };
    return { op: 'burn', dv: [0, 0, 0] };
  }

  function nextUnreleasedOrReleasedId(forBurn) {
    if (!q?.targets?.length) return 0;
    if (forBurn) {
      const released = state?.craft?.map((c) => c.id) || [];
      if (released.length) return released.at(-1);
      const pendingRel = pendingPlan.findLast((c) => c.op === 'release');
      return pendingRel ? pendingRel.id : 0;
    }
    const used = new Set([
      ...(state?.craft?.map((c) => c.id) || []),
      ...pendingPlan.filter((c) => c.op === 'release').map((c) => c.id),
    ]);
    for (let i = 0; i < q.targets.length; i++) if (!used.has(i)) return i;
    return 0;
  }

  function nextUnvisitedTargetId() {
    if (!q?.targets?.length) return 0;
    const used = new Set([...(state?.visited || []), ...pendingPlan.filter((c) => c.op === 'visit').map((c) => c.id)]);
    for (let i = 0; i < q.targets.length; i++) if (!used.has(i)) return i;
    return 0;
  }

  function populateOpSelectors() {
    const allowed = applicableOps();
    const sel = $('op');
    const prev = sel.value;
    sel.replaceChildren(...allowed.map((k) => new Option(opLabel(k), k)));
    sel.value = allowed.includes(prev) ? prev : allowed[0];
    populateComposerTarget();
    updateComposerFields();
  }

  function populateComposerTarget() {
    const sel = $('target-select');
    sel.replaceChildren();
    if (q?.targets?.length) {
      q.targets.forEach((_, i) => sel.add(new Option(`${i} · ${targetLabel(i)}`, String(i))));
    }
  }

  function updateComposerFields() {
    const op = val('op');
    const needTarget = (op === 'burn' && q?.type === 'deploy') || op === 'release' || op === 'visit';
    const hasTargets = !!q?.targets?.length;
    $('target-select').hidden = !(needTarget && hasTargets);
    $('id').hidden = !(needTarget && !hasTargets);
    if (needTarget && hasTargets) {
      const def =
        op === 'release'
          ? nextUnreleasedOrReleasedId(false)
          : op === 'burn'
            ? nextUnreleasedOrReleasedId(true)
            : nextUnvisitedTargetId();
      $('target-select').value = String(def);
    }
  }

  function makeNumericInput(rawVal, decimals, ariaLabel, onCommit) {
    let exact = Number.isFinite(rawVal) ? rawVal : 0;
    const inp = el('input', {
      type: 'text',
      inputmode: 'decimal',
      'aria-label': ariaLabel,
      value: fmtCompact(exact, decimals),
      title: '精确值：' + exact,
    });
    inp.dataset.dirty = '0';
    inp.onfocus = () => {
      inp.dataset.dirty = '0';
      inp.value = String(exact);
    };
    inp.oninput = () => {
      inp.dataset.dirty = '1';
      const parsed = Number(inp.value.trim());
      if (inp.value.trim() !== '' && Number.isFinite(parsed)) {
        exact = parsed;
        inp.title = '精确值：' + exact;
        onCommit(parsed);
      }
    };
    inp.onblur = () => {
      if (inp.dataset.dirty === '1') {
        const parsed = Number(inp.value.trim());
        if (inp.value.trim() !== '' && Number.isFinite(parsed)) {
          exact = parsed;
          onCommit(parsed);
        }
      }
      inp.value = fmtCompact(exact, decimals);
      inp.dataset.dirty = '0';
    };
    return inp;
  }

  function onCardMutated(reRender = false) {
    validatePending();
    $('cards')
      .querySelector('.active')
      ?.classList.toggle(
        'is-error',
        planErrors.some((e) => e.index === activeStep),
      );
    if (previewState === 'fresh') {
      stopPlayback();
      previewState = 'stale';
      renderDisturbance();
      pred = [];
      if (!state?.done) setFeedback('warn', '计划已修改，上次预演已过期；请重新预演确认效果。');
      draw();
    }
    schedulePreview();
    if (reRender) renderCards();
    updateActionControls();
    save();
    touchTrain();
  }

  function renderPlanError() {
    const box = $('plan-error');
    if (!planErrors.length) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.textContent = planErrors.map((e) => '• ' + e.message).join('\n');
  }

  // Only the selected command needs an editor. Resolve its local frame at
  // the predicted burn instant, never using future L3 disturbances.
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const unit = (v) => v.map((x) => x / norm3(v));
  const bases = new WeakMap(),
    inertial = new WeakSet();
  function frame(s, cmd) {
    const craft = q.type === 'deploy' ? s.craft.find((c) => c.id === cmd.id) : s;
    if (!craft) return null;
    let { r, v } = craft,
      name = q.type === 'tour' ? '日心' : '地心';
    if (q.lunar) {
      const m = K.moon(q, s.t);
      const rel = r.map((x, i) => x - m.r[i]);
      if (norm3(rel) < 66000) {
        r = rel;
        v = v.map((x, i) => x - m.v[i]);
        name = '月心';
      }
    }
    if (!(norm3(cross(r, v)) > 1e-10)) return null;
    const R = unit(r),
      N = unit(cross(r, v));
    return { name, axes: [cross(N, R), R, N] };
  }
  const localDv = (axes, dv) => axes.map((v) => v.reduce((sum, x, i) => sum + x * dv[i], 0));
  const spaceDv = (axes, dv) => [0, 1, 2].map((i) => axes.reduce((sum, v, k) => sum + v[i] * dv[k], 0));
  function dial(label, raw, step, span, commit, positive = false) {
    let current = raw;
    const slider = el('input', {
      type: 'range',
      min: positive ? 0 : -span,
      max: span,
      step: 'any',
      value: raw,
      'aria-label': label + ' 滑杆',
    });
    function update(v) {
      current = v;
      if (Math.abs(v) > Number(slider.max)) {
        slider.max = Math.abs(v) * 1.25;
        if (!positive) slider.min = -Number(slider.max);
      }
      slider.value = v;
      commit(v);
    }
    const field = makeNumericInput(raw, 5, label, update);
    function apply(v) {
      field.value = String(Number(v.toFixed(9)));
      field.dispatchEvent(new Event('input'));
    }
    slider.oninput = () => apply(Math.round(Number(slider.value) / step) * step);
    const btn = (sign, d) =>
      el('button', {
        type: 'button',
        text: sign,
        title: sign + step,
        'aria-label': label + sign + step,
        onclick: () => apply(current + d * step),
      });
    return el(
      'div',
      {},
      el('div', { className: 'ol-control-row' }, el('label', { text: label }), btn('−', -1), field, btn('+', 1)),
      slider,
    );
  }
  function burnEditor(body, cmd, idx, summary) {
    let f;
    try {
      const prior = K.play(q, pendingPlan.slice(0, idx), 0, index, state);
      if (!prior.done) f = frame(prior, cmd);
    } catch {
      /* Incomplete earlier command. Keep inertial editing available. */
    }
    const dv = Array.isArray(cmd.dv) && cmd.dv.length === 3 && cmd.dv.every(Number.isFinite) ? cmd.dv : [0, 0, 0];
    const local = f && !inertial.has(cmd);
    const coords = local ? localDv(f.axes, dv) : dv.slice();
    const old = bases.get(cmd);
    if (f && !old) bases.set(cmd, f);
    const change = (next) => {
      cmd.dv = next;
      if (f) bases.set(cmd, f);
      summary.textContent = cmdSummary(cmd);
      onCardMutated();
    };
    if (f) {
      const toggle = el('button', {
        type: 'button',
        className: 'ol-btn-xs',
        text: local ? '切换 X/Y/Z' : '切换轨道方向',
        onclick: () => {
          if (local) inertial.add(cmd);
          else inertial.delete(cmd);
          renderCards();
        },
      });
      body.append(el('div', { className: 'ol-row' }, el('b', { text: local ? f.name + '轨道方向' : '惯性坐标' }), toggle));
      if (old && localDv(old.axes, dv).some((x, i) => Math.abs(x - localDv(f.axes, dv)[i]) > 1e-10)) {
        body.append(
          el('small', {
            text: '轨道已变化，保留原空间向量。原' + old.name + '分量 ' + vstr(localDv(old.axes, dv), 6) + ' m/s',
          }),
          el('button', {
            text: '按原分量重算方向',
            onclick: () => {
              change(spaceDv(f.axes, localDv(old.axes, dv)));
              renderCards();
            },
          }),
        );
      }
    } else body.append(el('small', { text: '前序状态不可用，暂用惯性 X/Y/Z。请核对前序步骤及卫星释放状态。' }));
    coords.forEach((x, i) =>
      body.append(
        dial(
          (local ? ['切向', '径向', '法向'] : ['X', 'Y', 'Z'])[i] + ' Δv (m/s)',
          x,
          0.1,
          Math.max(100, Math.abs(x) * 1.5),
          (v) => {
            coords[i] = v;
            change(local ? spaceDv(f.axes, coords) : coords.slice());
          },
        ),
      ),
    );
  }

  function selectStep(idx) {
    activeStep = idx;
    renderCards();
    stopPlayback();
    const t = stepTimes[idx];
    if (previewState === 'fresh' && t != null) $('slider').value = (1000 * t) / Math.max(0.001, duration());
    draw();
    $('cards').querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }
  function renderCards() {
    activeStep = Math.max(0, Math.min(activeStep, pendingPlan.length - 1));
    const wrap = $('cards');
    const emptyBox = $('empty-guide');
    text('pending-count', String(pendingPlan.length));

    const showEmpty = !replay && !state?.done && pendingPlan.length === 0;
    emptyBox.hidden = !showEmpty;
    if (showEmpty) {
      text('empty-title', history.length ? '后续暂无待执行指令' : '尚未编排机动计划');
      text(
        'empty-desc',
        q.level === 'L2'
          ? '先载入示例方案预演完整过程，或添加第一条指令开始自主规划。'
          : history.length
            ? '可继续添加下一条修正指令并预演，若目标已满足可直接点击“结束并结算”。'
            : 'L3 自主决策支持先预演再分步正式执行。可先用示例走一遍，或直接添加第一步机动。',
      );
      $('guide-example').hidden = history.length > 0;
      text('guide-add', history.length ? '添加下一条指令' : q.type === 'deploy' ? '添加第一次释放' : '添加第一次机动');
    }

    const allowed = applicableOps();
    const errByIdx = new Map();
    for (const e of planErrors) if (e.index != null) errByIdx.set(e.index, e);

    const nodes = pendingPlan.map((cmd, idx) => {
      const key = opKeyOf(cmd);
      const cardErr = errByIdx.get(idx);
      const stepNum = history.length + idx + 1;
      const summarySpan = el('span', { className: 'ol-step-summary', text: cmdSummary(cmd) });

      if (idx !== activeStep)
        return el(
          'div',
          { className: 'ol-step-card' + (cardErr ? ' is-error' : '') },
          el(
            'button',
            { type: 'button', className: 'ol-fold', onclick: () => selectStep(idx) },
            el('span', { className: 'ol-step-num', text: stepNum }),
            el('b', { text: opLabel(key) }),
            summarySpan,
          ),
        );
      const opSel = el('select', { 'aria-label': `第 ${stepNum} 步指令类型` });
      const opList = allowed.includes(key) ? allowed : [key, ...allowed];
      opList.forEach((k) => opSel.add(new Option(opLabel(k), k)));
      opSel.value = key;
      opSel.onchange = () => {
        pendingPlan[idx] = defaultCmdForOp(opSel.value);
        onCardMutated(true);
      };

      const body = el('div', { className: 'ol-step-body' });

      const timing = {
        burn: '执行到这一步时点火。想晚点点火，先在前面加一步飞行。',
        advance: '从任务开始算。填 600 就飞到任务第 600 秒。',
        coast: '从这一步开始算。填 600 就再飞 600 秒。',
        peri: q.type === 'tour' ? '飞到下一次离太阳最近的位置。' : '飞到下一次离地球最近的位置。',
        apo: q.type === 'tour' ? '飞到下一次离太阳最远的位置。' : '飞到下一次离地球最远的位置。',
        moonPeri: '飞到下一次离月球最近的位置。',
      };
      if (timing[key]) {
        const next = cmd.op === 'burn' ? '' : '这一步不点火，要点火请把下一步设为“' + opLabel('burn') + '”。';
        body.append(
          el(
            'details',
            { className: 'ol-inline-help' },
            el('summary', { text: '时机说明' }),
            el('small', { className: 'ol-timing', text: timing[key] + next }),
          ),
        );
      }
      if (cmd.op === 'advance' && cmd.event) {
        body.append(
          el(
            'label',
            {},
            el('input', {
              type: 'checkbox',
              checked: cmd.at != null,
              onchange: (e) => {
                if (e.target.checked) cmd.at = state.deadline;
                else delete cmd.at;
                onCardMutated(true);
              },
            }),
            ' 设置最晚停止时间',
          ),
        );
      }
      if (cmd.op === 'burn') {
        if (q.type === 'deploy') {
          const satSel = el('select', { 'aria-label': `第 ${stepNum} 步目标卫星` });
          q.targets.forEach((_, ti) => satSel.add(new Option(`${ti} · ${targetLabel(ti)}`, String(ti))));
          satSel.value = String(cmd.id ?? 0);
          satSel.onchange = () => {
            cmd.id = Number(satSel.value);
            summarySpan.textContent = cmdSummary(cmd);
            onCardMutated(true);
          };
          body.append(el('div', { className: 'ol-field' }, el('label', { text: '目标卫星' }), satSel));
        }
        burnEditor(body, cmd, idx, summarySpan);
      } else if (cmd.op === 'coast' || (cmd.op === 'advance' && (!cmd.event || cmd.at != null))) {
        const key = cmd.op === 'coast' ? 'dt' : 'at';
        body.append(
          dial(
            key === 'dt' ? '再飞多少秒' : cmd.event ? '最晚到第几秒' : '飞到任务第几秒',
            cmd[key] || 0,
            1,
            Math.max(state.deadline, cmd[key] || 0),
            (v) => {
              cmd[key] = v;
              summarySpan.textContent = cmdSummary(cmd);
              onCardMutated();
            },
            true,
          ),
        );
      } else if (cmd.op === 'release') {
        const satSel = el('select', { 'aria-label': `第 ${stepNum} 步释放卫星` });
        q.targets.forEach((_, ti) => satSel.add(new Option(`${ti} · ${targetLabel(ti)}`, String(ti))));
        satSel.value = String(cmd.id ?? 0);
        satSel.onchange = () => {
          cmd.id = Number(satSel.value);
          summarySpan.textContent = cmdSummary(cmd);
          onCardMutated(false);
        };
        body.append(el('div', { className: 'ol-field' }, el('label', { text: '释放卫星' }), satSel));
      } else if (cmd.op === 'visit') {
        const tSel = el('select', { 'aria-label': `第 ${stepNum} 步访问目标` });
        q.targets.forEach((_, ti) => tSel.add(new Option(`${ti} · ${targetLabel(ti)}`, String(ti))));
        tSel.value = String(cmd.id ?? 0);
        tSel.onchange = () => {
          cmd.id = Number(tSel.value);
          delete cmd.periKm;
          delete cmd.reverse;
          onCardMutated(true);
        };
        body.append(el('div', { className: 'ol-field' }, el('label', { text: '目标' }), tSel));
        const tgt = q.targets[cmd.id];
        if (tgt?.mode === 'flyby' && tgt.gm) {
          body.append(
            el(
              'label',
              {},
              el('input', {
                type: 'checkbox',
                checked: !!cmd.reverse,
                onchange: (e) => {
                  if (e.target.checked) cmd.reverse = true;
                  else delete cmd.reverse;
                  onCardMutated(false);
                },
              }),
              ' 引力辅助反向偏转（填写近心半径后生效）',
            ),
          );
          const periInp = el('input', {
            type: 'text',
            inputmode: 'decimal',
            placeholder: `大于 ${Math.round((tgt.radius || 0) + 200)} km（可选）`,
            value: cmd.periKm != null ? fmtCompact(cmd.periKm, 1) : '',
            'aria-label': `第 ${stepNum} 步引力辅助近心半径`,
          });
          periInp.oninput = () => {
            const raw = periInp.value.trim();
            if (!raw) delete cmd.periKm;
            else if (Number.isFinite(Number(raw))) cmd.periKm = Number(raw);
            summarySpan.textContent = cmdSummary(cmd);
            onCardMutated(false);
          };
          body.append(el('div', { className: 'ol-field' }, el('label', { text: '引力辅助近心半径（km，可选）' }), periInp));
        }
      }

      const upBtn = el('button', {
        type: 'button',
        className: 'ol-btn-xs',
        text: '↑',
        title: '上移一步',
        'aria-label': `第 ${stepNum} 步上移`,
        disabled: idx === 0,
        onclick: () => {
          activeStep = idx - 1;
          [pendingPlan[idx - 1], pendingPlan[idx]] = [pendingPlan[idx], pendingPlan[idx - 1]];
          onCardMutated(true);
        },
      });
      const downBtn = el('button', {
        type: 'button',
        className: 'ol-btn-xs',
        text: '↓',
        title: '下移一步',
        'aria-label': `第 ${stepNum} 步下移`,
        disabled: idx === pendingPlan.length - 1,
        onclick: () => {
          activeStep = idx + 1;
          [pendingPlan[idx + 1], pendingPlan[idx]] = [pendingPlan[idx], pendingPlan[idx + 1]];
          onCardMutated(true);
        },
      });
      const dupBtn = el('button', {
        type: 'button',
        className: 'ol-btn-xs',
        text: '复制',
        title: '复制此步骤',
        onclick: () => {
          activeStep = idx + 1;
          pendingPlan.splice(idx + 1, 0, JSON.parse(json(cmd)));
          onCardMutated(true);
        },
      });
      const delBtn = el('button', {
        type: 'button',
        className: 'ol-btn-xs ol-btn-danger',
        text: '删除',
        title: '删除此步骤',
        onclick: () => {
          pendingPlan.splice(idx, 1);
          onCardMutated(true);
        },
      });

      const head = el(
        'div',
        { className: 'ol-step-head' },
        el(
          'div',
          { className: 'ol-step-title' },
          el('span', { className: 'ol-step-num', text: String(stepNum) }),
          opSel,
          summarySpan,
        ),
        el('div', { className: 'ol-step-tools' }, upBtn, downBtn, dupBtn, delBtn),
      );

      return el(
        'div',
        {
          className: 'ol-step-card active' + (cardErr ? ' is-error' : idx === 0 && q.level === 'L3' ? ' is-next' : ''),
        },
        head,
        body,
      );
    });

    wrap.replaceChildren(...nodes);
  }

  function updateActionControls() {
    if (!q || !state) return;
    const isL2 = q.level === 'L2';
    const hasPlan = pendingPlan.length > 0 && planErrors.length === 0;
    const canAct = !replay && !state.done;
    if (!duration()) updateTransport(0);

    $('primary-actions').classList.toggle('is-l2', isL2);
    text('step', isL2 ? '提交完整方案' : '执行一步');
    $('step').title = isL2 ? '一次性提交完整方案并结算' : '仅执行首条待执行指令，消耗与扰动不可撤销';
    $('branch').title = '点击历史节点可回看当时画面；分支练习会自动保留原历程存档。';
    $('guide-example').title = '载入教学基准方案（独立练习中将记为参考答案，不影响当次得分）';
    $('automatic').hidden = state.done;
    $('next').hidden = !state.done || index + 1 >= q.count;
    $('l3-extras').hidden = isL2 || replay || (!state.done && !hasPlan);
    $('primary-actions').hidden = state.done;
    $('example').hidden = !pendingPlan.length || history.length > 0;
    $('clear').hidden = !pendingPlan.length;
    $('audit-details').hidden = !history.length;
    $('delta').hidden = !lastExecDiff;
    if (lastExecDiff)
      $('delta').querySelector('summary').textContent =
        '第 ' +
        lastExecDiff.stepNum +
        ' 步实测' +
        (lastExecDiff.deltaDv
          ? ' · 点火偏差 ' + fmtCompact(norm3(lastExecDiff.deltaDv), 6) + ' m/s'
          : ' · 用时至 T+' + fmt(lastExecDiff.at) + ' s');
    $('preview').disabled = !canAct || !hasPlan;
    $('step').disabled = !canAct || !hasPlan;
    $('end').hidden = isL2;
    $('end').disabled = !canAct || isL2;

    $('next').disabled = !state.done || index + 1 >= q.count;
    $('batch').disabled = replay || isL2 || history.length > 0 || !hasPlan;
    $('example').disabled = replay || state.done || history.length > 0;
    $('clear').disabled = replay || state.done || pendingPlan.length === 0;

    // Only highlight primary CTA according to workflow stage: empty -> guide, edited -> preview, previewed -> submit/step
    $('preview').classList.toggle('go', canAct && hasPlan && previewState !== 'fresh');
    $('step').classList.toggle('go', canAct && hasPlan && previewState === 'fresh');

    const irrev = $('irrev-note');
    if (!replay && !isL2 && !state.done) {
      irrev.hidden = false;
      irrev.textContent = '只执行首步，消耗与扰动不可撤销。';
    } else irrev.hidden = true;
  }

  function renderTargetsPanel() {
    const panel = $('targets-panel');
    panel.replaceChildren();
    if (!q || !state) return;

    if (q.type === 'deploy') {
      // Show every target in the on-demand drawer.
      const releasedMap = new Map(state.craft.map((c) => [c.id, c]));
      q.targets.forEach((t, i) => {
        const c = releasedMap.get(i);
        panel.append(
          el(
            'div',
            { className: 'ol-target-row' + (c ? ' is-done' : '') },
            el('span', { text: `${t.name} · 倾角 ${fmt(t.inc, 1)}°` }),
            el('strong', { text: c ? `✓ 已释放（耗油 ${fmt(c.used, 1)} kg）` : '待释放' }),
          ),
        );
      });
    } else if (q.type === 'meet' || q.type === 'tour') {
      q.targets.forEach((t, i) => {
        const done = state.visited.includes(i);
        const changed = state.event?.index === i;
        panel.append(
          el(
            'div',
            { className: 'ol-target-row' + (done ? ' is-done' : changed ? ' is-changed' : '') },
            el('span', { text: `${t.name}（收益 ${t.value}${changed ? ' · 轨道已变' : ''}）` }),
            el('strong', {
              text: done
                ? '✓ 已访问'
                : `T+${fmt(t.time, 1)} ± ${fmt(t.window, 2)} s · ≤ ${fmt(t.distance, 4)} km` +
                  (t.mode === 'flyby' ? ' · 飞越' : ' · ≤ ' + fmt(t.speed * 1000, 4) + ' m/s'),
            }),
          ),
        );
      });
    }
  }

  function renderDisturbance() {
    const box = $('disturb');
    const chip = $('ol-mode-chip') || $('mode-chip');
    if (replay) {
      chip.textContent = '只读回放';
      chip.className = 'ol-chip';
      box.hidden = true;
      return;
    }
    if (state?.event) {
      const savedSec = Math.max(0, q.deadline - state.event.deadline);
      box.hidden = false;
      box.replaceChildren(
        el('strong', { text: `⚠ 突发任务条件变化 · T+${fmt(state.event.t, 1)} s` }),
        el('div', {
          text:
            `仿真已在该决策节点暂停：新截止时间 T+${fmt(state.event.deadline, 1)} s` +
            (savedSec > 0.1 ? `（提前 ${fmt(savedSec, 1)} s）` : '') +
            (state.event.index != null
              ? `；目标 ${q.targets[state.event.index]?.name ?? '#' + state.event.index} 轨道已更新（偏移 ${fmt(norm3(state.event.offset), 3)} km）。`
              : '。') +
            ' 请核对后续计划。',
        }),
      );
      chip.textContent = 'L3 · 已触发条件变化';
      chip.className = 'ol-chip is-warn';
    } else {
      box.hidden = true;
      chip.textContent =
        previewState === 'fresh'
          ? '已预演（名义模型）'
          : previewState === 'stale'
            ? '预演已过期'
            : q.level === 'L3'
              ? `L3 · 扰动场景 ${index + 1}/${q.count}`
              : 'L2 · 名义规划';
      chip.className = 'ol-chip' + (previewState === 'stale' ? ' is-warn' : '');
    }
  }

  function renderExecDiff() {
    const box = $('exec-diff');
    if (!lastExecDiff || replay) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    const { stepNum, cmd, at, stepUsed, totalUsed, remaining, timeLeft, actualDv, deltaDv, nextCmd } = lastExecDiff;
    box.hidden = false;
    const nodes = [
      el('div', {
        text: `第 ${stepNum} 步执行对照（${opLabel(opKeyOf(cmd))} · T+${fmt(at, 1)} s · 本步实耗 ${fmt(stepUsed, 2)} kg · 累计 ${fmt(totalUsed, 2)} kg）`,
      }),
    ];
    if (actualDv && cmd.dv) {
      const errMag = norm3(deltaDv);
      nodes.push(
        el(
          'div',
          { className: 'ol-diff-grid' },
          el(
            'div',
            { className: 'ol-diff-cell' },
            el('span', { text: '计划 Δv (m/s)' }),
            el('code', { text: vcompact(cmd.dv) }),
          ),
          el(
            'div',
            { className: 'ol-diff-cell' },
            el('span', { text: '实测 Δv (m/s)' }),
            el('code', { text: vcompact(actualDv) }),
          ),
          el(
            'div',
            { className: 'ol-diff-cell' },
            el('span', { text: `执行偏差 (|δ|=${fmt(errMag, 4)} m/s)` }),
            el('code', { text: vcompact(deltaDv) }),
          ),
        ),
      );
    }
    nodes.push(
      el('div', {
        className: 'ol-diff-next',
        text:
          `剩余燃料 ${fmt(remaining, 2)} kg · 剩余时间 ${fmt(timeLeft, 1)} s` +
          (nextCmd
            ? ` ｜ 下一条待执行：${opLabel(opKeyOf(nextCmd))}（${cmdSummary(nextCmd)}），建议重新预演。`
            : ' ｜ 待执行队列已空，可补充修正或结束结算。'),
      }),
    );
    box.replaceChildren(...nodes);
  }

  function notifyTrainFinish(gradeObj, singleResult) {
    if (replay || finishedNotified || !window.Train?.finish) return;
    finishedNotified = true;
    const isL2 = q.level === 'L2';
    const doneCount = results.filter(Boolean).length;
    const score = Number((gradeObj ? gradeObj.score : singleResult?.score || 0).toFixed(2));
    const passed = gradeObj ? !!gradeObj.passed : !!singleResult?.passed;
    const summary = isL2
      ? `${K.names[q.type]} L2 ${DIFF_LABELS[q.difficulty]} · ${passed ? '达标' : '未达标（' + (singleResult?.reason || '约束未满足') + '）'} · 综合 ${fmt(score)} 分`
      : `${K.names[q.type]} L3 ${DIFF_LABELS[q.difficulty]} · 完成 ${doneCount}/${q.count} 场景 · 综合 ${fmt(score)} 分`;
    window.Train.finish({ passed, summary, score });
    syncTrainUi();
  }

  // Settlement only reads the recorded trace. No solver, execution or scoring calls here.
  let finale = null;
  function finaleSummary(r) {
    const m = r.metric;
    const names = {
      orbit: ['已进入目标轨道', '轨道转移未达标'],
      capture: ['环月捕获成功', '环月捕获未达标'],
      return: ['自由返回成功', '自由返回未达标'],
      meet: ['交会任务完成', '交会任务未达标'],
      tour: ['天体巡访完成', '天体巡访未达标'],
      deploy: ['星座部署完成', '星座部署未达标'],
    };
    let detail;
    if (!r.passed) {
      const key = Object.keys(r.tests).find((k) => !r.tests[k]);
      const measured = m[key];
      const [label, unit = ''] = (key || r.reason || '任务条件').split(' ');
      detail =
        state.reason ||
        (key === '安全与预算'
          ? '超出任务时限'
          : key === '访问数'
            ? '已访问 ' + state.visited.length + ' 个，至少需要 ' + q.required + ' 个'
            : key === '已释放'
              ? '已释放 ' + state.craft.length + ' 颗，共需 ' + q.targets.length + ' 颗'
              : key === '近月高度 km' && !state.peri
                ? '未到达近月点'
                : key === '入界角 °' && state.entry == null
                  ? '未进入地球返回走廊'
                  : key === '近远地点偏差 km' && measured > 1e8
                    ? '末轨道没有远地点'
                    : label + '未达标' + (Number.isFinite(measured) ? ' · 实测 ' + fmt(measured, 4) + ' ' + unit : ''));
    } else if (q.type === 'orbit') {
      detail = '最大高度差 ' + fmt(m['近远地点偏差 km'], 3) + ' km · 倾角误差 ' + fmt(m['倾角误差 °'], 4) + '°';
    } else if (q.type === 'capture') {
      detail = '近月点 ' + fmt(m['近月点高度 km'], 1) + ' km · 远月点 ' + fmt(m['远月点高度 km'], 1) + ' km';
    } else if (q.type === 'return') {
      detail = '近月高度 ' + fmt(state.peri.alt, 1) + ' km · 入界角 ' + fmt(state.entry, 2) + '°';
    } else if (q.type === 'deploy') {
      detail = state.craft.length + ' 颗卫星 · 构型偏差 ' + fmt(m['构型偏差 km'], 3) + ' km';
    } else {
      detail = (q.type === 'meet' ? '交会 ' : '访问 ') + state.visited.length + ' 个目标 · 收益 ' + fmt(state.gain);
    }
    return { title: names[q.type][r.passed ? 0 : 1], detail };
  }

  function stopFinale() {
    if (!finale) return;
    cancelAnimationFrame(finale.frame);
    view = finale.view;
    pan.x = finale.x;
    pan.y = finale.y;
    $('slider').value = finale.slider;
    finale = null;
    $('finale').hidden = true;
    root.removeAttribute('data-finale');
  }
  function finishFinale() {
    stopFinale();
    draw();
  }
  function startFinale(r, manual = false) {
    if (!r || !state.done || !root.open) return;
    if (!manual && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    stopPlayback();
    const end = state.t;
    const summary = finaleSummary(r);
    const visited = log.filter((e) => e.cmd.op === 'visit' && state.visited.includes(e.cmd.id));
    const lastVisit = visited.at(-1);
    const releases = log.filter((e) => e.cmd.op === 'release' && state.craft.some((c) => c.id === e.cmd.id));
    // Keep the approach, the last meaningful event and the final state in chronological order.
    const anchor =
      q.type === 'return' && state.peri ? state.peri.t : q.type === 'deploy' ? releases.at(-1)?.at : lastVisit?.at;
    const mid = anchor > 0 && anchor < end * 0.97 ? anchor : end * 0.72;
    const film = (finale = {
      view: view.slice(),
      x: pan.x,
      y: pan.y,
      slider: val('slider'),
      frame: 0,
      progress: 0,
      now: 0,
      visited,
      releases,
      passed: r.passed,
    });
    pan.reset();
    root.dataset.finale = 'true';
    const hud = $('finale');
    hud.hidden = false;
    hud.dataset.tone = r.passed ? 'success' : 'failure';
    text('finale-title', summary.title);
    text('finale-detail', summary.detail);
    const started = performance.now();
    const length = end > 0 ? 7400 : 3400;
    const ease = (x) => x * x * (3 - 2 * x);
    function animate(ts) {
      if (film !== finale) return;
      if (!root.open) {
        stopFinale();
        return;
      }
      const t = (film.progress = Math.max(0, Math.min(1, (ts - started) / length)));
      const u = Math.min(1, t / 0.74);
      film.now = u === 1 ? end : u < 0.55 ? mid * ease(u / 0.55) : mid + (end - mid) * ease((u - 0.55) / 0.45);
      $('slider').value = end ? (1000 * film.now) / end : 1000;
      hud.style.setProperty('--progress', t);
      hud.dataset.result = String(!end || u === 1);
      draw();
      if (t < 1) film.frame = requestAnimationFrame(animate);
      else finishFinale();
    }
    animate(started);
  }
  on('skip', finishFinale);
  // Taking control of a camera or the timeline ends the cut without changing the flight.
  root.addEventListener(
    'pointerdown',
    (e) => {
      if (finale && !e.target.closest('#ol-skip')) finishFinale();
    },
    true,
  );
  root.addEventListener(
    'wheel',
    () => {
      if (finale) finishFinale();
    },
    { passive: true, capture: true },
  );
  root.addEventListener(
    'keydown',
    (e) => {
      if (!finale) return;
      finishFinale();
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  function finaleCamera(point, reach, targets) {
    const { progress: t, now, visited, releases } = finale;
    const u = Math.min(1, t / 0.74);
    const v = u * u * (3 - 2 * u);
    let focus = -1,
      center = [0, 0, 0],
      zoom = 1,
      caption;
    if (q.type === 'orbit') {
      caption = '轨道转移 · ' + actual.filter((p) => p.burn && p.t <= now).length + ' 次点火';
      zoom = 1 + 0.34 * v;
      center = point.r.map((x) => x * 0.28 * v);
    } else if (q.type === 'capture' || q.type === 'return') {
      const moon = K.moon(q, now).r;
      const range = norm3(moon.map((x, i) => x - point.r[i]));
      const lunar = range < 150000;
      const body = lunar ? moon : [0, 0, 0];
      const distance = lunar ? range : norm3(point.r);
      const close = Math.min(1, Math.max(0, (150000 - distance) / 125000));
      center = body.map((x) => x * close);
      zoom = 1 + close * (Math.min(110, reach / Math.max(lunar ? 3500 : 10000, distance * 1.5)) - 1);
      caption = lunar
        ? '距月心 ' + fmt(range, 0) + ' km'
        : (state.peri && now > state.peri.t ? '返回地球' : '地月转移') + ' · 距地心 ' + fmt(norm3(point.r), 0) + ' km';
    } else if (q.type === 'deploy') {
      const released = releases.filter((e) => e.at <= now + 0.005);
      focus = released.at(-1)?.cmd.id ?? -1;
      caption = '已释放 ' + (point.craft?.length || 0) + ' / ' + q.targets.length + ' 颗卫星';
    } else {
      const done = visited.filter((e) => e.at <= now + 0.005);
      const event = visited[done.length] || done.at(-1);
      focus = event?.cmd.id ?? -1;
      const name = q.targets[focus]?.name;
      caption = (q.type === 'meet' ? '交会 ' : '巡访 ') + done.length + ' / ' + q.required + (name ? ' · ' + name : '');
      if (targets[focus]) {
        const d = norm3(point.r.map((x, i) => x - targets[focus][i]));
        const close = Math.max(0, 1 - (d / reach) * 3);
        center = point.r.map((x) => x * close);
        zoom = 1 + close * close * 3;
      }
    }
    if (!state.t) caption = '初始状态';
    text('finale-phase', caption + ' · T+' + timeLabel(now));
    view = [-0.45 + 1.25 * t, 0.43 + 0.49 * v, zoom];
    return { center, focus };
  }

  function renderDebrief(r) {
    const host = $('report');
    host.replaceChildren();
    if (!state.done && !replay) return;

    if (state.done && !replay) results[index] = r;
    const doneCount = results.filter(Boolean).length;
    const allDone = doneCount === q.count;
    const g = K.grade(q, results);
    const isL2 = q.level === 'L2';

    const failedKeys = Object.entries(r.tests || {})
      .filter(([, ok]) => !ok)
      .map(([k]) => k);
    const firstCause = state.reason || failedKeys[0] || r.reason || '';

    const card = el('div', { className: 'ol-debrief' });

    if (replay && replayMeta) {
      card.append(
        el('div', {
          className: 'ol-scope-note',
          text: `只读回放对比 · 原始内核 ${replayMeta.kernelVersion}：${fmt(replayMeta.score)} 分 ｜ 当前内核 ${K.version} 重算：${fmt(r.score)} 分`,
        }),
      );
    }

    const head = el(
      'div',
      { className: 'ol-debrief-head' },
      el('span', {
        className: r.passed ? 'ol-badge-pass' : 'ol-badge-fail',
        text: r.passed ? '✓ 硬约束全部通过' : '✕ 未达标 · 首要原因：' + (firstCause || '未满足条件'),
      }),
      el('small', {
        text:
          `${q.level} · ${K.names[q.type]} · ${DIFF_LABELS[q.difficulty]}` + (isL2 ? '' : ` · 场景 ${index + 1}/${q.count}`),
      }),
    );
    if (state.done)
      head.append(
        el('button', { type: 'button', id: 'ol-replay-finale', text: '重播结算动画', onclick: () => startFinale(r, true) }),
      );
    card.append(head);

    const impText = !r.passed
      ? '未达标不计优化分'
      : Math.abs(r.improvement || 0) < 0.01
        ? '与基准持平（优化分 100，优于基准可超 100）'
        : r.improvement > 0
          ? `优于基准 +${fmt(r.improvement, 2)}%（可超过 100）`
          : `低于基准 ${fmt(Math.abs(r.improvement), 2)}%`;

    const scoreStrip = el(
      'div',
      { className: 'ol-score-strip' },
      el('span', null, '优化分 ', el('strong', { text: String(fmt(r.score)) })),
      el('span', { text: impText }),
    );
    if (allDone) {
      scoreStrip.append(el('span', null, '综合分 ', el('strong', { text: String(fmt(g.score)) })));
      if (!isL2) scoreStrip.append(el('span', null, '鲁棒性 ', el('strong', { text: String(fmt(g.robust)) })));
    }
    card.append(scoreStrip);

    // Constraint checkmarks
    const checks = el('div', { className: 'ol-checks' });
    Object.entries(r.metric || {}).forEach(([k, v]) => {
      const ok = r.tests?.[k] !== false;
      checks.append(
        el(
          'div',
          { className: 'ol-check-item ' + (ok ? 'is-pass' : 'is-fail') },
          el('span', { text: (ok ? '✓ ' : '✕ ') + k }),
          el('strong', { text: typeof v === 'number' ? String(fmt(v, 3)) : String(v ?? '—') }),
        ),
      );
    });
    card.append(checks);

    // L3 scenario chips
    if (!isL2 && doneCount > 0) {
      const scRow = el('div', { className: 'ol-scenarios-row' });
      for (let i = 0; i < q.count; i++) {
        const res = results[i];
        scRow.append(
          el('span', {
            className: 'ol-sc-chip' + (res ? (res.passed ? ' is-pass' : ' is-fail') : ''),
            text: res ? `场景 ${i + 1} · ${res.passed ? fmt(res.score) + '分' : '未达标'}` : `场景 ${i + 1} · 待挑战`,
          }),
        );
      }
      card.append(scRow);
    }

    // Score explanation breakdown (L2 omits robustness!)
    const eff = 100;
    const effPart = (eff * 0.05 * g.completion) / 100;
    const rows = isL2
      ? [
          ['任务完成率 (40%)', `${fmt(g.completion)}% → +${fmt(0.4 * g.completion)}`],
          ['方案优化水平 (40%)', `${fmt(g.quality)} → +${fmt(0.4 * g.quality)}`],
          ['资源与时间余量 (15%)', `${fmt(g.margin)} → +${fmt(0.15 * g.margin)}`],
          ['计算效率 (5%)', `${eff} → +${fmt(effPart)}`],
        ]
      : [
          ['任务完成率 (35%)', `${fmt(g.completion)}% → +${fmt(0.35 * g.completion)}`],
          ['方案优化水平 (25%)', `${fmt(g.quality)} → +${fmt(0.25 * g.quality)}`],
          ['鲁棒性 (25% · 最差20%场景均值)', `${fmt(g.robust)} → +${fmt(0.25 * g.robust)}`],
          ['资源与时间余量 (10%)', `${fmt(g.margin)} → +${fmt(0.1 * g.margin)}`],
          ['计算效率 (5%)', `${eff} → +${fmt(effPart)}`],
        ];
    const bd = el(
      'details',
      null,
      el('summary', { text: '综合分构成与说明（为何达标不等于综合 100？）' }),
      el(
        'div',
        { className: 'ol-breakdown' },
        ...rows.map(([k, v]) =>
          el('div', { className: 'ol-breakdown-row' }, el('span', { text: k }), el('strong', { text: v })),
        ),
        el('div', {
          className: 'ol-breakdown-note',
          text: isL2
            ? '说明：L2 不计鲁棒性。即使优化分达到 100（与基准持平），余量分（15%）按剩余燃料比例与剩余时间比例各占一半计算，因此消耗资源越多综合分越低于 100；若方案优于基准，优化分可超过 100。本页为自由实训成绩，不计入正式智能体排行榜。'
            : '说明：L3 综合分额外计入鲁棒性（25%，取最差 20% 场景的均值，至少 1 组），单场景失败会明显拉低综合分。本页为自由实训成绩，不计入正式评测排名。',
        }),
      ),
    );
    card.append(bd);

    // Debrief action buttons
    if (!replay) {
      const actions = el('div', { className: 'ol-row' });
      if (isL2) {
        actions.append(
          el('button', {
            type: 'button',
            className: 'go',
            text: '返回调整方案',
            onclick: guard(() => {
              const prevPlan = history.slice();
              enter(item, index, [], prevPlan.map((c) => json(c)).join('\n'), results.slice(0, index));
              setFeedback('info', '已保留刚才的方案并回到初始状态，可针对未通过项调整后重新预演提交。');
              save();
              touchTrain();
              showPanel('plan');
            }),
          }),
        );
      } else {
        if (index + 1 < q.count) {
          actions.append(
            el('button', {
              type: 'button',
              className: 'go',
              text: `进入下一扰动场景（${index + 2}/${q.count}）`,
              onclick: () => $('next').click(),
            }),
          );
          if (!finishedNotified) {
            actions.append(
              el('button', {
                type: 'button',
                text: '按已完成场景结束并存档',
                onclick: () => {
                  const partial = K.grade({ ...q, count: doneCount }, results.slice(0, doneCount));
                  notifyTrainFinish(partial, r);
                  setFeedback('ok', `已按当前完成的 ${doneCount} 组场景记入训练档案（综合 ${fmt(partial.score)} 分）。`);
                },
              }),
            );
          }
        }
        actions.append(
          el('button', {
            type: 'button',
            text: '从历史节点另开分支',
            onclick: () => {
              if (selection < 0 || selection >= history.length) selection = Math.max(0, history.length - 1);
              $('branch').click();
            },
          }),
        );
      }
      actions.append(
        el('button', {
          type: 'button',
          id: 'ol-report-ref',
          text: '叠加基准对比',
          onclick: () => $('ref').click(),
        }),
        el('button', {
          type: 'button',
          text: '同题重来',
          onclick: () => $('reset').click(),
        }),
      );
      card.append(actions);
    }

    host.append(card);
  }

  function renderHistory() {
    const box = $('history-box');
    const isL3 = q.level === 'L3';
    box.hidden = !history.length;
    text('history-count', String(history.length));
    text('history-lock', replay ? '只读记录' : isL3 ? '已执行 · 不可撤销' : '已提交方案');
    $('branchbar').hidden = replay || !history.length || !isL3;
    $('branch').disabled = selection < 0 || selection >= history.length;

    $('log').replaceChildren(
      ...history.map((c, i) => {
        const entry = log[i];
        const hasEv = !!entry?.event;
        const btn = el(
          'button',
          {
            type: 'button',
            className: 'done' + (hasEv ? ' has-event' : '') + (i === selection ? ' selected' : ''),
            onclick: () => {
              selection = i;
              if (entry) {
                stopPlayback();
                $('slider').value = String((1000 * Number(entry.at)) / Math.max(duration(), 0.00001));
                draw();
              }
              renderHistory();
            },
          },
          el('span', { text: `✓ #${i + 1} T+${entry ? entry.at : '0'} s · ${opLabel(opKeyOf(c))}` }),
          el('small', { text: (hasEv ? '⚠ 条件变化 · ' : '') + cmdSummary(c) }),
        );
        return btn;
      }),
    );
  }

  function render() {
    if (!q || !state) return;
    const a = K.snapshot(q, state);
    mission();
    $('state-grid').replaceChildren(
      ...[
        ['剩余时间', fmt(a.timeLeft) + ' s'],
        ['已点火次数', a.shots + ' 次'],
        ['累计耗油', fmt(a.used, 2) + ' kg'],
        [
          q.objective === 'gain' ? '当前收益' : '剩余推进剂',
          q.objective === 'gain' ? String(a.gain) : fmt(a.remaining, 2) + ' kg',
        ],
      ].map(([k, v]) => el('div', { className: 'ol-stat-cell' }, el('span', { text: k }), el('strong', { text: v }))),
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
      log.length
        ? log
            .map((x, idx) => {
              const delta = x.actual && x.cmd.dv ? x.actual.map((v, i) => v - x.cmd.dv[i]) : null;
              return (
                `#${idx + 1} T+${x.at} s　${opLabel(opKeyOf(x.cmd))} · 累计耗油 ${fmt(x.used, 3)} kg` +
                (delta ? `\n  计划 ${vstr(x.cmd.dv, 4)}\n  实际 ${vstr(x.actual, 4)}\n  偏差 ${vstr(delta, 4)} m/s` : '') +
                (x.event ? '\n  突发事件 ' + json(x.event) : '')
              );
            })
            .join('\n')
        : '尚无已执行记录。',
    );

    renderTargetsPanel();
    renderDisturbance();
    renderExecDiff();
    renderHistory();
    renderCards();
    updateActionControls();

    const r = K.evaluate(q, state, item.refs[index]);
    renderDebrief(r);
    slots();
    draw();
  }

  function enter(a, i = 0, plan = [], future = '', totals = [], opts = {}) {
    K.check(a.q.version === K.version || replay, '该训练存档需要对应版本内核');
    stopPlayback();
    closeConfirm();
    item = a;
    q = a.q;
    index = i;
    history = plan.slice();
    results = totals.slice();
    selection = -1;
    previewState = 'none';
    lastExecDiff = null;
    $('level').value = q.level;
    $('type').value = q.type;
    $('diff').value = q.difficulty;
    $('seed').value = a.generatorSeed ?? '';
    $('real').checked = !!q.real;

    const result = trace(item, index, history);
    state = result.s;
    if (q.level === 'L2' && history.length) state.done = true;
    actual = result.path;
    log = result.details;
    pred = [];
    extra = [];
    baselineVisible = false;
    toolPlan = [];

    const alreadySettled = state.done && (q.level === 'L2' || results.filter(Boolean).length >= q.count);
    finishedNotified = !!opts.suppressFinish || alreadySettled;

    text('head-title', K.names[q.type]);
    text('head-badge', `${q.level} · ${DIFF_LABELS[q.difficulty]}`);
    $('drawer').hidden = true;
    $('auto').disabled = replay || q.previewLimit != null || item.previewLimit != null;
    $('auto').checked = !$('auto').disabled && !q.extreme;
    activeStep = 0;
    globalView = false;
    text('global', '全局');
    $('global').setAttribute('aria-pressed', 'false');
    setupTransport();
    clearTimeout(timer);
    text(
      'spec',
      json(q, (k, v) => (typeof v === 'number' ? fmt(v, 9) : v), 2),
    );

    populateOpSelectors();

    const parsed = parsePlanText(future || '');
    pendingPlan = parsed.cmds;
    pendingPlan.forEach((cmd, i) => {
      const f = opts.burnFrames?.[i];
      if (
        cmd?.op === 'burn' &&
        Array.isArray(f?.axes) &&
        f.axes.length === 3 &&
        f.axes.every((axis) => Array.isArray(axis) && axis.length === 3 && axis.every(Number.isFinite))
      )
        bases.set(cmd, f);
    });
    planErrors = parsed.errors;

    $('edit').hidden = replay || state.done;
    $('buttons').hidden = replay;

    $('train-save').disabled = replay;
    for (const id of ['new', 'reset', 'load', 'save', 'export', 'import', 'compare', 'type', 'diff', 'level']) {
      $(id).disabled = replay;
    }

    $('slider').value = '1000';

    if (replay) {
      setFeedback('info', '当前为只读回放模式，仅可拖动视角、回放时间轴与核对执行明细。');
    } else if (state.done) {
      const r = K.evaluate(q, state, item.refs[index]);
      setFeedback(
        r.passed ? 'ok' : 'err',
        r.passed ? `已完成 · 任务达标，优化分 ${fmt(r.score)}。` : `已结束 · 未达标（${r.reason}）。`,
      );
    } else if (state.event) {
      setFeedback('warn', `已恢复至条件变化节点（T+${fmt(state.event.t, 1)} s），请核对新截止时间并重新预演。`);
    } else if (history.length) {
      setFeedback(
        'info',
        `已执行 ${history.length} 步（T+${fmt(state.t, 1)} s，累计耗油 ${fmt(state.used, 2)} kg）。修改后续计划不会改写已执行结果。`,
      );
    } else {
      setFeedback('info', '');
    }

    renderPlanError();
    render();
    syncTrainUi();
  }

  function hasProgress() {
    return !replay && (history.length > 0 || pendingPlan.length > 0);
  }

  function generate() {
    const spec = {
      type: val('type'),
      level: val('level'),
      difficulty: val('diff'),
      real: val('type') === 'tour' && $('real').checked,
      seed: num('seed') || 1,
      size: num('size') || undefined,
      scenarios: val('level') === 'L3' ? num('count') || undefined : undefined,
      timeScale: num('time') || 1,
      fuelScale: num('fuel') || 1,
    };
    const a = K.generate(spec);
    enter(a);
    window.Train?.begin?.(TYPE_TO_SUBJECT[q.type], q.level, q.difficulty);
    save();
    touchTrain();
  }

  on('new', async () => {
    const nextType = val('type'),
      nextLevel = val('level');
    const nextSubj = TYPE_TO_SUBJECT[nextType];
    if (window.Train) {
      if (!window.Train.allowReplace(nextSubj, nextLevel)) return;
    } else if (hasProgress()) {
      openConfirm({
        title: '生成新任务并覆盖当前进度？',
        body: '当前任务已有已编排指令或执行历程，生成新题会替换自动草稿。',
        extraText: '如需保留当前方案，可先点击顶部“保存”。',
        actions: [
          { label: '取消', defaultFocus: true },
          {
            label: '确认生成新题',
            danger: true,
            onClick: guard(async () => {
              setFeedback('info', '正在验证基准轨迹和扰动场景…');
              await new Promise((r) => setTimeout(r, 25));
              generate();
            }),
          },
        ],
      });
      return;
    }
    setFeedback('info', '正在验证基准轨迹和扰动场景…');
    await new Promise((r) => setTimeout(r, 25));
    generate();
  });

  on('reset', () => {
    const doReset = () => {
      enter(item, index, [], '', results.slice(0, index));
      setFeedback('info', '已重置当前场景至初始状态，题目条件保持不变。');
      save();
      touchTrain();
    };
    if (!hasProgress()) return doReset();
    openConfirm({
      title: '同题重新开始？',
      body: '将保留当前题目条件，但清空本场景已编排的指令和已执行历程。',
      extraText: history.length ? '提示：已执行的历程可先保存副本或使用分支练习保留。' : '',
      actions: [
        { label: '取消', defaultFocus: true },
        {
          label: '先存副本再重来',
          onClick: () => {
            save('重来前备份 ' + date());
            doReset();
          },
        },
        { label: '确认重来', danger: true, onClick: doReset },
      ],
    });
  });

  on('batch', () => {
    K.check(q.level === 'L3' && !replay, '批量试飞仅用于 L3');
    const plan = arr();
    K.check(plan.length && history.length === 0, '请在初始状态编排完整计划后再批量试飞');
    const outcomes = [];
    for (let i = 0; i < q.count; i++) {
      try {
        let s = K.start(q);
        for (const c of plan) {
          if (s.done) break;
          s = K.run(q, s, c, item.key, i);
        }
        outcomes.push(s.done ? K.evaluate(q, s, item.refs[i]) : { passed: false, reason: '方案尚未结束', score: 0 });
      } catch (err) {
        outcomes.push({ passed: false, reason: err.message, score: 0 });
      }
    }
    const g = K.grade(q, outcomes);
    setFeedback(
      g.passed ? 'ok' : 'warn',
      `固定计划批量试飞（不消耗正式历程）· 完成率 ${fmt(g.completion)}% · 鲁棒 ${fmt(g.robust)} · 综合 ${fmt(g.score)}`,
    );
    const box = $('report');
    box.replaceChildren(
      el(
        'div',
        { className: 'ol-debrief' },
        el('div', { className: 'ol-task-title', text: '批量试飞结果（固定开环计划，不替代逐场景反馈决策）' }),
        el(
          'div',
          { className: 'ol-scenarios-row' },
          ...outcomes.map((o, i) =>
            el('span', {
              className: 'ol-sc-chip ' + (o.passed ? 'is-pass' : 'is-fail'),
              text: `场景 ${i + 1} · ${o.passed ? fmt(o.score) + '分' : o.reason}`,
            }),
          ),
        ),
      ),
    );
    showPanel('report');
  });

  on('next', () => {
    K.check(state.done && index + 1 < q.count, '没有下一组扰动场景');
    enter(item, index + 1, [], '', results);
    setFeedback('info', `已进入第 ${index + 1} / ${q.count} 组独立扰动场景，请重新编排或载入计划。`);
    save();
    touchTrain();
    showPanel('plan');
  });

  on('save', () => {
    save(val('name').trim() || date());
    syncTrainUi();
  });

  on('train-save', async () => {
    if (replay || !item) return;
    const defName = `${K.names[q.type]} ${q.level} ${date()}`;
    const name = window.prompt('请输入训练存档名称', defName);
    if (name == null) return;
    const clean = name.trim() || defName;
    save(clean);
    if (window.Train?.saveAs) {
      await window.Train.saveAs(clean);
      syncTrainUi();
      setFeedback('ok', window.Train.message?.() || `已保存存档「${clean}」。`);
    } else {
      setFeedback('ok', `已保存到本机方案库「${clean}」。`);
    }
  });

  on('home', () => {
    if (window.Train?.home) {
      window.Train.home();
    } else {
      leavingToHome = true;
      root.close();
    }
  });

  const load = () => JSON.parse(localStorage.getItem(val('slots')));

  function restore(p, opts = {}) {
    K.check(p?.item?.q && Array.isArray(p.history) && p.history.length <= 1024, '存档格式不正确');
    enter(p.item, p.index ?? 0, p.history ?? [], p.plan ?? '', p.results ?? [], { ...opts, burnFrames: p.burnFrames });
  }

  on('load', () => {
    const p = load();
    K.check(p?.item?.q, '请选择有效存档');
    const subj = TYPE_TO_SUBJECT[p.item.q.type];
    if (window.Train && !window.Train.allowReplace(subj, p.item.q.level)) return;
    restore(p, { suppressFinish: true });
    window.Train?.begin?.(subj, p.item.q.level, p.item.q.difficulty);
    save();
    touchTrain();
  });

  on('compare', () => {
    const p = load();
    K.check(p?.item?.q && json(q) === json(p.item.q), '请选择同一道题的存档进行对比');
    baselineVisible = false;
    extra = trace(p.item, p.index, p.history).path;
    text('overlay', '━ ' + val('slots').slice(storage.length));
    draw();
  });

  on('export', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json(pack())], { type: 'application/json' }));
    a.download = 'perigee-' + q.type + '-' + q.level + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  on('import', () => $('file').click());
  $('file').onchange = guard(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const p = JSON.parse(await file.text());
    K.check(p?.item?.q, '导入文件不是有效的规划存档');
    const subj = TYPE_TO_SUBJECT[p.item.q.type];
    if (window.Train && !window.Train.allowReplace(subj, p.item.q.level)) {
      e.target.value = '';
      return;
    }
    restore(p, { suppressFinish: true });
    window.Train?.begin?.(subj, p.item.q.level, p.item.q.difficulty);
    save();
    touchTrain();
    e.target.value = '';
  });

  on('branch', () => {
    K.check(selection >= 0 && selection < history.length, '请先在“已执行历程”中点击一个历史节点');
    const backupName = '原历程 ' + date();
    save(backupName);
    const keepHist = history.slice(0, selection);
    const movedPending = history
      .slice(selection)
      .map((c) => json(c))
      .join('\n');
    enter(item, index, keepHist, movedPending, results.slice(0, index));
    setFeedback(
      'ok',
      `已从第 ${selection + 1} 步前另开分支练习（原历程已保存至「${backupName}」），请调整待执行指令并重新预演。`,
    );
    save();
    touchTrain();
    showPanel('plan');
  });

  on('delete', () => {
    K.check(selection >= history.length, '请在待执行指令卡中删除指令');
    pendingPlan.splice(selection - history.length, 1);
    selection = -1;
    onCardMutated(true);
  });

  on('clear', () => {
    if (!pendingPlan.length) return;
    put([]);
    setFeedback('info', '已清空待执行计划。');
    save();
    touchTrain();
  });

  let stepTimes = [];
  function duration() {
    return Math.max(state.t, pred.at(-1)?.t || 0);
  }
  function preview() {
    stopPlayback();
    clearTimeout(timer);
    stepTimes = [];
    const plan = arr();
    K.check(plan.length && !state.done, '请先添加至少一条待执行指令');
    const path = [];
    const tick = record(path);
    tick(state.t, state);
    let s = state;
    for (const [i, c] of plan.entries()) {
      if (s.done) break;
      if (c.op === 'burn' && !bases.has(pendingPlan[i])) {
        const f = frame(s, c);
        if (f) bases.set(pendingPlan[i], f);
      }
      s = K.play(q, [c], 0, index, s, tick);
      if (c.op === 'burn') path.at(-1).burn = s.craft.find((x) => x.id === c.id)?.r || s.r;
      stepTimes.push(s.t);
    }
    predictedState = s;
    pred = path;
    previewState = 'fresh';
    mission();
    const r = K.evaluate(q, s, item.refs[index]);
    const totalFuel = q.type === 'deploy' ? q.fuel * q.targets.length : q.fuel;
    const rem = totalFuel - s.used;
    const firstFail = Object.entries(r.tests || {}).find(([, ok]) => !ok)?.[0] || r.reason;
    setFeedback(
      r.passed ? 'ok' : 'warn',
      `预演结果（名义模型 · 未消耗实际燃料）：${r.passed ? '预计硬约束全部通过' : '预计未达标 · 首要原因：' + firstFail}` +
        ` ｜ 预计耗油 ${fmt(s.used, 2)} kg（剩余 ${fmt(rem, 2)} kg）· 结束时刻 T+${fmt(s.t, 1)} s`,
    );
    renderDisturbance();
    updateActionControls();
    draw();
    save();
  }
  on('preview', preview);

  function loadExample(autoPreview) {
    K.check(!history.length, '请先点击“重来”回到初始状态再载入示例');
    activeStep = 0;
    put(item.refs[index].plan);
    previewState = 'none';
    if (!replay) window.Train?.help?.('answer');
    save();
    touchTrain();
    if (!$('auto').disabled && (autoPreview || $('auto').checked)) {
      preview();
      setFeedback(
        'info',
        '已载入教学基准示例并完成名义预演（本次记为参考答案）。' +
          (q.level === 'L3' ? '点击“执行一步”将观测真实扰动。' : '可直接微调指令卡或提交完整方案。'),
      );
    } else {
      setFeedback('info', '教学基准示例已载入（已标记参考答案）。预演使用名义模型，正式执行时才会触发 L3 扰动。');
    }
  }
  on('example', () => loadExample(false));
  on('guide-example', () => loadExample(true));

  on('guide-add', () => {
    const firstOp = q.type === 'deploy' ? 'release' : 'burn';
    pendingPlan.push(defaultCmdForOp(firstOp));
    onCardMutated(true);
    const firstInput = $('cards').querySelector('input, select');
    firstInput?.focus();
  });

  on('ref', () => {
    if (baselineVisible) {
      extra = [];
      baselineVisible = false;
    } else {
      extra = trace(item, index, item.refs[index].plan).path;
      baselineVisible = true;
      text('overlay', '━ 基准方案');
      if (!replay) window.Train?.help?.('hint');
    }
    draw();
  });

  function execute(end = false) {
    stopPlayback();
    clearTimeout(timer);
    activeStep = 0;
    const a = end ? [{ op: 'finish' }] : arr();
    K.check(a.length && !state.done, '请先添加待执行指令');
    const oldEvent = state.event;
    const beforeUsed = state.used;

    if (q.level === 'L2') {
      const next = trace(item, index, a);
      history = a;
      actual = next.path;
      log = next.details;
      state = next.s;
      state.done = true;
      pendingPlan = [];

      lastExecDiff = null;
      previewState = 'none';
      pred = [];
      $('edit').hidden = true;
      const r = K.evaluate(q, state, item.refs[index]);
      results[index] = r;
      const g = K.grade(q, results);
      setFeedback(
        r.passed ? 'ok' : 'err',
        (r.passed ? '✓ 完整方案提交达标' : '✕ 完整方案未达标 · 首要原因：' + r.reason) +
          ` ｜ 优化分 ${fmt(r.score)} · 综合分 ${fmt(g.score)} · 实耗 ${fmt(state.used, 2)} kg`,
      );
      $('slider').value = '1000';
      render();
      save();
      save('成绩 ' + fmt(r.score) + ' · ' + date());
      notifyTrainFinish(g, r);
      touchTrain();
      showPanel('report');
      startFinale(r);
      return;
    }

    // L3 formal step execution
    const cmd = a[0];
    const tick = record(actual);
    state = K.run(q, state, cmd, item.key, index, tick);
    tick(state.t, state);
    if (cmd.op === 'burn') actual.at(-1).burn = state.craft.find((x) => x.id === cmd.id)?.r || state.r;
    const stepUsed = state.used - beforeUsed;
    const newEv = !oldEvent && state.event ? state.event : null;
    history.push(cmd);
    log.push({
      at: fmt(state.t),
      cmd,
      gain: state.gain,
      used: state.used,
      stepUsed,
      actual: cmd.op === 'burn' ? state.lastDv : undefined,
      event: newEv,
    });
    if (!end) {
      pendingPlan.shift();
    }
    pred = [];
    previewState = 'none';
    const snap = K.snapshot(q, state);

    if (state.done) {
      lastExecDiff = null;
      $('edit').hidden = true;
      const r = K.evaluate(q, state, item.refs[index]);
      results[index] = r;
      const allDone = results.filter(Boolean).length === q.count;
      const g = K.grade(q, results);
      setFeedback(
        r.passed ? 'ok' : 'err',
        (r.passed ? `✓ 场景 ${index + 1}/${q.count} 达标` : `✕ 场景 ${index + 1}/${q.count} 未达标 · ${r.reason}`) +
          ` ｜ 优化分 ${fmt(r.score)}` +
          (allDone ? ` · 综合 ${fmt(g.score)} · 鲁棒 ${fmt(g.robust)}` : '') +
          (state.reason ? ' · ' + state.reason : ''),
      );
      $('slider').value = '1000';
      render();
      save();
      save('成绩 ' + fmt(r.score) + ' · ' + date());
      if (allDone) notifyTrainFinish(g, r);
      touchTrain();
      showPanel('report');
      startFinale(r);
      return;
    }

    const deltaDv = cmd.op === 'burn' && state.lastDv && cmd.dv ? state.lastDv.map((v, i) => v - cmd.dv[i]) : null;
    lastExecDiff = {
      stepNum: history.length,
      cmd,
      at: state.t,
      stepUsed,
      totalUsed: state.used,
      remaining: snap.remaining,
      timeLeft: snap.timeLeft,
      actualDv: cmd.op === 'burn' ? state.lastDv : null,
      deltaDv,
      nextCmd: pendingPlan[0] || null,
    };

    if (newEv) {
      setFeedback(
        'warn',
        `已正式执行第 ${history.length} 步（${opLabel(opKeyOf(cmd))}），在 T+${fmt(state.t, 1)} s 触发突发任务条件变化！请查看上方警示并重算后续计划。`,
      );
    } else {
      setFeedback(
        'ok',
        `已正式执行第 ${history.length} 步 · ${opLabel(opKeyOf(cmd))}（T+${fmt(state.t, 1)} s），本步实耗 ${fmt(stepUsed, 2)} kg，剩余推进剂 ${fmt(snap.remaining, 2)} kg。`,
      );
    }

    $('slider').value = '1000';
    right.scrollTop = 0;
    validatePending();
    render();
    schedulePreview();
    save();
    touchTrain();
  }

  on('step', () => execute(false));

  on('end', () => {
    K.check(!state.done && q.level === 'L3', '当前不在可结算的 L3 状态');
    const currentEval = K.evaluate(q, state, item.refs[index]);
    const hasPending = pendingPlan.length > 0;
    if (!hasPending && currentEval.passed) {
      execute(true);
      return;
    }
    const reasons = [];
    if (hasPending) reasons.push(`• 仍有 ${pendingPlan.length} 条待执行指令尚未执行`);
    if (!currentEval.passed) reasons.push(`• 当前尚未达标（未满足：${currentEval.reason}）`);
    openConfirm({
      title: '确认提前结束并结算当前场景？',
      body: '结束并结算将立刻冻结本扰动场景成绩，且操作不可撤销。若只是想暂停查看或稍后继续，可选择“继续训练”或点击顶部“首页”自动保存进度。',
      extraText: reasons.join('\n'),
      actions: [
        { label: '继续训练', primary: true, defaultFocus: true },
        {
          label: '确认提前结算',
          danger: true,
          onClick: guard(() => execute(true)),
        },
      ],
    });
  });

  $('op').onchange = updateComposerFields;

  on('add', () => {
    const op = val('op');
    const id = !$('target-select').hidden ? Number($('target-select').value) : num('id');
    const c = defaultCmdForOp(op);
    if (!$('target-select').hidden) c.id = id;
    activeStep = pendingPlan.length;
    pendingPlan.push(c);
    onCardMutated(true);
    selectStep(activeStep);
    updateComposerFields();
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
    const a = val('args').split(',').map(Number),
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
      const impulse = (v, n) => ({ op: 'burn', dv: v.map((k) => (k * n) / Math.hypot(...v)) });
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
        const dt = a[1] + j * a[2],
          target = K.targetAt(q, a[0], u.t + dt, u);
        const command = delta(K.lambert(u.r, target.r, dt, mu).v);
        windows.push({ dt, dv: Math.hypot(...command.dv), command });
      }
      windows.sort((x, y) => x.dv - y.dv);
      toolPlan = [windows[0].command, { op: 'coast', dt: windows[0].dt }];
      ans = windows.map(({ dt, dv }) => ({ dt, dv }));
    } else if (b === 4) {
      ans = K.elements(u, mu);
    } else if (b === 5) {
      const [a0, e, inc, raan, arg, nu] = a;
      ans = K.cart({ a: a0, e, inc, raan, arg, nu }, mu);
    } else if (b === 6) {
      K.check(a.length === 3);
      ans = delta(a);
      toolPlan = [ans];
    } else {
      const kg = (q.mass - u.used) * (1 - Math.exp(-a[0] / (q.isp * 9.80665)));
      ans = { kg, remaining: q.fuel - u.used - kg };
    }
    text('answer', json(ans, null, 2));
  });

  on('apply', () => {
    K.check(toolPlan.length, '当前工具没有可写入的指令');
    pendingPlan.push(...toolPlan.map((x) => JSON.parse(json(x))));
    onCardMutated(true);
    setFeedback('info', `已将 ${toolPlan.length} 条辅助计算指令加入待执行计划，请预演核对。`);
  });

  const canvas = $('sky'),
    g = canvas.getContext('2d');
  const pan = window.bindOrbitPan(canvas, draw);
  // Share the L1 assets without changing the active L1 camera or its scene.
  function createSpace(a) {
    const T = a.THREE;
    const renderer = new T.WebGLRenderer({ canvas: $('space'), antialias: true });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(42, 1, 0.0001, 160);
    const sky = a.sky.clone(),
      earth = new T.Group(),
      moon = a.moonMesh.clone(),
      ship = a.satGroup.clone();
    for (const source of [a.earthMesh, a.cloudMesh, a.atmosphere]) {
      const mesh = source.clone();
      mesh.visible = true;
      mesh.position.set(0, 0, 0);
      mesh.scale.setScalar(1);
      earth.add(mesh);
    }
    const sun = new T.Mesh(new T.SphereGeometry(0.03, 48, 32), new T.MeshBasicMaterial({ color: 0xffc764 }));
    const light = new T.DirectionalLight(0xffeed5, 2.36);
    light.position.copy(a.sunLight.position);
    scene.add(sky, earth, moon, sun, ship, light, new T.HemisphereLight(0x91beff, 0x0b162c, 0.55));
    sky.visible = true;
    const p = new T.Vector3();
    return (w, h, scale, reach, now, point, center) => {
      const vec = ([x, y, z]) => p.set(x / reach, z / reach, -y / reach);
      if (renderer.domElement.width !== Math.round(w * scale) || renderer.domElement.height !== Math.round(h * scale))
        renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
      const [yaw, pitch, zoom] = view;
      const distance = (3.15 * Math.max(1, h / w)) / zoom;
      camera.aspect = w / h;
      pan.project(camera, w, h);
      camera.updateProjectionMatrix();
      camera.position
        .set(Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch))
        .multiplyScalar(distance)
        .add(vec(center));
      camera.lookAt(vec(center));
      sky.position.copy(camera.position);
      earth.visible = q.type !== 'tour';
      earth.rotation.y = now * 0.000072921;
      earth.scale.setScalar(6378.137 / reach);
      sun.visible = !earth.visible;
      moon.visible = q.lunar;
      if (q.lunar) {
        moon.position.copy(vec(K.moon(q, now).r));
        moon.scale.setScalar(finale ? 6378 / reach : Math.max(6378 / reach, 0.044));
      }
      ship.visible = true;
      ship.position.copy(vec(point.r));
      ship.scale.setScalar(0.25 * distance);
      renderer.render(scene, camera);
      return (r) => {
        const v = vec(r).project(camera);
        return v.z > 1 || v.z < -1 ? [NaN, NaN] : [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2];
      };
    };
  }
  let space;
  function draw() {
    if (!q || !root.open) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 4 || h < 4) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const now = finale ? finale.now : playTime();
    updateTransport(now);
    const route = now > state.t ? pred : actual;
    const flown = finale ? actual.filter((p) => p.t <= now) : actual;
    // Interpolate display samples only. Never feed playback state into the kernel.
    const i = route.findLastIndex((p) => p.t <= now);
    const a = route[i] || actual[0],
      b = route[i + 1];
    const f = b && b.t > a.t ? (now - a.t) / (b.t - a.t) : 0;
    const mix = (r, v) => (v ? r.map((x, k) => x + (v[k] - x) * f) : r);
    const point = { ...a, r: mix(a.r, b?.r), craft: a.craft?.map((r, j) => mix(r, b?.craft?.[j])) };
    const focusId = pendingPlan[activeStep]?.id;
    const target = point.craft?.[point.ids?.indexOf(focusId)] || point.r;
    const shot = shotWeight(now);
    let center = target.map((x) => x * (cameraMode === 'follow' ? 1 : shot * 0.75));
    if (cameraMode === 'auto' && !finale)
      view = [0.16 + (now / Math.max(duration(), 1)) * 0.9, 0.68 + shot * 0.45, 1 + shot * 0.65];
    let focus =
      pendingPlan[activeStep]?.id ?? state.event?.index ?? q.targets.findIndex((_, i) => !state.visited.includes(i));
    const observed = state.event && now < state.event.t ? undefined : state;
    const targets = q.targets.map((_, i) => K.targetAt(q, i, now, observed).r);
    let reach = Math.max(q.lunar ? 420000 : 0, norm3(q.initial.r) * 1.14, (q.goal?.ra || 0) * 1.1);
    for (const line of [actual, pred, extra]) for (const x of line) reach = Math.max(reach, norm3(x.r) * 1.1);
    targets.forEach((r, i) => {
      if (globalView || i === focus) reach = Math.max(reach, norm3(r) * 1.15);
    });
    if (finale) ({ center, focus } = finaleCamera(point, reach, targets));
    let xy;
    if (space !== false && window.planningSceneAssets) {
      try {
        space ||= createSpace(window.planningSceneAssets());
        xy = space(w, h, scale, reach, now, point, center);
      } catch (err) {
        console.warn('规划场景切换至兼容绘制', err);
        space = false;
      }
    }
    const [yaw, pitch, zoom] = view,
      u = (0.44 * Math.min(w, h) * zoom) / reach;
    if (!xy) {
      xy = (r) => {
        const [x, y, z] = r.map((n, i) => n - center[i]);
        return [
          w / 2 + pan.x + u * (Math.cos(yaw) * x + Math.sin(yaw) * y),
          h / 2 + pan.y - u * ((-Math.sin(yaw) * x + Math.cos(yaw) * y) * Math.cos(pitch) + z * Math.sin(pitch)),
        ];
      };
      g.fillStyle = '#060f1c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 350; i++) {
        g.fillStyle = i % 5 ? '#304659' : '#819aac';
        g.fillRect((i * 97.65) % w, (i * i * 1.87) % h, 1.2, 1.2);
      }
      const [x, y] = xy([0, 0, 0]),
        radius = Math.max(4, (q.type === 'tour' ? 695700 : 6378) * u);
      const grad = g.createRadialGradient(x - 0.3 * radius, y - 0.45 * radius, 0, x, y, radius);
      grad.addColorStop(0, q.type === 'tour' ? '#ffe379' : '#38789b');
      grad.addColorStop(1, q.type === 'tour' ? '#ff8030' : '#112e50');
      dot([0, 0, 0], radius, grad);
    }
    function dot(r, size, color, label = '') {
      const [x, y] = xy(r);
      if (!Number.isFinite(x)) return;
      g.beginPath();
      g.arc(x, y, size, 0, 2 * Math.PI);
      g.fillStyle = color;
      g.fill();
      if (label) {
        g.font = '12px system-ui';
        g.lineWidth = 3;
        g.strokeStyle = '#031123';
        g.strokeText(label, x + 7, y - 7);
        g.fillStyle = '#eaf6ff';
        g.fillText(label, x + 7, y - 7);
      }
    }
    function path(points, color, dashed = false, width = 2) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.setLineDash(dashed ? [6, 5] : []);
      g.beginPath();
      let start = true;
      for (const pt of points) {
        const [x, y] = xy(pt.r);
        if (!Number.isFinite(x)) {
          start = true;
          continue;
        }
        if (start) g.moveTo(x, y);
        else g.lineTo(x, y);
        start = false;
      }
      g.stroke();
      g.setLineDash([]);
    }
    function orbit(p, color, dashed = false) {
      const a = K.elements(p, q.mu).a;
      if (a > 0)
        path(
          Array.from({ length: 121 }, (_, i) => K.propagate(p, (K.period(a, q.mu) * i) / 120, q.mu)),
          color,
          dashed,
          1.6,
        );
    }
    if (!finale) orbit(q.initial, '#b4d2ee85');
    if (q.target) orbit(q.target, '#65efab', true);
    if (q.lunar) {
      const m = K.moon(q, now).r;
      dot(m, xy && space ? 1 : 5, '#ddd', '月球');
      const radius = 1737.4 + (q.goal.alt instanceof Array ? 100 : q.goal.alt);
      path(
        Array.from({ length: 81 }, (_, i) => ({
          r: [m[0] + radius * Math.cos((i * Math.PI) / 40), m[1] + radius * Math.sin((i * Math.PI) / 40), 0],
        })),
        '#65efab',
        true,
      );
    }
    for (const [i, r] of targets.entries()) {
      const selected = finale ? focus === i : globalView || i === focus;
      if (selected) orbit(K.targetAt(q, i, now, observed), '#65efab99', true);
      dot(
        r,
        selected ? 4 : 2,
        observed?.event?.index === i ? '#ffbf66' : selected ? '#65efab' : '#bcd9ff80',
        selected ? q.targets[i].name : '',
      );
    }
    if (!finale) {
      path(extra, '#ce98ff');
      path(pred, '#48adff');
    }
    path(finale ? [...flown, point] : actual, '#53f5db');
    for (let i = 1; i < flown.length; i += Math.max(1, Math.floor(actual.length / 9))) {
      const [x, y] = xy(actual[i].r),
        [x0, y0] = xy(actual[i - 1].r);
      if (!(Math.hypot(x - x0, y - y0) > 0.05)) continue;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(y - y0, x - x0));
      g.beginPath();
      g.moveTo(-5, -4);
      g.lineTo(2, 0);
      g.lineTo(-5, 4);
      g.strokeStyle = '#53f5db';
      g.stroke();
      g.restore();
    }
    if (q.type === 'deploy')
      for (const list of finale ? [flown] : [actual, pred]) {
        const ids = list.at(-1)?.ids || [];
        ids.forEach((id, i) => {
          if (globalView || id === focus)
            path(
              list.filter((p) => p.craft?.[i]).map((p) => ({ r: p.craft[i] })),
              list === pred ? '#48adff' : '#53f5db',
            );
        });
      }
    for (const r of point.craft || []) dot(r, 3, '#fff');
    if (observed?.event) {
      const event = actual.find((p) => p.t >= state.event.t);
      if (event) dot(event.r, 4, '#ff8577', '条件变化');
    }
    if (q.target && q.d === 2) dot(q.target.r, 4, '#65efab', '到达点');
    for (const x of finale ? flown : [...actual, ...pred]) if (x.burn) dot(x.burn, 4.5, '#ffa638');
    if (finale) {
      const result = finale.progress >= 0.74;
      const color = result && !finale.passed ? '#ffaf6a' : '#60f2d1';
      const [x, y] = xy(point.r);
      if (Number.isFinite(x)) {
        g.beginPath();
        g.arc(x, y, 9 + 15 * ((finale.progress * 5) % 1), 0, Math.PI * 2);
        g.strokeStyle = color;
        g.lineWidth = 1.5;
        g.globalAlpha = 1 - ((finale.progress * 5) % 1);
        g.stroke();
        g.globalAlpha = 1;
      }
      if (q.type === 'deploy')
        for (const [i, r] of (point.craft || []).entries()) {
          const id = point.ids[i];
          if (result) path([{ r }, { r: targets[id] }], color, true, 1);
          dot(r, 4, color, point.craft.length < 10 ? q.targets[id].name : '');
        }
      if (q.type === 'orbit' && result && K.elements(state).ra) orbit(state, color, true);
      if (q.type === 'capture' && result) {
        const m = K.moon(q, now);
        const local = { r: state.r.map((x, i) => x - m.r[i]), v: state.v.map((x, i) => x - m.v[i]) };
        const mu = 4902.8;
        const elements = K.elements(local, mu);
        if (elements.ra && elements.ra < 100000)
          path(
            Array.from({ length: 121 }, (_, j) => ({
              r: K.propagate(local, (K.period(elements.a, mu) * j) / 120, mu).r.map((x, i) => x + m.r[i]),
            })),
            color,
            true,
          );
      }
    }
    dot(point.r, space ? 1 : 4, '#fff', now > state.t ? '预测位置' : '本船');
    $('overlay').hidden = !extra.length;
    for (const button of [$('ref'), $('report-ref')]) {
      if (!button || button.getAttribute('aria-pressed') === String(baselineVisible)) continue;
      button.setAttribute('aria-pressed', String(baselineVisible));
      button.textContent = baselineVisible ? '取消基准' : '叠加基准';
    }
  }
  let cameraMode = '3d',
    speed = 300,
    slow = true,
    burnTimes = [],
    trackedPaths = [];
  const presets = {
    '3d': [0.16, 0.68, 1],
    auto: [0.16, 0.68, 1],
    top: [0, 0.00001, 1],
    side: [0, Math.PI / 2, 1],
    follow: [0.16, 0.76, 1.45],
  };
  function cameraModeSet(mode, reset = true) {
    cameraMode = mode;
    if (reset) {
      pan.reset();
      view = presets[mode].slice();
    }
    for (const btn of $('camera').querySelectorAll('[data-viewpoint]'))
      btn.setAttribute('aria-pressed', String(mode === btn.dataset.viewpoint));
    $('slow').disabled = mode !== 'auto';
    $('slow').setAttribute('aria-pressed', String(slow && mode === 'auto'));
  }
  $('camera').onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn === $('slow')) slow = !slow;
    cameraModeSet(btn.dataset.viewpoint || cameraMode, btn !== $('slow'));
    draw();
  };
  function setupTransport() {
    cameraModeSet('3d');
    const speeds = q.lunar
      ? [100, 1000, 5000, 15000]
      : q.type === 'tour'
        ? [3600, 86400, 432000, 1728000]
        : q.type === 'deploy'
          ? [100, 500, 2000, 5000]
          : [10, 100, 300, 1000];
    speed = speeds[q.lunar ? 3 : 2];
    $('speeds').replaceChildren(
      el('span', { text: '倍速' }),
      ...speeds.map((n) =>
        el('button', {
          text: n + '×',
          'data-rate': n,
          'aria-pressed': String(speed === n),
          onclick: () => {
            speed = n;
            for (const b of $('speeds').querySelectorAll('button'))
              b.setAttribute('aria-pressed', String(+b.dataset.rate === speed));
            draw();
          },
        }),
      ),
    );
  }
  const playTime = () => (duration() * num('slider')) / 1000;
  function timeLabel(t) {
    const whole = Math.floor(t + 1e-6);
    const two = (n) => String(n).padStart(2, '0');
    return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60].map(two).join(':');
  }
  function shotWeight(t) {
    if (cameraMode !== 'auto' || !burnTimes.length) return 0;
    const span = Math.max(1, duration() * 0.027);
    const nearest = burnTimes.reduce((d, b) => Math.min(d, Math.abs(t - b)), Infinity);
    const x = Math.max(0, 1 - nearest / span);
    return x * x * (3 - 2 * x);
  }
  function currentRate(t) {
    return slow && shotWeight(t) > 0 ? Math.min(speed, Math.max(1, duration() * 0.018)) : speed;
  }
  function updateTransport(t) {
    const end = duration();
    if (
      trackedPaths[0] !== actual ||
      trackedPaths[1] !== pred ||
      trackedPaths[2] !== actual.length ||
      trackedPaths[3] !== end
    ) {
      trackedPaths = [actual, pred, actual.length, end];
      burnTimes = [...actual, ...pred].filter((x) => x.burn).map((x) => x.t);
      $('ticks').replaceChildren(...burnTimes.map((b) => el('i', { style: 'left:' + (100 * b) / Math.max(end, 1) + '%' })));
      text('total', timeLabel(end));
    }
    if (!end && playing) stopPlayback();
    const action = playing ? '暂停' : t > 0 && t < end ? '继续播放' : '播放';
    $('play').setAttribute('aria-label', action);
    $('play').title = action + ' (空格)';
    $('play').disabled =
      !end && !(pendingPlan.length && !planErrors.length && !state.done && !replay && !$('auto').disabled);
    $('slider').disabled = !end;
    $('rewind').disabled = $('back').disabled = t <= 0;
    $('last').disabled = $('forward').disabled = t >= end;
    text('epoch', timeLabel(t));
    text(
      'rate',
      !end
        ? '等待轨迹'
        : (t > state.t ? '预测' : '实际') +
            ' · ' +
            (playing ? (currentRate(t) < speed ? '慢放 ' : '') + fmt(currentRate(t), 1) + '×' : fmt(t, 1) + ' s'),
    );
  }
  function seek(t) {
    stopPlayback();
    $('slider').value = duration() ? (1000 * Math.max(0, Math.min(duration(), t))) / duration() : 0;
    draw();
  }
  on('rewind', () => seek(0));
  on('back', () => seek(playTime() - 1));
  on('forward', () => seek(playTime() + 1));
  on('last', () => seek(duration()));
  $('slider').oninput = () => seek(playTime());
  on('play', () => {
    if (playing) {
      stopPlayback();
      draw();
      return;
    }
    if (!duration() && pendingPlan.length && !$('auto').disabled) preview();
    if (!duration()) {
      setFeedback('info', '当前轨迹没有时间跨度，请添加滑行或推进指令后预演。');
      return;
    }
    if (playTime() >= duration() - 1e-7) $('slider').value = '0';
    playing = true;
    text('play', 'Ⅱ');
    let previous = performance.now();
    function update(now) {
      if (!playing || !root.open) {
        stopPlayback();
        return;
      }
      const t = playTime();
      const elapsed = Math.max(0, now - previous) / 1000;
      previous = now;
      let next = t + elapsed * currentRate(t);
      if (cameraMode === 'auto' && slow) {
        for (const b of burnTimes) {
          const entry = b - Math.max(1, duration() * 0.027) * 0.99;
          if (t < entry && entry < next) next = entry;
        }
      }
      $('slider').value = 1000 * Math.min(1, next / duration());
      if (next >= duration()) stopPlayback();
      draw();
      if (playing) anim = requestAnimationFrame(update);
    }
    anim = requestAnimationFrame(update);
  });
  root.addEventListener('keydown', (e) => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      !$('confirm').hidden ||
      !$('drawer').hidden ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return;
    const mode = ['', '3d', 'top', 'side', 'follow', 'auto'][e.key];
    if (mode) {
      cameraModeSet(mode);
      draw();
    } else if (e.key.toLowerCase() === 'r') seek(0);
    else if (e.code === 'Space' && (!e.target.closest('button') || e.target.closest('.ol-playback,#ol-camera'))) {
      if (!e.repeat) $('play').click();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  on('fit', () => {
    cameraModeSet('3d');
    draw();
  });
  on('global', () => {
    globalView = !globalView;
    $('global').setAttribute('aria-pressed', String(globalView));
    text('global', globalView ? '聚焦' : '全局');
    cameraModeSet('3d');
    draw();
  });
  const pointers = new Map();
  const limitZoom = (z) => Math.max(0.1, Math.min(12, z));
  const separation = () => {
    const [[x, y], [a, b]] = [...pointers.values()];
    return Math.max(1, Math.hypot(x - a, y - b));
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const [x, y] = pointers.get(e.pointerId),
      previous = pointers.size === 2 ? separation() : 0;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (cameraMode !== '3d') cameraModeSet('3d', false);
    if (previous) view[2] = limitZoom((view[2] * separation()) / previous);
    else {
      view[0] += (e.clientX - x) * 0.01;
      view[1] = Math.max(0.0001, Math.min(Math.PI - 0.0001, view[1] + (e.clientY - y) * 0.01));
    }
    draw();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (cameraMode === 'auto') cameraModeSet('3d', false);
    view[2] = limitZoom(view[2] * Math.exp(-e.deltaY * 0.001));
    draw();
  };
  new ResizeObserver(draw).observe(canvas);

  on('close', () => root.close());

  root.addEventListener('cancel', (e) => {
    if (!$('drawer').hidden && $('confirm').hidden) {
      e.preventDefault();
      $('drawer').hidden = true;
      return;
    }
    if (!$('confirm').hidden) {
      e.preventDefault();
      closeConfirm();
    }
  });

  function openStudio(tracks, choice) {
    replay = Array.isArray(tracks);
    replayMeta = null;
    leavingToHome = false;
    storage = accountStorage();
    let saved, fresh;
    if (!replay && choice) {
      const { type, level, difficulty, resume } = choice;
      if (resume) {
        saved = previous(type, level);
        K.check(saved, '上次进度已不可用，请重新选择');
      } else {
        fresh = K.generate({ type, level, difficulty, seed: 1 + Math.floor(Math.random() * 999999) });
      }
    } else if (!replay && !item) {
      fresh = K.generate({ type: 'orbit', level: 'L2', difficulty: 'easy', seed: 1234 });
    }
    text('close', replay ? '关闭回放' : '返回场景库');
    $('home').hidden = replay;
    if (!root.open) root.showModal();

    if (replay) {
      const a = tracks[0].replay;
      replayMeta = {
        kernelVersion: tracks[0].attempt.kernelVersion,
        score: tracks[0].attempt.result.score,
      };
      enter(a.item, a.index, a.plan, '', [], { suppressFinish: true });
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
        const b = tracks[1].replay;
        extra = trace(b.item, b.index, b.plan).path;
        text('overlay', '━ ' + tracks[1].title);
      }
      draw();
      showPanel('report');
    } else {
      $('size').value = $('count').value = '';
      $('time').value = $('fuel').value = '1';
      if (saved) restore(saved, { suppressFinish: true });
      else if (fresh) enter(fresh);
      const cur = window.Train?.current?.();
      const subj = TYPE_TO_SUBJECT[q.type];
      if (window.Train?.begin && (!cur || cur.id !== subj || cur.level !== q.level || cur.difficulty !== q.difficulty)) {
        window.Train.begin(subj, q.level, q.difficulty);
      }
      save();
      syncTrainUi();
      showPanel('plan');
    }
  }

  root.addEventListener('close', () => {
    clearTimeout(timer);
    stopPlayback();
    closeConfirm();
    const skipLib = replay || leavingToHome;
    leavingToHome = false;
    if (!skipLib && typeof window.openMissionLibrary === 'function') {
      window.openMissionLibrary();
    }
  });

  window.addEventListener('trainchange', syncTrainUi);
  window.addEventListener('trainstart', syncTrainUi);

  window.openOrbitLab = guard((tracks) => openStudio(tracks));
  window.planningPractice = {
    difficulty: (type, level) => previous(type, level)?.item.q.difficulty,
    launch: (choice) => openStudio(null, choice),
  };
  window.TrainLab = {
    capture() {
      return item ? JSON.parse(json(pack())) : null;
    },
    restore(data) {
      replay = false;
      replayMeta = null;
      leavingToHome = false;
      storage = accountStorage();
      text('close', '返回场景库');
      $('home').hidden = false;
      if (!root.open) root.showModal();
      restore(data, { suppressFinish: true });
      save();
      syncTrainUi();
      showPanel('plan');
    },
    leave() {
      stopPlayback();
      closeConfirm();
      leavingToHome = true;
      if (root.open) root.close();
    },
  };
  $('type').onchange = () => {
    $('size').value = '';
  };
})();
