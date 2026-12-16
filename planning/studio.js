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
        if (goal?.type === type && goal.level === level && goal.version === K.version &&
            K.levels.includes(goal.difficulty) && Array.isArray(p.history)) return p;
      } catch { /* Ignore unavailable storage or an unreadable slot. */ }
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
        burn: q?.type === 'deploy' ? '卫星点火' : '脉冲点火',
        advance: '推进至时刻',
        coast: '自由滑行',
        peri: sun ? '推进至近日点' : '推进至近地点',
        apo: sun ? '推进至远日点' : '推进至远地点',
        moonPeri: '推进至近月点',
        release: '释放卫星',
        visit: q?.type === 'tour' ? '访问天体' : '交会目标',
        finish: '结束任务',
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
      if (c.event) return opLabel(c.event) + (Number.isFinite(c.at) ? `（≤ T+${fmt(c.at, 0)} s）` : '');
      return `至 T+${fmt(c.at, 1)} s`;
    }
    if (c.op === 'coast') return `时长 ${fmt(c.dt, 1)} s`;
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
        return { line: stepNo, field: 'dt', message: `第 ${stepNo} 步 [dt]：滑行时长必须为正数（s）` };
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
              ? `第 ${stepNo} 步 [at]：目标时刻须晚于当前 T+${fmt(state.t, 1)} s`
              : `第 ${stepNo} 步 [at]：请输入有效的目标时刻（s）`,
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

  function syncJsonFromPending() {
    $('plan').value = pendingPlan.map((x) => json(x)).join('\n');
  }

  function arr() {
    if (planErrors.length) throw Error(planErrors[0].message);
    const parsed = parsePlanText(val('plan'));
    if (parsed.errors.length) throw Error(parsed.errors[0].message);
    return parsed.cmds;
  }

  function put(plan, opts = {}) {
    pendingPlan = Array.isArray(plan) ? plan.map((x) => JSON.parse(json(x))) : [];
    syncJsonFromPending();
    validatePending();
    if (!opts.keepPreview && previewState === 'fresh') {
      previewState = 'stale';
      pred = [];
      if (!state?.done) {
        setFeedback('warn', '计划已修改，上次预演已过期；请重新点击“预演”核对轨迹。');
      }
    }
    renderCards();
    updateActionControls();
  }

  function setFeedback(tone, message) {
    lastFeedback = { tone: tone || 'info', text: message || '' };
    const box = $('msg');
    box.textContent = lastFeedback.text;
    box.className = 'ol-status-box' + (tone === 'ok' ? ' is-ok' : tone === 'err' ? ' is-err' : tone === 'warn' ? ' is-warn' : '');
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

  $('mobile-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    $('cols').dataset.mobileTab = btn.dataset.tab;
    for (const b of $('mobile-tabs').querySelectorAll('button[data-tab]')) {
      b.setAttribute('aria-selected', String(b === btn));
    }
  });

  function switchMobileTab(tab) {
    $('cols').dataset.mobileTab = tab;
    for (const b of $('mobile-tabs').querySelectorAll('button[data-tab]')) {
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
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
      const beforeUsed = s.used;
      const beforeEvent = s.event;
      s = K.run(it.q, s, c, live ? it.key : 0, i, tick);
      tick(s.t, s);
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
      if (e.shiftKey && (idx <= 0)) {
        e.preventDefault();
        btns.at(-1).focus();
      } else if (!e.shiftKey && (idx === btns.length - 1 || idx < 0)) {
        e.preventDefault();
        btns[0].focus();
      }
    }
  });

  function stopPlayback() {
    cancelAnimationFrame(anim);
    anim = 0;
    playing = false;
    text('play', '▶ 回放');
  }

  function defaultCmdForOp(key) {
    if (key === 'burn') {
      return q?.type === 'deploy' ? { op: 'burn', id: nextUnreleasedOrReleasedId(true), dv: [0, 0, 0] } : { op: 'burn', dv: [0, 0, 0] };
    }
    if (key === 'advance') return { op: 'advance', at: Math.round((state?.t || 0) + (q?.type === 'tour' ? 86400 * 30 : 1800)) };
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
    const used = new Set([...(state?.craft?.map((c) => c.id) || []), ...pendingPlan.filter((c) => c.op === 'release').map((c) => c.id)]);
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
      const def = op === 'release' ? nextUnreleasedOrReleasedId(false) : op === 'burn' ? nextUnreleasedOrReleasedId(true) : nextUnvisitedTargetId();
      $('target-select').value = String(def);
    }
    const showValue =
      op === 'burn' ||
      op === 'advance' ||
      op === 'coast' ||
      (op === 'visit' && q?.targets?.[Number($('target-select').value)]?.mode === 'flyby' && !!q.targets[Number($('target-select').value)]?.gm);
    $('value-wrap').hidden = !showValue;
    text(
      'valueLabel',
      op === 'burn'
        ? '惯性 Δv（x, y, z）m/s'
        : op === 'advance'
          ? '目标时刻 T+（s）'
          : op === 'coast'
            ? '滑行时长（s）'
            : op === 'visit'
              ? '可选：引力辅助近心半径（km，留空为普通飞越）'
              : '',
    );
    $('value').value =
      op === 'burn'
        ? '0, 0, 0'
        : op === 'advance'
          ? String(Math.round((state?.t || 0) + (q?.type === 'tour' ? 86400 * 30 : 1800)))
          : op === 'coast'
            ? String(q?.type === 'tour' ? 86400 * 15 : 1800)
            : '';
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
    syncJsonFromPending();
    validatePending();
    if (previewState === 'fresh') {
      previewState = 'stale';
      pred = [];
      if (!state?.done) setFeedback('warn', '计划已修改，上次预演已过期；请重新预演确认效果。');
      draw();
    }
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

  function renderCards() {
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

      const opSel = el('select', { 'aria-label': `第 ${stepNum} 步指令类型` });
      const opList = allowed.includes(key) ? allowed : [key, ...allowed];
      opList.forEach((k) => opSel.add(new Option(opLabel(k), k)));
      opSel.value = key;
      opSel.onchange = () => {
        pendingPlan[idx] = defaultCmdForOp(opSel.value);
        onCardMutated(true);
      };

      const body = el('div', { className: 'ol-step-body' });

      if (cmd.op === 'burn') {
        if (q.type === 'deploy') {
          const satSel = el('select', { 'aria-label': `第 ${stepNum} 步目标卫星` });
          q.targets.forEach((_, ti) => satSel.add(new Option(`${ti} · ${targetLabel(ti)}`, String(ti))));
          satSel.value = String(cmd.id ?? 0);
          satSel.onchange = () => {
            cmd.id = Number(satSel.value);
            summarySpan.textContent = cmdSummary(cmd);
            onCardMutated(false);
          };
          body.append(el('div', { className: 'ol-field' }, el('label', { text: '目标卫星' }), satSel));
        }
        const dv = Array.isArray(cmd.dv) && cmd.dv.length === 3 ? cmd.dv : (cmd.dv = [0, 0, 0]);
        const grid = el('div', { className: 'ol-vec-grid' });
        ['Δvx (m/s)', 'Δvy (m/s)', 'Δvz (m/s)'].forEach((lbl, axis) => {
          const inp = makeNumericInput(dv[axis], 3, `第 ${stepNum} 步 ${lbl}`, (v) => {
            dv[axis] = v;
            summarySpan.textContent = cmdSummary(cmd);
            onCardMutated(false);
          });
          grid.append(el('div', { className: 'ol-field' }, el('label', { text: lbl }), inp));
        });
        body.append(grid);
      } else if (cmd.op === 'advance' && !cmd.event) {
        const inp = makeNumericInput(cmd.at ?? 0, 2, `第 ${stepNum} 步目标时刻`, (v) => {
          cmd.at = v;
          summarySpan.textContent = cmdSummary(cmd);
          onCardMutated(false);
        });
        body.append(el('div', { className: 'ol-field' }, el('label', { text: '目标时刻 T+（s）' }), inp));
      } else if (cmd.op === 'advance' && cmd.event) {
        const row = el('div', { className: 'ol-field' }, el('label', { text: '触发事件：' + opLabel(cmd.event) }));
        if (cmd.at !== undefined) {
          const inp = makeNumericInput(cmd.at, 1, `第 ${stepNum} 步最晚时刻`, (v) => {
            cmd.at = v;
            summarySpan.textContent = cmdSummary(cmd);
            onCardMutated(false);
          });
          row.append(el('label', { text: '最晚截止时刻 T+（s）' }), inp);
        }
        body.append(row);
      } else if (cmd.op === 'coast') {
        const inp = makeNumericInput(cmd.dt ?? 0, 2, `第 ${stepNum} 步滑行时长`, (v) => {
          cmd.dt = v;
          summarySpan.textContent = cmdSummary(cmd);
          onCardMutated(false);
        });
        body.append(el('div', { className: 'ol-field' }, el('label', { text: '滑行时长（s）' }), inp));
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

      if (cardErr) {
        body.append(el('div', { className: 'ol-field-err', text: cardErr.message }));
      }

      const upBtn = el('button', {
        type: 'button',
        className: 'ol-btn-xs',
        text: '↑',
        title: '上移一步',
        'aria-label': `第 ${stepNum} 步上移`,
        disabled: idx === 0,
        onclick: () => {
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
        el('div', { className: 'ol-step-title' }, el('span', { className: 'ol-step-num', text: String(stepNum) }), opSel, summarySpan),
        el('div', { className: 'ol-step-tools' }, upBtn, downBtn, dupBtn, delBtn),
      );

      return el(
        'div',
        {
          className: 'ol-step-card' + (cardErr ? ' is-error' : idx === 0 && q.level === 'L3' ? ' is-next' : ''),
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

    $('primary-actions').classList.toggle('is-l2', isL2);
    text('step', isL2 ? '提交完整方案' : '执行一步');
    text('flow-exec', isL2 ? '4 提交' : '4 正式执行');

    $('preview').disabled = !canAct || !hasPlan;
    $('step').disabled = !canAct || !hasPlan;
    $('end').hidden = isL2;
    $('end').disabled = !canAct || isL2;
    $('l3-extras').hidden = isL2 || replay;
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
      irrev.textContent = '不可撤销提示：点击“执行一步”将正式消耗燃料并触发真实扰动；修改后续待执行计划不会改写已执行结果。';
    } else {
      irrev.hidden = true;
    }

    // Flow indicator
    const stage = state.done ? 'done' : !hasPlan ? 'plan' : previewState === 'fresh' ? 'exec' : 'preview';
    const order = ['goal', 'plan', 'preview', 'exec'];
    const activeIdx = stage === 'done' ? 4 : order.indexOf(stage);
    for (const span of $('flow-bar').querySelectorAll('span[data-flow]')) {
      const i = order.indexOf(span.dataset.flow);
      span.className = i < activeIdx ? 'is-done' : i === activeIdx ? 'is-active' : '';
    }
  }

  function renderTargetsPanel() {
    const panel = $('targets-panel');
    panel.replaceChildren();
    if (!q || !state) return;

    if (q.type === 'orbit') {
      const a = K.snapshot(q, state).elements;
      const rows = [
        ['近地点高度', `${fmt(a.rp - 6378.137, 1)} → ${fmt(q.goal.rp - 6378.137, 1)} km`, Math.abs(a.rp - q.goal.rp) < q.tol],
        ['远地点高度', `${a.ra ? fmt(a.ra - 6378.137, 1) : '逃逸'} → ${fmt(q.goal.ra - 6378.137, 1)} km`, a.ra != null && Math.abs(a.ra - q.goal.ra) < q.tol],
        ['轨道倾角', `${fmt(a.inc, 2)}° → ${fmt(q.goal.inc, 2)}°`, Math.abs(a.inc - q.goal.inc) < 0.15],
      ];
      rows.forEach(([k, v, ok]) =>
        panel.append(el('div', { className: 'ol-target-row' + (ok ? ' is-done' : '') }, el('span', { text: k }), el('strong', { text: (ok ? '✓ ' : '') + v }))),
      );
    } else if (q.type === 'return') {
      const budget = q.goal.correction || 0;
      const rows = [
        ['飞越近月高度', state.peri ? `${fmt(state.peri.alt, 1)} km` : '目标 100–3000 km', state.peri && state.peri.alt >= 100 && state.peri.alt <= 3000],
        ['返回入界角', state.entry != null ? `${fmt(state.entry, 2)}°` : `-6.5° ± ${q.goal.tol}°`, state.entry != null && Math.abs(state.entry + 6.5) <= q.goal.tol],
        ['飞越前修正预算', budget > 0 ? `已用 ${fmt(state.correction, 2)} / ${budget} m/s` : '仅允许初始注入（不可中途修正）', false],
      ];
      rows.forEach(([k, v, ok]) =>
        panel.append(el('div', { className: 'ol-target-row' + (ok ? ' is-done' : '') }, el('span', { text: k }), el('strong', { text: v }))),
      );
    } else if (q.type === 'capture') {
      const elMoon = K.snapshot(q, state).elements;
      const captured = elMoon.ra != null && elMoon.e < 1;
      const rows = [
        ['月心状态', captured ? `已捕获（e=${fmt(elMoon.e, 3)}）` : '尚未被月球捕获', captured],
        ['目标环月高度', `${fmt(q.goal.alt, 1)} ± ${q.goal.tol} km`, captured && Math.abs(elMoon.rp - 1737.4 - q.goal.alt) <= q.goal.tol && Math.abs(elMoon.ra - 1737.4 - q.goal.alt) <= q.goal.tol],
        ['捕获时间窗', `T+${fmt(q.goal.window[0], 0)} ~ ${fmt(q.goal.window[1], 0)} s`, state.t >= q.goal.window[0] && state.t <= q.goal.window[1]],
      ];
      rows.forEach(([k, v, ok]) =>
        panel.append(el('div', { className: 'ol-target-row' + (ok ? ' is-done' : '') }, el('span', { text: k }), el('strong', { text: v }))),
      );
    } else if (q.type === 'deploy') {
      const releasedMap = new Map(state.craft.map((c) => [c.id, c]));
      q.targets.slice(0, 24).forEach((t, i) => {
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
      if (q.targets.length > 24) {
        panel.append(el('small', { text: `共 ${q.targets.length} 颗卫星，其余见物理参数清单` }));
      }
    } else if (q.type === 'meet' || q.type === 'tour') {
      q.targets.slice(0, 20).forEach((t, i) => {
        const done = state.visited.includes(i);
        const changed = state.event?.index === i;
        panel.append(
          el(
            'div',
            { className: 'ol-target-row' + (done ? ' is-done' : changed ? ' is-changed' : '') },
            el('span', { text: `${t.name}（收益 ${t.value}${changed ? ' · 轨道已变' : ''}）` }),
            el('strong', { text: done ? '✓ 已访问' : `T+${fmt(t.time, 0)} s` }),
          ),
        );
      });
      if (q.targets.length > 20) {
        panel.append(el('small', { text: `共 ${q.targets.length} 个候选目标，需至少访问 ${q.required} 个` }));
      }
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
            ' 请核对剩余待执行指令并重新预演。',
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
          el('div', { className: 'ol-diff-cell' }, el('span', { text: '计划 Δv (m/s)' }), el('code', { text: vcompact(cmd.dv) })),
          el('div', { className: 'ol-diff-cell' }, el('span', { text: '实测 Δv (m/s)' }), el('code', { text: vcompact(actualDv) })),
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
          (nextCmd ? ` ｜ 下一条待执行：${opLabel(opKeyOf(nextCmd))}（${cmdSummary(nextCmd)}），建议重新预演。` : ' ｜ 待执行队列已空，可补充修正或结束结算。'),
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
        text: `${q.level} · ${K.names[q.type]} · ${DIFF_LABELS[q.difficulty]}` + (isL2 ? '' : ` · 场景 ${index + 1}/${q.count}`),
      }),
    );
    card.append(head);

    const impText =
      !r.passed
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
        ...rows.map(([k, v]) => el('div', { className: 'ol-breakdown-row' }, el('span', { text: k }), el('strong', { text: v }))),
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
              switchMobileTab('plan');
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
                $('slider').value = String((1000 * Number(entry.at)) / Math.max(state.t, 0.00001));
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
    const totalFuel = q.type === 'deploy' ? q.fuel * q.targets.length : q.fuel;
    const lowFuel = a.remaining < totalFuel * 0.15;

    $('kpi').replaceChildren(
      ...[
        ['仿真时间 / s', fmt(a.t), false],
        ['剩余推进剂 / kg', fmt(a.remaining), lowFuel],
        [q.level === 'L2' ? '剩余时间 / s' : '扰动场景', q.level === 'L2' ? fmt(a.timeLeft) : `${index + 1} / ${q.count}`, false],
      ].map(([l, v, warn]) =>
        el('div', { className: 'ol-kpi-card' + (warn ? ' is-warn' : '') }, el('small', { text: l }), el('strong', { text: String(v) })),
      ),
    );

    $('state-grid').replaceChildren(
      ...[
        ['剩余时间', fmt(a.timeLeft) + ' s'],
        ['已点火次数', a.shots + ' 次'],
        ['累计耗油', fmt(a.used, 2) + ' kg'],
        [q.objective === 'gain' ? '当前收益' : '剩余推进剂', q.objective === 'gain' ? String(a.gain) : fmt(a.remaining, 2) + ' kg'],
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
    toolPlan = [];

    const alreadySettled = state.done && (q.level === 'L2' || results.filter(Boolean).length >= q.count);
    finishedNotified = !!opts.suppressFinish || alreadySettled;

    text('head-title', K.names[q.type]);
    text('head-badge', `${q.level} · ${DIFF_LABELS[q.difficulty]}`);
    text('title', `${q.level} ${K.names[q.type]} · ${DIFF_LABELS[q.difficulty]}${q.extreme ? ' · 极限' : ''}`);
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
          (q.d === 2 ? ' T+' + fmt(q.arrival) + ' s 到达。' : ''),
        capture: '捕获至 ' + fmt(q.goal?.alt) + ' ± ' + q.goal?.tol + ' km 环月圆轨道。',
        return: '5 天内飞越月球，近月高度 100–3000 km，自然返回 120 km 入界角 −6.5° ± ' + q.goal?.tol + '°。',
        deploy: q.targets.length + ' 星 · ' + q.planes + ' 轨道面，位置偏差 < 30 km，最小间隔 50 m。',
        meet: '从 ' + q.targets.length + ' 个目标中交会至少 ' + q.required + ' 个，优先获得更高总价值。',
        tour: (q.real ? '真实行星近似轨道' : '模拟小行星群') + ' · 至少访问 ' + q.required + ' 个目标。',
      }[q.type],
    );
    text(
      'spec',
      json(q, (k, v) => (typeof v === 'number' ? fmt(v, 9) : v), 2),
    );

    populateOpSelectors();
    $('plan').value = future || '';
    const parsed = parsePlanText(future || '');
    pendingPlan = parsed.cmds;
    planErrors = parsed.errors;

    $('edit').hidden = replay || state.done;
    $('buttons').hidden = replay;
    $('flow-bar').hidden = replay;
    $('train-save').disabled = replay;
    for (const id of ['new', 'reset', 'load', 'save', 'export', 'import', 'compare', 'type', 'diff', 'level']) {
      $(id).disabled = replay;
    }

    $('slider').value = '1000';
    view = [0.16, 0.48, 1];

    if (replay) {
      setFeedback('info', '当前为只读回放模式，仅可拖动视角、回放时间轴与核对执行明细。');
    } else if (state.done) {
      const r = K.evaluate(q, state, item.refs[index]);
      setFeedback(r.passed ? 'ok' : 'err', r.passed ? `已完成 · 任务达标，优化分 ${fmt(r.score)}。` : `已结束 · 未达标（${r.reason}）。`);
    } else if (state.event) {
      setFeedback('warn', `已恢复至条件变化节点（T+${fmt(state.event.t, 1)} s），请核对新截止时间并重新预演。`);
    } else if (history.length) {
      setFeedback('info', `已执行 ${history.length} 步（T+${fmt(state.t, 1)} s，累计耗油 ${fmt(state.used, 2)} kg）。修改后续计划不会改写已执行结果。`);
    } else {
      setFeedback(
        'info',
        q.level === 'L2'
          ? '第 1 步：阅读左侧任务目标，在右侧编排分步指令卡（或载入示例），先预演再提交完整方案。'
          : '第 1 步：编排分步计划并预演（预演不耗油）；确认后点击“执行一步”正式推进并观测真实偏差。',
      );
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
    switchMobileTab('report');
  });

  on('next', () => {
    K.check(state.done && index + 1 < q.count, '没有下一组扰动场景');
    enter(item, index + 1, [], '', results);
    setFeedback('info', `已进入第 ${index + 1} / ${q.count} 组独立扰动场景，请重新编排或载入计划。`);
    save();
    touchTrain();
    switchMobileTab('plan');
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
    enter(p.item, p.index ?? 0, p.history ?? [], p.plan ?? '', p.results ?? [], opts);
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
    const movedPending = history.slice(selection).map((c) => json(c)).join('\n');
    enter(item, index, keepHist, movedPending, results.slice(0, index));
    setFeedback('ok', `已从第 ${selection + 1} 步前另开分支练习（原历程已保存至「${backupName}」），请调整待执行指令并重新预演。`);
    save();
    touchTrain();
    switchMobileTab('plan');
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

  function preview() {
    const plan = arr();
    K.check(plan.length && !state.done, '请先添加至少一条待执行指令');
    const path = [];
    const tick = record(path);
    tick(state.t, state);
    const s = K.play(q, plan, 0, index, state, tick);
    pred = path;
    previewState = 'fresh';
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
    put(item.refs[index].plan, { keepPreview: true });
    previewState = 'none';
    if (!replay) window.Train?.help?.('answer');
    save();
    touchTrain();
    if (autoPreview) {
      preview();
      setFeedback('info', '已载入教学基准示例并完成名义预演（本次记为参考答案）。' + (q.level === 'L3' ? '点击“执行一步”将观测真实扰动。' : '可直接微调指令卡或提交完整方案。'));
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
    extra = trace(item, index, item.refs[index].plan).path;
    text('overlay', '━ 基准方案');
    if (!replay) window.Train?.help?.('hint');
    draw();
  });

  $('plan').oninput = () => {
    const parsed = parsePlanText(val('plan'));
    planErrors = parsed.errors;
    if (!parsed.errors.some((e) => e.field === 'JSON')) {
      pendingPlan = parsed.cmds;
      renderCards();
    }
    if (previewState === 'fresh') {
      previewState = 'stale';
      pred = [];
      if (!state?.done) setFeedback('warn', 'JSON 计划已修改，上次预演已过期，请重新预演。');
      draw();
    }
    renderPlanError();
    updateActionControls();
    save();
    touchTrain();
  };

  function execute(end = false) {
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
      $('plan').value = '';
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
      switchMobileTab('report');
      return;
    }

    // L3 formal step execution
    const cmd = a[0];
    const tick = record(actual);
    state = K.run(q, state, cmd, item.key, index, tick);
    tick(state.t, state);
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
      syncJsonFromPending();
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
      switchMobileTab('report');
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
    validatePending();
    render();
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
  $('target-select').onchange = updateComposerFields;

  on('add', () => {
    const op = val('op');
    const id = !$('target-select').hidden ? Number($('target-select').value) : num('id');
    const rawVal = val('value').trim();
    const v = Number(rawVal);
    let c;
    if (op === 'burn') {
      const vec = rawVal.split(',').map((s) => Number(s.trim()));
      c = q.type === 'deploy' ? { op: 'burn', id, dv: vec } : { op: 'burn', dv: vec };
    } else if (op === 'release') {
      c = { op: 'release', id };
    } else if (op === 'visit') {
      c = { op: 'visit', id, ...(rawVal && Number.isFinite(v) && v > 0 ? { periKm: v } : {}) };
    } else if (op === 'advance') {
      c = { op: 'advance', at: v };
    } else if (op === 'coast') {
      c = { op: 'coast', dt: v };
    } else if (op === 'finish') {
      c = { op: 'finish' };
    } else {
      c = { op: 'advance', event: op };
    }
    pendingPlan.push(c);
    onCardMutated(true);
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
  function draw() {
    if (!q || !root.open) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 4 || h < 4) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const [yaw, pitch, zoom] = view,
      co = Math.cos,
      si = Math.sin;
    const now = (state.t * num('slider')) / 1000;
    let reach = q.lunar ? 420000 : Math.hypot(...q.initial.r) * 1.18;
    for (const line of [actual, pred, extra])
      for (const a of line) reach = Math.max(reach, Math.hypot(...a.r) * 1.06);
    const u = (0.46 * Math.min(w, h) * zoom) / reach;
    function xy([x, y, z]) {
      return [
        w / 2 + u * (co(yaw) * x - si(yaw) * y),
        h / 2 - u * ((si(yaw) * x + co(yaw) * y) * co(pitch) + z * si(pitch)),
      ];
    }
    function path(points, color, dashed = false) {
      if (points.length < 2) return;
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
        g.fillStyle = '#d4ebff';
        g.fillText(label, x + 6, y - 6);
      }
    }
    g.fillStyle = '#060f1c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      g.fillStyle = i % 5 ? '#203648' : '#617791';
      g.fillRect((i * 97.65) % w, (i * i * 1.87) % h, 1.2, 1.2);
    }
    const orbit = [];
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
      dot(
        K.targetAt(q, i, now, state).r,
        state.event?.index === i ? 4 : 2.8,
        state.event?.index === i ? '#ffc472' : '#66b9ff',
        q.targets.length <= 25 ? a.name : '',
      ),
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
      if (a) dot(a.r, 4.5, '#ff8577', '条件变化');
    }
    text('epoch', 'T+' + fmt(now) + ' s · ' + fmt(1 / u) + ' km/px');
    const stats = log.filter((a) => Number(a.at) <= now + 0.01);
    if (stats.length) {
      const x0 = 12,
        y0 = h - 10;
      for (const [k, col] of [
        ['used', '#5aead1'],
        ['at', '#8abfff'],
        ['gain', '#ffc472'],
      ]) {
        g.strokeStyle = col;
        g.beginPath();
        const high = Math.max(1, ...log.map((a) => Number(a[k]) || 0));
        stats.forEach((a, i) =>
          g.lineTo(x0 + (i * (w - 28)) / Math.max(1, log.length - 1), y0 - (32 * (Number(a[k]) || 0)) / high),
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
  $('slider').oninput = () => {
    if (playing) stopPlayback();
    draw();
  };
  on('play', () => {
    if (playing) {
      stopPlayback();
      return;
    }
    playing = true;
    text('play', '⏸ 暂停回放');
    const startFrac = num('slider') >= 999 ? 0 : num('slider') / 1000;
    const t0 = performance.now();
    const duration = Math.max(1200, 8000 * (1 - startFrac));
    function update() {
      if (!playing || !root.open) {
        stopPlayback();
        return;
      }
      const f = Math.min(1, startFrac + ((performance.now() - t0) / duration) * (1 - startFrac));
      $('slider').value = String(Math.round(1000 * f));
      draw();
      if (f < 1) anim = requestAnimationFrame(update);
      else stopPlayback();
    }
    update();
  });

  on('close', () => root.close());

  root.addEventListener('cancel', (e) => {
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
      switchMobileTab('report');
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
      switchMobileTab('plan');
    }
  }

  root.addEventListener('close', () => {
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
      switchMobileTab('plan');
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
