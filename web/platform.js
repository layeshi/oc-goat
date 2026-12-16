(function () {
  'use strict';

  const DIFF_LABELS = { easy: '简单', medium: '中等', hard: '困难' };
  const CTRL_LABELS = { basic: '基础控制', pro: '进阶控制' };
  const LEVEL_LABELS = {
    L1: 'L1 基础计算',
    L2: 'L2 综合规划',
    L3: 'L3 自主决策',
    practice: '月面自由练习',
    remote: '月面受限遥操作',
  };
  const CANONICAL_SUBJECTS = [
    { id: 'transfer', name: '轨道转移', group: '轨道基础', levels: ['L1', 'L2', 'L3'] },
    { id: 'plane', name: '轨道面调整', group: '轨道基础', levels: ['L1'] },
    { id: 'geo', name: '同步卫星定点', group: '轨道基础', levels: ['L1'] },
    { id: 'constellation', name: '星座部署', group: '轨道基础', levels: ['L1', 'L2', 'L3'] },
    { id: 'debris', name: '碎片规避', group: '空间安全与交会', levels: ['L1'] },
    { id: 'docking', name: '交会对接全过程', group: '空间安全与交会', levels: ['L1'] },
    { id: 'meet', name: '多目标交会', group: '空间安全与交会', levels: ['L2', 'L3'] },
    { id: 'deorbit', name: '降低近地点', group: '返回与再入', levels: ['L1'] },
    { id: 'reentry', name: '飞船返回再入', group: '返回与再入', levels: ['L1'] },
    { id: 'lunar', name: '地月转移与捕获', group: '月球探测', levels: ['L1', 'L2', 'L3'] },
    { id: 'freeReturn', name: '绕月自由返回', group: '月球探测', levels: ['L1', 'L2', 'L3'] },
    { id: 'landing', name: '月球软着陆', group: '月球探测', levels: ['L1'] },
    { id: 'rover', name: '月面巡视器探测', group: '月球探测', levels: ['practice', 'remote'] },
    { id: 'planet', name: '太阳系行星捕获', group: '深空探测', levels: ['L1'] },
    { id: 'moon', name: '主要卫星捕获', group: '深空探测', levels: ['L1'] },
    { id: 'tour', name: '多天体巡访', group: '深空探测', levels: ['L2', 'L3'] },
    { id: 'l1', name: '日地 L1 点轨道维持', group: '深空探测', levels: ['L1'] },
    { id: 'asteroid', name: '小行星飞越探测', group: '深空探测', levels: ['L1'] },
  ];
  const SUBJECT_NAME_MAP = Object.fromEntries(CANONICAL_SUBJECTS.map((s) => [s.id, s.name]));
  const SUBJECT_ALIAS_TO_ID = {
    轨道升降: 'transfer',
    轨道转移: 'transfer',
    星座组网部署: 'constellation',
    星座组网: 'constellation',
    星座部署: 'constellation',
    地月空间转移: 'lunar',
    地月转移与捕获: 'lunar',
  };
  const TIMING_LABELS = {
    now: '立即',
    apogee: '远地点',
    perigee: '近地点',
    perilune: '近月点',
    periapsis: '近心点',
    an: '升交点',
    dn: '降交点',
    half: '半圈后',
    full: '一圈后',
    custom: '自定义时刻',
  };
  const FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const ACCOUNT_SYNC_KEY = 'perigee-account-sync';

  const store = {
    authenticated: false,
    user: null,
    allowSelfRegister: true,
    kernelVersion: '',
    dbInfo: null,
    attemptStartedAt: Date.now(),
    usedReferenceAnswer: false,
    usedPrincipleGuide: false,
    lastArchivedFingerprint: null,
    pendingGuestClaim: null,
    saveState: null,
    savingInFlight: false,
    pendingReplayId: null,
    preReplaySnapshot: null,
    activeReplayRecord: null,
    activeReplayDrift: false,
    replayReturnContext: null,
    modalTab: 'records',
    modalOpen: false,
    recordsSubTab: 'l1',
    recordsFilterExpanded: false,
    recordsQuery: {
      q: '',
      userId: '',
      classGroup: '',
      mode: '',
      scenarioType: '',
      difficulty: '',
      passed: '',
      experiment: '',
      dateFrom: '',
      dateTo: '',
      page: 1,
      pageSize: 15,
    },
    recordsData: { items: [], total: 0, page: 1, pageSize: 15 },
    statsData: null,
    trainingHistoryData: null,
    trainingHistoryUserId: '',
    trainingHistoryFilter: { level: '', passed: '' },
    showMissionBreakdown: false,
    adminQuery: { q: '', classGroup: '', role: '', status: '' },
    adminData: { items: [], classGroups: [], dbInfo: null },
    adminStatsData: null,
    overlayPrevFocus: null,
    subOverlayPrevFocus: null,
  };

  let bridge = null;
  let replayLockObserver = null;
  let debriefObserver = null;
  let reloadingForAccountChange = false;
  let dialogIdSeq = 0;

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeClientId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `rec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function formatDateTime(iso) {
    if (iso === null || iso === undefined || iso === '') return '—';
    const d =
      typeof iso === 'number'
        ? new Date(iso)
        : /^\d{10,13}$/.test(String(iso))
          ? new Date(Number(iso))
          : new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getCatalogSubjects() {
    try {
      const list = window.Train?.catalog?.();
      if (Array.isArray(list) && list.length) return list;
    } catch {
      // fallback below
    }
    return CANONICAL_SUBJECTS;
  }

  function getSubjectName(id, fallback = '') {
    if (!id) return fallback || '未命名科目';
    const hit = getCatalogSubjects().find((s) => s.id === id);
    if (hit?.name) return hit.name;
    return SUBJECT_NAME_MAP[id] || fallback || id;
  }

  function getLevelLabel(level) {
    return LEVEL_LABELS[level] || (level ? String(level) : 'L1 基础计算');
  }

  function getDiffLabel(diff) {
    return DIFF_LABELS[diff] || (diff ? String(diff) : '—');
  }

  function formatRecordTitle(r) {
    const subj = getSubjectName(r.scenarioType, r.scenarioName);
    const bodySuffix = r.bodyName ? ` / ${r.bodyName}` : '';
    return r.mode === 'lesson'
      ? `首课引导 第${r.lessonStage || 1}步 · ${subj}${bodySuffix}`
      : `${subj}${bodySuffix}`;
  }

  function formatRecordMeta(r) {
    return [
      'L1 基础计算',
      getDiffLabel(r.difficulty),
      CTRL_LABELS[r.controlMode] || r.controlMode || '',
      r.seed ? `题号 ${r.seed}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  function formatBurnsReadable(burns) {
    if (!Array.isArray(burns) || !burns.length) return ['无机动点火参数（自由漂移）'];
    const lines = [];
    burns.forEach((b, idx) => {
      if (!b || typeof b !== 'object') return;
      if (b.enabled === false) {
        lines.push(`第 ${idx + 1} 次机动：已停用`);
        return;
      }
      const timing =
        b.timingMode === 'custom' && Number.isFinite(Number(b.customTime))
          ? `T+${Math.round(Number(b.customTime))}s 时刻`
          : TIMING_LABELS[b.timingMode] || b.timingMode || '指定时机';
      const parts = [];
      const dvT = Number(b.dvT);
      const dvN = Number(b.dvN);
      const dvR = Number(b.dvR);
      if (Number.isFinite(dvT) && Math.abs(dvT) > 1e-6) {
        parts.push(dvT > 0 ? `沿飞行方向加速 ${dvT.toFixed(1)} m/s` : `逆飞行方向减速 ${Math.abs(dvT).toFixed(1)} m/s`);
      }
      if (Number.isFinite(dvN) && Math.abs(dvN) > 1e-6) {
        parts.push(`法向机动 ${dvN > 0 ? '+' : ''}${dvN.toFixed(1)} m/s`);
      }
      if (Number.isFinite(dvR) && Math.abs(dvR) > 1e-6) {
        parts.push(`径向机动 ${dvR > 0 ? '+' : ''}${dvR.toFixed(1)} m/s`);
      }
      if (Number.isFinite(Number(b.openKm))) parts.push(`开伞高度 ${Number(b.openKm).toFixed(1)} km`);
      if (Number.isFinite(Number(b.burnAlt))) parts.push(`主制动高度 ${Number(b.burnAlt).toFixed(1)} km`);
      if (Number.isFinite(Number(b.delay)) && Number(b.delay) !== 0) parts.push(`延迟 ${Number(b.delay).toFixed(1)} s`);
      if (Number.isFinite(Number(b.minutes))) parts.push(`交会时长 ${Number(b.minutes).toFixed(1)} min`);
      if (Number.isFinite(Number(b.speed))) parts.push(`逼近速度 ${Number(b.speed).toFixed(2)} m/s`);
      if (Number.isFinite(Number(b.trim)) && Number(b.trim) !== 0) parts.push(`微调 ${Number(b.trim).toFixed(2)}`);
      if (Number.isFinite(Number(b.offset)) && Number(b.offset) !== 0) {
        parts.push(`拍摄偏移 ${Number(b.offset) > 0 ? '+' : ''}${Number(b.offset).toFixed(1)} s`);
      }
      if (Number.isFinite(Number(b.turns)) && Number(b.turns) > 0) parts.push(`漂移 ${Number(b.turns)} 圈`);
      if (!parts.length) parts.push('零速度增量（0 m/s，保持原轨道）');
      lines.push(`第 ${idx + 1} 次（${timing}）：${parts.join('，')}`);
    });
    return lines.length ? lines : ['无有效机动参数'];
  }

  function hasActiveRecordFilters() {
    const q = store.recordsQuery;
    return Boolean(
      q.q ||
        q.userId ||
        q.classGroup ||
        q.mode ||
        q.scenarioType ||
        q.difficulty ||
        q.passed !== '' ||
        q.experiment !== '' ||
        q.dateFrom ||
        q.dateTo
    );
  }

  function clearUserSessionCaches() {
    Object.assign(store.recordsQuery, {
      q: '',
      userId: '',
      classGroup: '',
      mode: '',
      scenarioType: '',
      difficulty: '',
      passed: '',
      experiment: '',
      dateFrom: '',
      dateTo: '',
      page: 1,
      pageSize: 15,
    });
    store.recordsData = { items: [], total: 0, page: 1, pageSize: 15 };
    store.statsData = null;
    store.trainingHistoryData = null;
    store.trainingHistoryUserId = '';
    store.trainingHistoryFilter = { level: '', passed: '' };
    store.adminQuery = { q: '', classGroup: '', role: '', status: '' };
    store.adminData = { items: [], classGroups: [], dbInfo: null };
    store.adminStatsData = null;
    store.recordsSubTab = 'l1';
    store.replayReturnContext = null;
    store.lastArchivedFingerprint = null;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}秒`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    if (m < 60) return `${m}分${rem}秒`;
    const h = Math.floor(m / 60);
    return `${h}小时${m % 60}分`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function toast(msg) {
    if (bridge && typeof bridge.showToast === 'function') {
      bridge.showToast(msg);
    } else {
      console.log('[platform]', msg);
    }
  }

  async function apiFetch(url, options = {}) {
    const init = {
      method: options.method || 'GET',
      credentials: 'same-origin',
      headers: { ...(options.headers || {}) },
    };
    if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    const resp = await fetch(url, init);
    const text = await resp.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }
    if (!resp.ok) {
      const err = new Error(data?.error?.message || `请求失败 (${resp.status})`);
      err.status = resp.status;
      err.code = data?.error?.code || 'REQUEST_FAILED';
      err.payload = data?.error || {};
      throw err;
    }
    return data;
  }

  function computeRunFingerprint(payload) {
    return JSON.stringify({
      mode: payload.mode,
      lessonStage: payload.mode === 'lesson' ? payload.lessonStage : null,
      scenarioType: payload.scenarioType,
      difficulty: payload.difficulty,
      seed: payload.seed,
      bodyId: payload.bodyId || null,
      controlMode: payload.controlMode,
      burns: payload.burns,
      isExperiment: Boolean(payload.simResult?.experiment),
    });
  }

  function buildRecordPayloadFromEvent(payload) {
    const st = bridge.getState();
    const res = payload.simResult || {};
    const isExp = Boolean(res.experiment);
    const constraintsView = payload.constraintsView || {};
    const diagnosis = payload.diagnosis || null;
    const planningDurationSec = Math.max(0, Math.round((Date.now() - store.attemptStartedAt) / 1000));

    return {
      mode: payload.mode,
      lessonStage: payload.mode === 'lesson' ? (payload.lessonStage || 1) : null,
      scenarioType: payload.scenarioType,
      scenarioName: getSubjectName(payload.scenarioType, payload.scenarioName || payload.scenarioType),
      bodyId: payload.bodyId || null,
      bodyName: payload.bodyName || null,
      difficulty: payload.difficulty,
      seed: payload.seed,
      controlMode: payload.controlMode,
      holdAtGates: Boolean(payload.holdAtGates),
      burns: payload.burns || [],
      passed: Boolean(res.passed),
      score: isExp ? null : (typeof res.score === 'number' ? res.score : null),
      grade: isExp ? null : (res.grade || null),
      totalFuelUsed: typeof res.totalFuelUsed === 'number' ? res.totalFuelUsed : null,
      fuelBudget: typeof st.scenario?.fuelBudgetKg === 'number' ? st.scenario.fuelBudgetKg : null,
      totalDvMs: typeof res.totalDvMs === 'number' ? res.totalDvMs : null,
      simEndTime: typeof res.endTime === 'number' ? res.endTime : null,
      planningDurationSec,
      usedReferenceAnswer: Boolean(store.usedReferenceAnswer),
      usedPrincipleGuide: Boolean(store.usedPrincipleGuide),
      isExperiment: isExp,
      diagnosisTitle: diagnosis?.title || '',
      diagnosisSummary: diagnosis?.summary || diagnosis?.explanation || '',
      kernelVersion: bridge.KERNEL_VERSION || '2026.12.1',
      clientId: makeClientId(),
      resultSnapshot: {
        passed: Boolean(res.passed),
        score: isExp ? null : (typeof res.score === 'number' ? res.score : null),
        grade: isExp ? null : (res.grade || null),
        totalFuelUsed: typeof res.totalFuelUsed === 'number' ? res.totalFuelUsed : null,
        totalDvMs: typeof res.totalDvMs === 'number' ? res.totalDvMs : null,
        endTime: typeof res.endTime === 'number' ? res.endTime : null,
        experiment: isExp,
        outcomeCode: res.outcomeCode || null,
        constraints: (constraintsView.items || []).map((c) => ({
          key: c.key,
          label: c.label,
          targetText: c.targetText,
          actualText: c.actualText,
          passed: Boolean(c.passed),
        })),
        diagnosis,
      },
    };
  }

  function updateModalOpenFlag() {
    const hasOverlay = Boolean(
      document.getElementById('platformOverlay') ||
        document.getElementById('platformSubOverlay')
    );
    if (hasOverlay) {
      document.body.dataset.platformModal = 'open';
    } else {
      delete document.body.dataset.platformModal;
    }
  }

  function syncUrlReplayParam(recordId) {
    const url = new URL(window.location.href);
    if (recordId) {
      url.searchParams.set('replay', String(recordId));
    } else {
      url.searchParams.delete('replay');
    }
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }

  async function submitRecordIdempotent(payload) {
    if (!store.authenticated || !store.user || store.user.mustChangePassword) {
      const err = new Error('请先登录后再保存训练记录');
      err.code = 'UNAUTHORIZED';
      throw err;
    }
    if (!payload.clientId) payload.clientId = makeClientId();
    return apiFetch('/api/records', {
      method: 'POST',
      body: { ...payload, ownerId: store.user.id, clientId: payload.clientId },
    });
  }

  // ---------------------------------------------------------------------------
  // Cross-Tab Account Isolation & Header Mount
  // ---------------------------------------------------------------------------
  const authChanges = typeof BroadcastChannel === 'function' ? new BroadcastChannel('perigee-account') : null;

  function handleCrossTabAccountChange() {
    if (reloadingForAccountChange) return;
    reloadingForAccountChange = true;
    store.pendingGuestClaim = null;
    store.saveState = null;
    clearUserSessionCaches();
    closeSubOverlay();
    closeOverlay();
    if (store.activeReplayRecord) {
      try {
        exitReplayMode({ silent: true, skipRestoreRecords: true });
      } catch {
        // ignore during reload
      }
    }
    window.location.reload();
  }

  if (authChanges) authChanges.onmessage = handleCrossTabAccountChange;
  window.addEventListener('storage', (e) => {
    if (e.key === ACCOUNT_SYNC_KEY && e.newValue) handleCrossTabAccountChange();
  });

  function broadcastAccountChange(reason = 'changed') {
    try {
      authChanges?.postMessage({ reason, at: Date.now(), userId: store.user?.id || null });
    } catch {
      // ignore
    }
    try {
      localStorage.setItem(
        ACCOUNT_SYNC_KEY,
        JSON.stringify({ reason, at: Date.now(), nonce: Math.random().toString(36).slice(2) })
      );
    } catch {
      // ignore storage unavailable
    }
  }

  function openAgents(resume) {
    if (!store.authenticated || !store.user) {
      openAuthModal('login', '请使用教员账号登录后进入 Agent 评测中心');
      return;
    }
    if (store.user.role !== 'instructor') {
      toast('仅教员可访问 Agent 评测中心');
      return;
    }
    if (store.user.mustChangePassword) return openForcePasswordModal();
    if (!window.PerigeeAgents) return toast('评测模块未加载，请刷新页面');
    window.PerigeeAgents.open({
      mountOverlay,
      closeOverlay,
      apiFetch,
      escapeHtml,
      formatDateTime,
      user: store.user,
      resume: resume?.sessionId ? resume : null,
      play: enterReplayWithRecord,
    });
  }

  window.orbitAccount = () => store.user?.id;
  window.TrainPlatform = {
    login(mode = 'login', notice = '') {
      if (store.authenticated && store.user) {
        if (store.user.mustChangePassword) return openForcePasswordModal();
        return openManagementModal('profile');
      }
      return openAuthModal(mode, notice);
    },
    records() {
      return openManagementModal('records');
    },
    admin() {
      if (!store.authenticated || !store.user) {
        return openAuthModal('login', '请使用教员账号登录后进入教学管理');
      }
      if (store.user.role !== 'instructor') {
        toast('仅教员可访问教学管理');
        return openManagementModal('records');
      }
      return openManagementModal('admin');
    },
    agents(resume) {
      return openAgents(resume);
    },
    profile() {
      return openManagementModal('profile');
    },
  };

  function renderHeaderControls() {
    const activeAccount =
      store.authenticated && store.user && !store.user.mustChangePassword ? store.user : null;
    try {
      window.Train?.account?.(activeAccount);
    } catch (err) {
      console.error('[platform] Train.account failed:', err);
    }

    const utilities = document.querySelector('header .utilities');
    if (!utilities) return;
    let group = document.getElementById('platformHeaderGroup');
    if (!group) {
      group = document.createElement('div');
      group.id = 'platformHeaderGroup';
      group.className = 'pf-header-group';
      const guideBtn = document.getElementById('btnOpenGlossary');
      if (guideBtn) utilities.insertBefore(group, guideBtn);
      else utilities.appendChild(group);
    }

    if (!store.authenticated || !store.user) {
      const loginLabel = store.allowSelfRegister ? '登录 / 注册' : '账号登录';
      group.innerHTML = `
        <button type="button" id="pfBtnHeaderLogin" class="pf-btn pf-btn-primary">${loginLabel}</button>
      `;
      group.querySelector('#pfBtnHeaderLogin').onclick = () => openAuthModal('login');
      return;
    }

    const u = store.user;
    const initial = escapeHtml((u.displayName || u.username || '?').slice(0, 1).toUpperCase());
    const isInstr = u.role === 'instructor';
    const roleLabel = isInstr ? '教员' : '学员';
    const roleCls = isInstr ? 'instructor' : '';

    if (isInstr) {
      group.innerHTML = `
        <button type="button" id="pfBtnHeaderAdmin" class="pf-btn pf-btn-instructor">教学管理</button>
        <button type="button" class="pf-btn" data-agents>Agent 评测</button>
        <button type="button" id="pfBtnHeaderRecords" class="pf-btn pf-hide-sm">实训档案</button>
        <button type="button" id="pfBtnUserPill" class="pf-user-pill" title="打开个人中心与实训档案">
          <span class="pf-avatar">${initial}</span>
          <span class="pf-user-name">${escapeHtml(u.displayName)}</span>
          <span class="pf-role-tag ${roleCls}">${roleLabel}</span>
        </button>
      `;
      group.querySelector('#pfBtnHeaderAdmin').onclick = () => openManagementModal('admin');
      group.querySelector('[data-agents]').onclick = () => openAgents();
      group.querySelector('#pfBtnHeaderRecords').onclick = () => openManagementModal('records');
      group.querySelector('#pfBtnUserPill').onclick = () => openManagementModal('profile');
    } else {
      group.innerHTML = `
        <button type="button" id="pfBtnHeaderRecords" class="pf-btn">实训档案</button>
        <button type="button" id="pfBtnUserPill" class="pf-user-pill" title="打开个人中心与实训档案">
          <span class="pf-avatar">${initial}</span>
          <span class="pf-user-name">${escapeHtml(u.displayName)}</span>
          <span class="pf-role-tag ${roleCls}">${roleLabel}</span>
        </button>
      `;
      group.querySelector('#pfBtnHeaderRecords').onclick = () => openManagementModal('records');
      group.querySelector('#pfBtnUserPill').onclick = () => openManagementModal('profile');
    }
  }

  // ---------------------------------------------------------------------------
  // Replay Read-Only Lock & Banner
  // ---------------------------------------------------------------------------
  function applyReplayLockToNode(root, locked) {
    if (!root) return;
    root.querySelectorAll('input, select, textarea, button').forEach((el) => {
      if (locked) {
        if (!el.hasAttribute('data-pf-prev-disabled')) {
          el.setAttribute('data-pf-prev-disabled', el.disabled ? '1' : '0');
        }
        el.disabled = true;
      } else if (el.hasAttribute('data-pf-prev-disabled')) {
        const prev = el.getAttribute('data-pf-prev-disabled') === '1';
        el.removeAttribute('data-pf-prev-disabled');
        el.disabled = prev;
      }
    });
  }

  function applyReplayDomLock(locked) {
    const targets = [
      document.getElementById('stageMissionBar'),
      document.getElementById('consoleTopBar'),
      document.getElementById('consoleBay'),
    ];
    for (const t of targets) {
      applyReplayLockToNode(t, locked);
    }

    if (locked && !replayLockObserver) {
      replayLockObserver = new MutationObserver(() => {
        if (!store.activeReplayRecord) return;
        for (const t of targets) {
          applyReplayLockToNode(t, true);
        }
      });
      for (const t of targets) {
        if (t) replayLockObserver.observe(t, { childList: true, subtree: true });
      }
    } else if (!locked && replayLockObserver) {
      replayLockObserver.disconnect();
      replayLockObserver = null;
    }
  }

  function renderReplayBanner() {
    document.body.toggleAttribute('data-agent-replay', Boolean(store.activeReplayRecord?.agentReplay));
    let banner = document.getElementById('platformReplayBanner');
    if (!store.activeReplayRecord) {
      if (banner) banner.remove();
      return;
    }
    const r = store.activeReplayRecord;
    const stage = document.querySelector('main .stage');
    if (!stage) return;
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'platformReplayBanner';
      stage.insertBefore(banner, stage.firstChild);
    }

    const ownerText = `${r.displayName || r.username || '学员'}${r.classGroup ? `（${r.classGroup}）` : ''}`;
    const scoreText = r.isExperiment
      ? '物理实验模式'
      : `${r.passed ? '达标' : '未达标'}${r.score !== null && r.score !== undefined ? ` · ${r.score}分` : ''}${r.grade ? ` (${r.grade})` : ''}`;
    const statusCls = r.isExperiment ? '' : r.passed ? 'pass' : 'fail';
    const driftChip = store.activeReplayDrift
      ? `<span class="pf-banner-badge warn" title="当前物理内核重算结果与历史归档存在差异">内核版本已更新，历史成绩以归档为准</span>`
      : '';

    const displayTask = r.agentReplay
      ? `${r.scenarioName || ''}${r.bodyName ? ` / ${r.bodyName}` : ''}`
      : `${formatRecordTitle(r)} · ${formatRecordMeta(r)}`;

    banner.innerHTML = `
      <div class="pf-banner-left">
        <span class="pf-banner-badge">${r.agentReplay ? '评测回放' : '训练回放'} · 只读</span>
        <span class="pf-banner-badge ${statusCls}">${escapeHtml(scoreText)}</span>
        ${driftChip}
        <strong>${escapeHtml(ownerText)}</strong>
        <span class="pf-banner-meta">${escapeHtml(displayTask)} · ${escapeHtml(formatDateTime(r.createdAt))}</span>
      </div>
      <div class="pf-banner-actions">
        <button type="button" id="pfReplayRestart" class="pf-btn pf-btn-sm">重头播放</button>
        <button type="button" id="pfReplayDetail" class="pf-btn pf-btn-sm">复盘与评语</button>
        <button type="button" id="pfReplayCopyLink" class="pf-btn pf-btn-sm" title="复制回放直达链接（仅本人与教员登录后可查看）">复制链接</button>
        <button type="button" id="pfReplayFork" class="pf-btn pf-btn-sm pf-btn-primary">基于此方案重练</button>
        <button type="button" id="pfReplayExit" class="pf-btn pf-btn-sm pf-btn-danger">${store.replayReturnContext?.openRecords ? '退出并返回列表' : '退出回放'}</button>
      </div>
    `;

    banner.querySelector('#pfReplayRestart').onclick = () => bridge.restartReplay();
    if (r.agentReplay) {
      for (const key of ['Detail', 'CopyLink', 'Fork']) banner.querySelector('#pfReplay' + key).remove();
      const exit = banner.querySelector('#pfReplayExit');
      exit.textContent = '返回评测中心';
      exit.onclick = () => {
        exitReplayMode({ skipRestoreRecords: true });
        openAgents(r.resume);
      };
      return;
    }
    banner.querySelector('#pfReplayDetail').onclick = () => openRecordDetailModal(r.id);
    banner.querySelector('#pfReplayCopyLink').onclick = () => copyReplayLink(r.id);
    banner.querySelector('#pfReplayFork').onclick = () => forkReplayToTraining();
    banner.querySelector('#pfReplayExit').onclick = () => exitReplayMode();
  }

  function getActiveSaveNotice() {
    if (store.activeReplayRecord) return null;
    if (store.authenticated && store.user && !store.user.mustChangePassword && store.pendingGuestClaim) {
      return {
        kind: 'claim-confirm',
        payload: store.pendingGuestClaim,
        error: store.saveState?.status === 'failed' ? store.saveState.error : '',
      };
    }
    if ((!store.authenticated || !store.user) && store.pendingGuestClaim) {
      if (store.saveState?.dismissed) return null;
      return {
        kind: store.saveState?.status === 'expired' ? 'expired' : 'guest-unsaved',
        payload: store.pendingGuestClaim,
        error: store.saveState?.error || '',
      };
    }
    if (store.saveState && !store.saveState.dismissed) {
      return {
        kind: store.saveState.status,
        payload: store.saveState.payload,
        error: store.saveState.error || '',
        recordId: store.saveState.recordId || null,
      };
    }
    return null;
  }

  async function retryOrConfirmSave() {
    if (store.savingInFlight) return;
    const payload = store.pendingGuestClaim || store.saveState?.payload;
    if (!payload) return;
    if (!store.authenticated || !store.user) {
      const label = `${getSubjectName(payload.scenarioType, payload.scenarioName)} · 题号 ${payload.seed || ''}`;
      openAuthModal('login', `登录后将保存「${label}」到你的实训档案。`);
      return;
    }
    if (store.user.mustChangePassword) return openForcePasswordModal();

    store.savingInFlight = true;
    const fp = store.saveState?.fp || null;
    store.saveState = { status: 'saving', fp, payload, error: '', recordId: null, dismissed: false };
    renderGuestClaimBanner();
    try {
      const res = await submitRecordIdempotent(payload);
      if (fp) store.lastArchivedFingerprint = fp;
      store.pendingGuestClaim = null;
      store.saveState = {
        status: 'saved',
        fp,
        payload,
        error: '',
        recordId: res?.record?.id || null,
        dismissed: false,
      };
      toast('已保存本次训练记录到实训档案');
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        store.authenticated = false;
        store.user = null;
        store.pendingGuestClaim = payload;
        store.saveState = {
          status: 'expired',
          fp,
          payload,
          error: '登录状态已过期，重新登录后可直接保存（自动去重）',
          recordId: null,
          dismissed: false,
        };
        renderHeaderControls();
      } else {
        store.saveState = {
          status: 'failed',
          fp,
          payload,
          error: err.message || '网络异常，请稍后重试',
          recordId: null,
          dismissed: false,
        };
        toast(`保存失败：${err.message}`);
      }
    } finally {
      store.savingInFlight = false;
      renderGuestClaimBanner();
    }
  }

  function buildSaveBannerInner(notice) {
    const p = notice.payload || {};
    const taskName = `${getSubjectName(p.scenarioType, p.scenarioName)}${p.bodyName ? ` / ${p.bodyName}` : ''}`;
    const metaText = `${getDiffLabel(p.difficulty)}${p.seed ? ` · 题号 ${p.seed}` : ''}`;

    if (notice.kind === 'guest-unsaved') {
      const regHint = store.allowSelfRegister
        ? '切换下一题将清除本次暂存结果'
        : '无账号请联系教员开通 · 切换下一题将清除本次暂存';
      return {
        tone: 'warn',
        html: `
          <div class="pf-banner-left">
            <span class="pf-banner-badge warn">本次尚未保存</span>
            <span>「<strong>${escapeHtml(taskName)}</strong> · ${escapeHtml(metaText)}」尚未归档，${escapeHtml(regHint)}。</span>
          </div>
          <div class="pf-banner-actions">
            <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-pf-save-act="login">登录并保存</button>
            <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="dismiss-guest">暂不保存，继续</button>
          </div>
        `,
      };
    }
    if (notice.kind === 'claim-confirm') {
      const u = store.user;
      const errPart = notice.error ? `（上次失败：${escapeHtml(notice.error)}）` : '';
      return {
        tone: 'claim',
        html: `
          <div class="pf-banner-left">
            <span class="pf-banner-badge pass">待认领成绩</span>
            <span>即将以「<strong>${escapeHtml(u.displayName)}</strong>」身份保存「${escapeHtml(taskName)} · ${escapeHtml(metaText)}」${errPart}</span>
          </div>
          <div class="pf-banner-actions">
            <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-pf-save-act="confirm" ${store.savingInFlight ? 'disabled' : ''}>${store.savingInFlight ? '保存中…' : notice.error ? '重试保存' : '确认保存到我的档案'}</button>
            <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="drop-claim">放弃暂存</button>
          </div>
        `,
      };
    }
    if (notice.kind === 'saving') {
      return {
        tone: 'info',
        html: `
          <div class="pf-banner-left">
            <span class="pf-banner-badge">保存中</span>
            <span>正在将「${escapeHtml(taskName)} · ${escapeHtml(metaText)}」归档到实训档案…</span>
          </div>
        `,
      };
    }
    if (notice.kind === 'saved') {
      return {
        tone: 'pass',
        html: `
          <div class="pf-banner-left">
            <span class="pf-banner-badge pass">已保存</span>
            <span>「${escapeHtml(taskName)} · ${escapeHtml(metaText)}」已归档至实训档案。</span>
          </div>
          <div class="pf-banner-actions">
            ${notice.recordId ? `<button type="button" class="pf-btn pf-btn-sm" data-pf-save-act="detail" data-record-id="${notice.recordId}">查看复盘</button>` : ''}
            <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="open-records">实训档案</button>
            <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="dismiss">收起</button>
          </div>
        `,
      };
    }
    if (notice.kind === 'expired') {
      return {
        tone: 'fail',
        html: `
          <div class="pf-banner-left">
            <span class="pf-banner-badge fail">登录已过期</span>
            <span>「${escapeHtml(taskName)} · ${escapeHtml(metaText)}」尚未保存。${escapeHtml(notice.error || '重新登录后可直接保存，自动去重。')}</span>
          </div>
          <div class="pf-banner-actions">
            <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-pf-save-act="login">重新登录并保存</button>
            <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="dismiss-guest">暂不保存</button>
          </div>
        `,
      };
    }
    return {
      tone: 'fail',
      html: `
        <div class="pf-banner-left">
          <span class="pf-banner-badge fail">保存失败 · 待重试</span>
          <span>「${escapeHtml(taskName)} · ${escapeHtml(metaText)}」保存失败：${escapeHtml(notice.error || '网络异常')}（重试自动去重）</span>
        </div>
        <div class="pf-banner-actions">
          <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-pf-save-act="retry" ${store.savingInFlight ? 'disabled' : ''}>${store.savingInFlight ? '重试中…' : '重试保存'}</button>
          <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-pf-save-act="dismiss">稍后处理</button>
        </div>
      `,
    };
  }

  function wireSaveBannerActions(container) {
    if (!container) return;
    container.querySelectorAll('[data-pf-save-act]').forEach((btn) => {
      btn.onclick = () => {
        const act = btn.dataset.pfSaveAct;
        if (act === 'login') {
          const p = store.pendingGuestClaim || store.saveState?.payload;
          const label = p ? `${getSubjectName(p.scenarioType, p.scenarioName)} · 题号 ${p.seed || ''}` : '本次训练成绩';
          openAuthModal('login', `登录后即可将「${label}」归档到你的实训档案。`);
        } else if (act === 'confirm' || act === 'retry') {
          retryOrConfirmSave();
        } else if (act === 'drop-claim') {
          store.pendingGuestClaim = null;
          store.saveState = null;
          renderGuestClaimBanner();
        } else if (act === 'dismiss-guest') {
          if (store.saveState) store.saveState.dismissed = true;
          else store.saveState = { status: 'guest', payload: store.pendingGuestClaim, dismissed: true };
          renderGuestClaimBanner();
        } else if (act === 'dismiss') {
          if (store.saveState) store.saveState.dismissed = true;
          renderGuestClaimBanner();
        } else if (act === 'open-records') {
          openManagementModal('records');
        } else if (act === 'detail') {
          const rid = Number(btn.dataset.recordId);
          if (rid) openRecordDetailModal(rid);
        }
      };
    });
  }

  function renderDebriefSaveBar(notice) {
    const debrief = document.getElementById('debriefPanel');
    if (!debrief) return;
    let bar = debrief.querySelector('#pfDebriefSaveBar');
    if (!notice || debrief.classList.contains('hidden')) {
      if (bar) bar.remove();
      return;
    }
    const built = buildSaveBannerInner(notice);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'pfDebriefSaveBar';
      debrief.insertBefore(bar, debrief.firstChild);
    }
    bar.className = `pf-debrief-save-bar pf-tone-${built.tone}`;
    bar.innerHTML = built.html;
    wireSaveBannerActions(bar);
  }

  function renderGuestClaimBanner() {
    const notice = getActiveSaveNotice();
    let banner = document.getElementById('platformClaimBanner');
    const debrief = document.getElementById('debriefPanel');
    const debriefVisible = Boolean(debrief && !debrief.classList.contains('hidden'));
    const showTopBanner = Boolean(notice && !(notice.kind === 'saved' && debriefVisible));

    if (!showTopBanner) {
      if (banner) banner.remove();
    } else {
      const stage = document.querySelector('main .stage');
      if (stage) {
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'platformClaimBanner';
          stage.insertBefore(banner, stage.firstChild);
        }
        const built = buildSaveBannerInner(notice);
        banner.dataset.tone = built.tone;
        banner.innerHTML = built.html;
        wireSaveBannerActions(banner);
      }
    }
    renderDebriefSaveBar(notice);
  }

  async function copyReplayLink(recordId) {
    const url = `${window.location.origin}/?replay=${recordId}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast('已复制回放直达链接（仅本人与教员登录后可查看）');
        return;
      }
    } catch {
      // fallback below
    }
    window.prompt('请复制以下训练回放链接（仅本人与教员登录后可查看）：', url);
  }

  function enterReplayWithRecord(record, options = {}) {
    if (!bridge || !record) return;
    try {
      window.Train?.hideHome?.();
    } catch {
      // ignore
    }
    if (options.returnToRecords) {
      const bodyEl = document.getElementById('pfModalBody');
      store.replayReturnContext = {
        openRecords: true,
        tab: store.modalTab,
        scrollTop: bodyEl ? bodyEl.scrollTop : 0,
        recordId: record.id,
      };
    } else if (!store.activeReplayRecord && !options.preserveReturnContext) {
      store.replayReturnContext = null;
    }

    if (!store.activeReplayRecord) {
      store.preReplaySnapshot = bridge.captureWorkbenchSnapshot();
    }
    const res = bridge.enterReplay(record);
    if (!res || !res.ok) {
      toast(res?.error || '无法加载训练回放');
      return;
    }
    store.activeReplayRecord = record;
    store.activeReplayDrift = Boolean(res.drift);
    store.pendingGuestClaim = null;
    store.saveState = null;
    renderGuestClaimBanner();
    closeSubOverlay();
    closeOverlay();
    applyReplayDomLock(true);
    renderReplayBanner();
    syncUrlReplayParam(record.agentReplay ? null : record.id);
    if (res.drift) {
      toast('提示：物理内核版本已更新，历史成绩以归档为准');
    }
  }

  function exitReplayMode(options = {}) {
    if (!store.activeReplayRecord) return;
    const snap = store.preReplaySnapshot;
    const retCtx = store.replayReturnContext;
    const wasAgentReplay = Boolean(store.activeReplayRecord.agentReplay);
    store.activeReplayRecord = null;
    store.activeReplayDrift = false;
    store.preReplaySnapshot = null;
    store.replayReturnContext = null;
    applyReplayDomLock(false);
    renderReplayBanner();
    syncUrlReplayParam(null);
    bridge.exitReplay(snap);
    if (!options.silent) {
      toast('已退出训练回放，恢复原工作台现场');
    }
    if (!options.skipRestoreRecords && !wasAgentReplay && retCtx?.openRecords && store.authenticated) {
      openManagementModal(retCtx.tab || 'records').then(() => {
        const bodyEl = document.getElementById('pfModalBody');
        if (bodyEl && typeof retCtx.scrollTop === 'number') bodyEl.scrollTop = retCtx.scrollTop;
      });
    }
  }

  function forkReplayToTraining() {
    if (!store.activeReplayRecord) return;
    store.activeReplayRecord = null;
    store.activeReplayDrift = false;
    store.preReplaySnapshot = null;
    store.replayReturnContext = null;
    applyReplayDomLock(false);
    renderReplayBanner();
    syncUrlReplayParam(null);
    bridge.forkReplayToPlanning();
  }

  async function openReplayById(recordId, options = {}) {
    if (!store.authenticated) {
      store.pendingReplayId = recordId;
      openAuthModal('login', '请登录后查看该训练回放（仅本人与教员可查看）');
      return;
    }
    if (store.user?.mustChangePassword) {
      store.pendingReplayId = recordId;
      openForcePasswordModal();
      return;
    }
    try {
      try {
        window.Train?.hideHome?.();
      } catch {
        // ignore
      }
      const data = await apiFetch(`/api/records/${recordId}`);
      enterReplayWithRecord(data.record, options);
    } catch (err) {
      syncUrlReplayParam(null);
      toast(err.message || '无法查看该训练记录');
    }
  }

  // ---------------------------------------------------------------------------
  // Overlay / Dialog Helpers & Keyboard Focus Management
  // ---------------------------------------------------------------------------
  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
      if (el.closest('[hidden], .hidden')) return false;
      const st = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
      return el.offsetParent !== null || el.getClientRects().length > 0;
    });
  }

  function focusModalInitial(modalEl) {
    if (!modalEl) return;
    const run = () => {
      if (!modalEl.isConnected) return;
      const area = modalEl.querySelector('.pf-modal-body, form') || modalEl;
      const firstInput = getFocusableElements(area).find((el) =>
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
      );
      const target = firstInput || getFocusableElements(modalEl)[0] || modalEl;
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus?.();
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 0);
  }

  function restoreFocusElement(el) {
    if (!el || !el.isConnected || typeof el.focus !== 'function') return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  function decorateModalAccessibility(modalEl) {
    const titleEl = modalEl.querySelector('.pf-modal-title, .ag-brand-title');
    if (titleEl) {
      if (!titleEl.id) titleEl.id = `pfDialogTitle-${++dialogIdSeq}`;
      modalEl.setAttribute('aria-labelledby', titleEl.id);
    }
    modalEl.setAttribute('tabindex', '-1');
    modalEl.querySelectorAll('.pf-error').forEach((errEl) => {
      errEl.setAttribute('role', 'alert');
      errEl.setAttribute('aria-live', 'assertive');
    });
  }

  function showFormError(errBox, msg, fieldEl = null) {
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
    if (fieldEl && typeof fieldEl.focus === 'function') {
      fieldEl.setAttribute('aria-invalid', 'true');
      fieldEl.focus();
    }
  }

  function clearFormError(errBox, formEl = null) {
    if (errBox) {
      errBox.textContent = '';
      errBox.classList.add('hidden');
    }
    formEl?.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
  }

  function closeOverlay() {
    const el = document.getElementById('platformOverlay');
    if (el) el.remove();
    store.modalOpen = false;
    updateModalOpenFlag();
    const prev = store.overlayPrevFocus;
    store.overlayPrevFocus = null;
    if (!document.getElementById('platformSubOverlay')) restoreFocusElement(prev);
  }

  function closeSubOverlay() {
    const el = document.getElementById('platformSubOverlay');
    if (el) el.remove();
    updateModalOpenFlag();
    const prev = store.subOverlayPrevFocus;
    store.subOverlayPrevFocus = null;
    restoreFocusElement(prev);
  }

  function mountOverlay(html, { sizeClass = '', dismissible = true } = {}) {
    const existing = document.getElementById('platformOverlay');
    if (!existing && document.activeElement && document.activeElement !== document.body) {
      store.overlayPrevFocus = document.activeElement;
    }
    if (existing) existing.remove();
    if (bridge && bridge.getState().simStatus === 'running') {
      bridge.pauseSimulation();
    }
    const backdrop = document.createElement('div');
    backdrop.id = 'platformOverlay';
    backdrop.className = 'pf-overlay';
    backdrop.dataset.dismissible = dismissible ? 'true' : 'false';
    backdrop.innerHTML = `<div class="pf-modal ${sizeClass}" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissible) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeOverlay();
      });
    }
    document.body.appendChild(backdrop);
    const modalEl = backdrop.querySelector('.pf-modal');
    decorateModalAccessibility(modalEl);
    store.modalOpen = true;
    updateModalOpenFlag();
    focusModalInitial(modalEl);
    return backdrop;
  }

  function mountSubOverlay(html, { sizeClass = 'pf-modal-md', dismissible = true } = {}) {
    const existing = document.getElementById('platformSubOverlay');
    if (!existing && document.activeElement && document.activeElement !== document.body) {
      store.subOverlayPrevFocus = document.activeElement;
    }
    if (existing) existing.remove();
    const backdrop = document.createElement('div');
    backdrop.id = 'platformSubOverlay';
    backdrop.className = 'pf-suboverlay';
    backdrop.dataset.dismissible = dismissible ? 'true' : 'false';
    backdrop.innerHTML = `<div class="pf-modal ${sizeClass}" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissible) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeSubOverlay();
      });
    }
    document.body.appendChild(backdrop);
    const modalEl = backdrop.querySelector('.pf-modal');
    decorateModalAccessibility(modalEl);
    updateModalOpenFlag();
    focusModalInitial(modalEl);
    return backdrop;
  }

  function handleDialogKeydown(e) {
    const subOverlay = document.getElementById('platformSubOverlay');
    const mainOverlay = document.getElementById('platformOverlay');
    if (!subOverlay && !mainOverlay) return;
    const nativeDialog = mainOverlay?.querySelector('dialog[open]');

    if (e.key === 'Escape') {
      if (nativeDialog) return;
      if (subOverlay) {
        if (subOverlay.dataset.dismissible !== 'false') {
          e.preventDefault();
          e.stopPropagation();
          closeSubOverlay();
        }
      } else if (mainOverlay && mainOverlay.dataset.dismissible !== 'false' && !store.user?.mustChangePassword) {
        e.preventDefault();
        e.stopPropagation();
        closeOverlay();
      }
      return;
    }

    if (e.key === 'Tab') {
      const container =
        subOverlay?.querySelector('.pf-modal') ||
        nativeDialog ||
        mainOverlay?.querySelector('.pf-modal');
      if (!container) return;
      const focusables = getFocusableElements(container);
      if (!focusables.length) {
        e.preventDefault();
        container.focus?.();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const cur = document.activeElement;
      const inside = container.contains(cur);
      if (e.shiftKey) {
        if (!inside || cur === first || cur === container) {
          e.preventDefault();
          last.focus();
        }
      } else if (!inside || cur === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Auth & Force Password Modals
  // ---------------------------------------------------------------------------
  function openAuthModal(initialMode = 'login', notice = '') {
    let mode = initialMode === 'register' && store.allowSelfRegister ? 'register' : 'login';

    function render() {
      const regTab = store.allowSelfRegister
        ? `<button type="button" class="pf-tab-btn" data-auth-tab="register" aria-selected="${mode === 'register'}">学员注册</button>`
        : '';
      const noticeHtml = notice ? `<div class="pf-info-box">${escapeHtml(notice)}</div>` : '';
      const closedHint =
        !store.allowSelfRegister && mode === 'login'
          ? `<div class="pf-info-box">当前已关闭自助注册，账号由教员统一创建与下发。如需开通账号或忘记密码，请联系授课教员在「教学管理」中办理。</div>`
          : '';

      const formHtml =
        mode === 'login'
          ? `
          <form id="pfAuthForm" class="pf-form-grid">
            <div class="pf-field pf-full">
              <label for="pfLoginUser">登录账号</label>
              <input id="pfLoginUser" class="pf-input" name="username" required autocomplete="username" placeholder="请输入账号（如 admin 或学号）" />
            </div>
            <div class="pf-field pf-full">
              <label for="pfLoginPass">登录密码</label>
              <input id="pfLoginPass" class="pf-input" type="password" name="password" required autocomplete="current-password" placeholder="请输入密码" />
            </div>
            <div id="pfAuthError" class="pf-error pf-full hidden"></div>
            <div class="pf-full" style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
              <button type="button" id="pfAuthCancel" class="pf-btn pf-btn-ghost">暂不登录</button>
              <button type="submit" class="pf-btn pf-btn-primary">立即登录</button>
            </div>
          </form>
        `
          : `
          <form id="pfAuthForm" class="pf-form-grid">
            <div class="pf-field">
              <label for="pfRegUser">登录账号 *</label>
              <input id="pfRegUser" class="pf-input" name="username" required autocomplete="username" placeholder="3-32位字母/数字/._-" />
            </div>
            <div class="pf-field">
              <label for="pfRegName">姓名 *</label>
              <input id="pfRegName" class="pf-input" name="displayName" required placeholder="真实姓名或昵称" />
            </div>
            <div class="pf-field">
              <label for="pfRegClass">班级 / 分组</label>
              <input id="pfRegClass" class="pf-input" name="classGroup" placeholder="例如：轨道力学2401班" />
            </div>
            <div class="pf-field">
              <label for="pfRegNo">学号 / 编号</label>
              <input id="pfRegNo" class="pf-input" name="studentNo" placeholder="选填" />
            </div>
            <div class="pf-field pf-full">
              <label for="pfRegPass">登录密码 *（至少 6 位）</label>
              <input id="pfRegPass" class="pf-input" type="password" name="password" required minlength="6" autocomplete="new-password" />
            </div>
            <div id="pfAuthError" class="pf-error pf-full hidden"></div>
            <div class="pf-full" style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
              <button type="button" id="pfAuthCancel" class="pf-btn pf-btn-ghost">取消</button>
              <button type="submit" class="pf-btn pf-btn-primary">注册并登录</button>
            </div>
          </form>
        `;

      const overlay = mountOverlay(
        `
        <div class="pf-modal-head">
          <div class="pf-modal-title">近地点 · 实训账号认证</div>
          <button type="button" id="pfAuthClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
        </div>
        <div class="pf-modal-tabs">
          <button type="button" class="pf-tab-btn" data-auth-tab="login" aria-selected="${mode === 'login'}">账号登录</button>
          ${regTab}
        </div>
        <div class="pf-modal-body">
          ${noticeHtml}
          ${closedHint}
          ${formHtml}
        </div>
      `,
        { sizeClass: 'pf-modal-sm' }
      );

      overlay.querySelector('#pfAuthClose').onclick = closeOverlay;
      overlay.querySelector('#pfAuthCancel').onclick = closeOverlay;
      overlay.querySelectorAll('[data-auth-tab]').forEach((btn) => {
        btn.onclick = () => {
          mode = btn.dataset.authTab;
          render();
        };
      });

      const form = overlay.querySelector('#pfAuthForm');
      const errBox = overlay.querySelector('#pfAuthError');
      form.onsubmit = async (e) => {
        e.preventDefault();
        clearFormError(errBox, form);
        const fd = new FormData(form);
        const body = Object.fromEntries(fd.entries());
        const uInput = form.querySelector('[name="username"]');
        const pInput = form.querySelector('[name="password"]');
        if (!String(body.username || '').trim()) {
          return showFormError(errBox, '请输入登录账号', uInput);
        }
        if (mode === 'register' && !String(body.displayName || '').trim()) {
          return showFormError(errBox, '请输入姓名', form.querySelector('[name="displayName"]'));
        }
        if (String(body.password || '').length < (mode === 'register' ? 6 : 1)) {
          return showFormError(errBox, mode === 'register' ? '登录密码至少需要 6 位' : '请输入登录密码', pInput);
        }
        try {
          const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
          const res = await apiFetch(endpoint, { method: 'POST', body });
          clearUserSessionCaches();
          store.authenticated = true;
          store.user = res.user;
          if (store.saveState?.status === 'expired') store.saveState.dismissed = false;
          broadcastAccountChange(mode);
          closeOverlay();
          renderHeaderControls();
          toast(`欢迎回来，${res.user.displayName}`);

          if (res.user.mustChangePassword) {
            openForcePasswordModal();
            return;
          }
          await handlePostLoginActions();
        } catch (err) {
          showFormError(errBox, err.message, pInput);
        }
      };
    }

    render();
  }

  async function handlePostLoginActions() {
    renderGuestClaimBanner();
    if (store.pendingReplayId) {
      const id = store.pendingReplayId;
      store.pendingReplayId = null;
      await openReplayById(id);
    }
  }

  function openForcePasswordModal() {
    const overlay = mountOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">首次登录 / 重置密码修改</div>
      </div>
      <div class="pf-modal-body">
        <div class="pf-info-box">当前账号处于初始或重置密码状态，请先设置新密码（至少 6 位）后继续使用实训档案与管理功能。</div>
        <form id="pfForcePwForm" class="pf-form-grid">
          <div class="pf-field pf-full">
            <label for="pfForceCurr">当前密码</label>
            <input id="pfForceCurr" class="pf-input" type="password" name="currentPassword" required autocomplete="current-password" />
          </div>
          <div class="pf-field">
            <label for="pfForceNew">新密码（至少 6 位）</label>
            <input id="pfForceNew" class="pf-input" type="password" name="newPassword" required minlength="6" autocomplete="new-password" />
          </div>
          <div class="pf-field">
            <label for="pfForceConf">确认新密码</label>
            <input id="pfForceConf" class="pf-input" type="password" name="confirmPassword" required minlength="6" autocomplete="new-password" />
          </div>
          <div id="pfForceErr" class="pf-error pf-full hidden"></div>
          <div class="pf-full" style="display:flex;justify-content:space-between;gap:8px;">
            <button type="button" id="pfForceLogout" class="pf-btn pf-btn-ghost">退出登录</button>
            <button type="submit" class="pf-btn pf-btn-primary">保存新密码并进入</button>
          </div>
        </form>
      </div>
    `,
      { sizeClass: 'pf-modal-sm', dismissible: false }
    );

    overlay.querySelector('#pfForceLogout').onclick = async () => {
      await logoutUser();
    };
    const form = overlay.querySelector('#pfForcePwForm');
    const errBox = overlay.querySelector('#pfForceErr');
    form.onsubmit = async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      const fd = new FormData(form);
      const currentPassword = String(fd.get('currentPassword') || '');
      const newPassword = String(fd.get('newPassword') || '');
      const confirmPassword = String(fd.get('confirmPassword') || '');
      if (newPassword !== confirmPassword) {
        errBox.textContent = '两次输入的新密码不一致';
        errBox.classList.remove('hidden');
        return;
      }
      try {
        const res = await apiFetch('/api/auth/change-password', {
          method: 'POST',
          body: { currentPassword, newPassword },
        });
        store.user = res.user;
        broadcastAccountChange('password-changed');
        closeOverlay();
        renderHeaderControls();
        toast('密码修改成功');
        await handlePostLoginActions();
      } catch (err) {
        showFormError(errBox, err.message, form.querySelector('#pfForceCurr'));
      }
    };
  }

  async function logoutUser() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    store.authenticated = false;
    store.user = null;
    store.pendingGuestClaim = null;
    store.saveState = null;
    clearUserSessionCaches();
    if (store.activeReplayRecord) {
      exitReplayMode({ silent: true, skipRestoreRecords: true });
    }
    closeSubOverlay();
    closeOverlay();
    renderHeaderControls();
    renderGuestClaimBanner();
    broadcastAccountChange('logout');
    toast('已退出登录');
  }

  // ---------------------------------------------------------------------------
  // Management Center Modal
  // ---------------------------------------------------------------------------
  async function openManagementModal(defaultTab = 'records') {
    if (!store.authenticated || !store.user) {
      openAuthModal('login');
      return;
    }
    if (store.user.mustChangePassword) {
      openForcePasswordModal();
      return;
    }
    store.modalTab =
      defaultTab === 'admin' && store.user.role !== 'instructor' ? 'records' : defaultTab;

    renderManagementShell();
    await loadActiveTabData();
  }

  function renderManagementShell() {
    const isInstr = store.user.role === 'instructor';
    const tabsHtml = isInstr
      ? `
        <button type="button" class="pf-tab-btn" data-pf-tab="admin" aria-selected="${store.modalTab === 'admin'}">教学管理</button>
        <button type="button" class="pf-tab-btn" data-pf-tab="records" aria-selected="${store.modalTab === 'records'}">实训档案</button>
        <button type="button" class="pf-tab-btn" data-pf-tab="profile" aria-selected="${store.modalTab === 'profile'}">个人中心</button>
        <button type="button" class="pf-tab-btn" data-agents>Agent 评测</button>
      `
      : `
        <button type="button" class="pf-tab-btn" data-pf-tab="records" aria-selected="${store.modalTab === 'records'}">实训档案</button>
        <button type="button" class="pf-tab-btn" data-pf-tab="profile" aria-selected="${store.modalTab === 'profile'}">个人中心</button>
      `;
    const titleText =
      isInstr && store.modalTab === 'admin'
        ? '近地点 · 教学管理中心'
        : '近地点 · 实训档案与个人中心';

    const overlay = mountOverlay(`
      <div class="pf-modal-head">
        <div class="pf-modal-title">
          <span id="pfShellTitleText">${titleText}</span>
          <span class="pf-role-tag ${isInstr ? 'instructor' : ''}">${isInstr ? '教员' : '学员'} · ${escapeHtml(store.user.displayName)}</span>
        </div>
        <button type="button" id="pfModalClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-tabs" role="tablist">${tabsHtml}</div>
      <div id="pfModalBody" class="pf-modal-body">
        <div class="pf-info-box">正在加载数据…</div>
      </div>
    `);

    if (isInstr) overlay.querySelector('[data-agents]').onclick = () => openAgents();
    overlay.querySelector('#pfModalClose').onclick = closeOverlay;
    overlay.querySelectorAll('[data-pf-tab]').forEach((btn) => {
      btn.onclick = async () => {
        store.modalTab = btn.dataset.pfTab;
        const tEl = overlay.querySelector('#pfShellTitleText');
        if (tEl) {
          tEl.textContent =
            isInstr && store.modalTab === 'admin'
              ? '近地点 · 教学管理中心'
              : '近地点 · 实训档案与个人中心';
        }
        overlay.querySelectorAll('[data-pf-tab]').forEach((b) => {
          b.setAttribute('aria-selected', String(b.dataset.pfTab === store.modalTab));
        });
        await loadActiveTabData();
      };
    });
  }

  async function loadActiveTabData() {
    const bodyEl = document.getElementById('pfModalBody');
    if (!bodyEl) return;
    bodyEl.innerHTML = `<div class="pf-info-box">正在加载…</div>`;
    try {
      if (store.modalTab === 'records') {
        await fetchAndRenderRecordsTab(bodyEl);
      } else if (store.modalTab === 'profile') {
        await fetchAndRenderProfileTab(bodyEl);
      } else if (store.modalTab === 'admin' && store.user.role === 'instructor') {
        await fetchAndRenderAdminTab(bodyEl);
      }
    } catch (err) {
      if (err.code === 'PASSWORD_CHANGE_REQUIRED') {
        openForcePasswordModal();
        return;
      }
      bodyEl.innerHTML = `<div class="pf-error">${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------------------------------------------------------------------------
  // Tab 1: Training Records & Stats
  // ---------------------------------------------------------------------------
  function buildRecordsQueryString(includePaging = true) {
    const q = store.recordsQuery;
    const sp = new URLSearchParams();
    if (q.q) sp.set('q', q.q);
    if (q.userId) sp.set('userId', q.userId);
    if (q.classGroup) sp.set('classGroup', q.classGroup);
    if (q.mode) sp.set('mode', q.mode);
    if (q.scenarioType) sp.set('scenarioType', q.scenarioType);
    if (q.difficulty) sp.set('difficulty', q.difficulty);
    if (q.passed !== '') sp.set('passed', q.passed);
    if (q.experiment !== '') sp.set('experiment', q.experiment);
    if (q.dateFrom) sp.set('dateFrom', q.dateFrom);
    if (q.dateTo) sp.set('dateTo', q.dateTo);
    if (includePaging) {
      sp.set('page', String(q.page));
      sp.set('pageSize', String(q.pageSize));
    }
    return sp.toString();
  }

  function renderRecordsSubNav() {
    return `
      <div class="pf-subnav" role="tablist" aria-label="档案分类">
        <button type="button" class="pf-subnav-btn" data-rec-sub="l1" aria-selected="${store.recordsSubTab === 'l1'}">L1 基础计算记录</button>
        <button type="button" class="pf-subnav-btn" data-rec-sub="history" aria-selected="${store.recordsSubTab === 'history'}">L2/L3 规划与月面巡视历史</button>
      </div>
    `;
  }

  function wireRecordsSubNav(bodyEl) {
    bodyEl.querySelectorAll('[data-rec-sub]').forEach((btn) => {
      btn.onclick = async () => {
        store.recordsSubTab = btn.dataset.recSub;
        await fetchAndRenderRecordsTab(bodyEl);
      };
    });
  }

  async function fetchAndRenderTrainingHistoryView(bodyEl) {
    const isInstr = store.user.role === 'instructor';
    if (isInstr && !(store.adminData?.items || []).length) {
      try {
        store.adminData = await apiFetch('/api/admin/users');
      } catch {
        // continue gracefully
      }
    }
    const users = store.adminData?.items || [];
    let targetUserId = isInstr
      ? store.trainingHistoryUserId || store.recordsQuery.userId || ''
      : String(store.user.id);
    if (isInstr && !targetUserId) {
      const first = users.find((u) => u.role === 'learner') || users[0];
      if (first) targetUserId = String(first.id);
    }
    store.trainingHistoryUserId = targetUserId;

    let records = [];
    let loadErr = '';
    if (targetUserId) {
      try {
        const res = await apiFetch(`/api/training/history?userId=${encodeURIComponent(String(targetUserId))}`);
        records = Array.isArray(res?.records) ? res.records : [];
      } catch (err) {
        loadErr = err.message || '暂无法读取 L2/L3 与巡视实训历史';
      }
    }
    store.trainingHistoryData = records;

    const targetUserObj = isInstr
      ? users.find((u) => String(u.id) === String(targetUserId))
      : store.user;
    const hf = store.trainingHistoryFilter;
    const filtered = records.filter((r) => {
      if (hf.level) {
        if (hf.level === 'rover' && !['practice', 'remote'].includes(r.level) && r.id !== 'rover') return false;
        if (hf.level !== 'rover' && r.level !== hf.level) return false;
      }
      if (hf.passed === '1' && !r.passed) return false;
      if (hf.passed === '0' && r.passed) return false;
      return true;
    });

    const userSelectHtml = isInstr
      ? `
        <select id="pfHistUser" class="pf-select" aria-label="选择学员">
          <option value="">请选择学员</option>
          ${users
            .map(
              (u) =>
                `<option value="${u.id}" ${String(targetUserId) === String(u.id) ? 'selected' : ''}>${escapeHtml(u.displayName)} (${escapeHtml(u.username)})${u.classGroup ? ` · ${escapeHtml(u.classGroup)}` : ''}</option>`
            )
            .join('')}
        </select>
        ${targetUserObj ? `<button type="button" id="pfHistOpenProgress" class="pf-btn pf-btn-sm">18 科目学习进度</button>` : ''}
      `
      : '';

    const rowsHtml = filtered.length
      ? filtered
          .map((r) => {
            const subj = getSubjectName(r.id, r.title);
            const scoreStr = typeof r.score === 'number' && Number.isFinite(r.score) ? ` · ${r.score.toFixed(1)}分` : '';
            const statusChip = r.passed
              ? `<span class="pf-chip pass">达标${escapeHtml(scoreStr)}</span>`
              : `<span class="pf-chip fail">未达标${escapeHtml(scoreStr)}</span>`;
            return `
              <tr>
                <td>${escapeHtml(formatDateTime(r.updatedAt))}</td>
                <td>
                  <div><strong>${escapeHtml(r.title || subj)}</strong></div>
                  <div class="pf-kpi-sub">${escapeHtml(subj)} · ${escapeHtml(getLevelLabel(r.level))} · ${escapeHtml(getDiffLabel(r.difficulty))}</div>
                </td>
                <td>${statusChip}</td>
                <td class="pf-wrap-cell">${escapeHtml(r.summary || '—')}</td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="4" class="pf-empty-cell">${
          loadErr
            ? escapeHtml(loadErr)
            : records.length
              ? '当前筛选条件下暂无匹配记录'
              : '暂无 L2/L3 规划或月面巡视人工实训历史'
        }</td></tr>`;

    bodyEl.innerHTML = `
      ${renderRecordsSubNav()}
      <div class="pf-card">
        <div class="pf-card-head">
          <div>
            <div class="pf-card-title">L2 / L3 规划与月面巡视人工实训历史${targetUserObj ? ` · ${escapeHtml(targetUserObj.displayName)}` : ''}</div>
            <div class="pf-kpi-sub">展示轨道综合规划（L2）、自主决策（L3）及月面巡视器（自由练习 / 受限遥操作）的已结算人工实训记录。</div>
          </div>
          <div class="pf-actions">${userSelectHtml}</div>
        </div>
        <div class="pf-filters">
          <select id="pfHistLevel" class="pf-select" aria-label="筛选层级">
            <option value="">全部层级 / 模式</option>
            <option value="L2" ${hf.level === 'L2' ? 'selected' : ''}>L2 综合规划</option>
            <option value="L3" ${hf.level === 'L3' ? 'selected' : ''}>L3 自主决策</option>
            <option value="rover" ${hf.level === 'rover' ? 'selected' : ''}>月面巡视</option>
          </select>
          <select id="pfHistPassed" class="pf-select" aria-label="筛选结果">
            <option value="">全部结果</option>
            <option value="1" ${hf.passed === '1' ? 'selected' : ''}>达标</option>
            <option value="0" ${hf.passed === '0' ? 'selected' : ''}>未达标</option>
          </select>
          ${hf.level || hf.passed ? `<button type="button" id="pfHistClear" class="pf-btn pf-btn-sm pf-btn-ghost">清除筛选</button>` : ''}
          <span class="pf-kpi-sub" style="margin-left:auto;">共 ${filtered.length} 条记录</span>
        </div>
        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead><tr><th>结算时间</th><th>实训科目与层级</th><th>结果</th><th>任务摘要</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    wireRecordsSubNav(bodyEl);
    const histUser = bodyEl.querySelector('#pfHistUser');
    if (histUser) {
      histUser.onchange = async () => {
        store.trainingHistoryUserId = histUser.value;
        await fetchAndRenderTrainingHistoryView(bodyEl);
      };
    }
    const openProgBtn = bodyEl.querySelector('#pfHistOpenProgress');
    if (openProgBtn && targetUserObj) openProgBtn.onclick = () => openStudentProgressModal(targetUserObj);
    bodyEl.querySelector('#pfHistLevel').onchange = async (e) => {
      store.trainingHistoryFilter.level = e.target.value;
      await fetchAndRenderTrainingHistoryView(bodyEl);
    };
    bodyEl.querySelector('#pfHistPassed').onchange = async (e) => {
      store.trainingHistoryFilter.passed = e.target.value;
      await fetchAndRenderTrainingHistoryView(bodyEl);
    };
    const clearBtn = bodyEl.querySelector('#pfHistClear');
    if (clearBtn) {
      clearBtn.onclick = async () => {
        store.trainingHistoryFilter = { level: '', passed: '' };
        await fetchAndRenderTrainingHistoryView(bodyEl);
      };
    }
  }

  async function fetchAndRenderRecordsTab(bodyEl) {
    const isInstr = store.user.role === 'instructor';
    if (store.recordsSubTab === 'history') {
      await fetchAndRenderTrainingHistoryView(bodyEl);
      return;
    }

    const q = store.recordsQuery;
    const statsParams = new URLSearchParams();
    if (isInstr && q.userId) statsParams.set('userId', q.userId);
    if (isInstr && q.classGroup) statsParams.set('classGroup', q.classGroup);

    const requests = [
      apiFetch(`/api/records?${buildRecordsQueryString(true)}`),
      apiFetch(`/api/stats/summary?${statsParams.toString()}`),
    ];
    if (isInstr) requests.push(apiFetch('/api/admin/users'));
    const [recordsRes, statsRes, usersRes] = await Promise.all(requests);
    store.recordsData = recordsRes;
    store.statsData = statsRes;
    if (usersRes) store.adminData = usersRes;

    renderRecordsTabContent(bodyEl);
  }

  function renderRecordsTabContent(bodyEl) {
    const isInstr = store.user.role === 'instructor';
    const s = store.statsData || {};
    const q = store.recordsQuery;
    const cat = bridge?.getCatalog?.() || { scenarios: {} };
    const scenarioOptions = Object.entries(cat.scenarios || {})
      .map(
        ([k, meta]) =>
          `<option value="${escapeHtml(k)}" ${q.scenarioType === k ? 'selected' : ''}>${escapeHtml(getSubjectName(k, meta.name))}</option>`
      )
      .join('');

    const selectedStudentObj =
      isInstr && q.userId
        ? (store.adminData?.items || []).find((u) => String(u.id) === String(q.userId))
        : null;

    let instrFilters = '';
    if (isInstr) {
      const classes = store.adminData?.classGroups || [];
      const users = store.adminData?.items || [];
      instrFilters = `
        <select id="pfRecClass" class="pf-select" aria-label="筛选班级">
          <option value="">全部班级</option>
          <option value="__NONE__" ${q.classGroup === '__NONE__' ? 'selected' : ''}>未分班</option>
          ${classes.map((c) => `<option value="${escapeHtml(c)}" ${q.classGroup === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
        <select id="pfRecUser" class="pf-select" aria-label="筛选学员">
          <option value="">全部学员</option>
          ${users.map((u) => `<option value="${u.id}" ${String(q.userId) === String(u.id) ? 'selected' : ''}>${escapeHtml(u.displayName)} (${escapeHtml(u.username)})</option>`).join('')}
        </select>
      `;
    }

    const passRateText = s.passRate !== null && s.passRate !== undefined ? `${s.passRate}%` : '—';
    const avgScoreText = s.avgScore !== null && s.avgScore !== undefined ? `${s.avgScore}` : '—';
    const items = store.recordsData?.items || [];
    const total = store.recordsData?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / q.pageSize));
    const filteredActive = hasActiveRecordFilters();

    let learnerSpotlightHtml = '';
    if (!isInstr && !filteredActive && q.page === 1 && items.length > 0) {
      const latest = items[0];
      const latestStatus = latest.isExperiment
        ? '物理实验模式'
        : latest.passed
          ? `达标${latest.score !== null ? ` · ${latest.score}分` : ''}`
          : `未达标${latest.score !== null ? ` · ${latest.score}分` : ''}`;
      const latestCommented = items.find((r) => r.instructorComment && r.instructorComment.trim());
      learnerSpotlightHtml = `
        <div class="pf-spotlight-grid">
          <div class="pf-spotlight-card pf-spotlight-primary">
            <div class="pf-spotlight-eyebrow">最近一次 · 去复盘</div>
            <div class="pf-spotlight-title">${escapeHtml(formatRecordTitle(latest))}</div>
            <div class="pf-kpi-sub">${escapeHtml(formatRecordMeta(latest))} · ${escapeHtml(latestStatus)} · ${escapeHtml(formatDateTime(latest.createdAt))}</div>
            <div class="pf-actions" style="margin-top:6px;">
              <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-rec-detail="${latest.id}">去复盘</button>
              <button type="button" class="pf-btn pf-btn-sm" data-rec-replay="${latest.id}">三维回放</button>
            </div>
          </div>
          <div class="pf-spotlight-card ${latestCommented ? 'pf-spotlight-comment' : ''}">
            <div class="pf-spotlight-eyebrow">${latestCommented ? '有新评语' : '教员评语'}</div>
            ${
              latestCommented
                ? `<div class="pf-spotlight-title">${escapeHtml(formatRecordTitle(latestCommented))}</div>
                   <div class="pf-spotlight-quote">“${escapeHtml(latestCommented.instructorComment.slice(0, 68))}${latestCommented.instructorComment.length > 68 ? '…' : ''}”</div>
                   <div class="pf-actions" style="margin-top:6px;"><button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-rec-detail="${latestCommented.id}">查看评语</button></div>`
                : `<div class="pf-kpi-sub" style="margin-top:4px;">教员撰写评语后将在此优先提醒，方便随时复盘改进。</div>`
            }
          </div>
        </div>
      `;
    }

    const missionGridHtml = (s.byScenario || []).length
      ? (s.byScenario || [])
          .map(
            (m) => `
          <div class="pf-mission-stat">
            <strong>${escapeHtml(getSubjectName(m.scenarioType, m.scenarioName))}</strong>
            <span class="pf-kpi-sub">训练 ${m.attempts} 次 · 常规达标 ${m.passed}/${m.scoredAttempts} (${m.passRate !== null ? m.passRate + '%' : '—'})</span>
            <span class="pf-kpi-sub">最高分 ${m.bestScore !== null ? m.bestScore : '—'}</span>
          </div>`
          )
          .join('')
      : `<div class="pf-kpi-sub">暂无分科目统计数据</div>`;

    let rowsHtml = '';
    if (items.length) {
      rowsHtml = items
        .map((r) => {
          const statusChip = r.isExperiment
            ? `<span class="pf-chip exp">实验模式</span>`
            : r.passed
              ? `<span class="pf-chip pass">达标${r.score !== null ? ` · ${r.score}分` : ''}${r.grade ? ` (${escapeHtml(r.grade)})` : ''}</span>`
              : `<span class="pf-chip fail">未达标${r.score !== null ? ` · ${r.score}分` : ''}</span>`;
          const auxFlags = [
            r.usedReferenceAnswer ? '<span class="pf-chip warn">参考答案</span>' : '',
            r.usedPrincipleGuide ? '<span class="pf-chip">原理引导</span>' : '',
            r.instructorComment ? '<span class="pf-chip pass">有评语</span>' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const ownerCell = isInstr
            ? `<td><div><strong>${escapeHtml(r.displayName)}</strong></div><div class="pf-kpi-sub">${escapeHtml(r.username)}${r.classGroup ? ` · ${escapeHtml(r.classGroup)}` : ''}</div></td>`
            : '';
          const deleteBtn = isInstr
            ? `<button type="button" class="pf-btn pf-btn-sm pf-btn-danger" data-rec-del="${r.id}">删除</button>`
            : '';

          return `
            <tr>
              <td>${escapeHtml(formatDateTime(r.createdAt))}</td>
              ${ownerCell}
              <td>
                <div><strong>${escapeHtml(formatRecordTitle(r))}</strong></div>
                <div class="pf-kpi-sub">${escapeHtml(formatRecordMeta(r))}</div>
              </td>
              <td>
                <div>${statusChip}</div>
                <div class="pf-flag-row">${auxFlags}</div>
              </td>
              <td>
                <div>燃耗 ${r.totalFuelUsed !== null ? r.totalFuelUsed.toFixed(2) : '—'} kg</div>
                <div class="pf-kpi-sub">耗时 ${escapeHtml(formatDuration(r.planningDurationSec))}</div>
              </td>
              <td>
                <div class="pf-actions">
                  <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-rec-replay="${r.id}">回放</button>
                  <button type="button" class="pf-btn pf-btn-sm" data-rec-detail="${r.id}">${isInstr ? '评语/详情' : '复盘'}</button>
                  <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-rec-copy="${r.id}" title="复制回放链接（仅本人与教员可查看）">链接</button>
                  ${deleteBtn}
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } else if (filteredActive) {
      rowsHtml = `<tr><td colspan="${isInstr ? 6 : 5}" class="pf-empty-cell"><div>暂无符合筛选条件的训练记录</div><div style="margin-top:8px;"><button type="button" id="pfEmptyClearFilters" class="pf-btn pf-btn-sm pf-btn-primary">清除筛选</button></div></td></tr>`;
    } else {
      rowsHtml = `<tr><td colspan="${isInstr ? 6 : 5}" class="pf-empty-cell"><div>${isInstr ? '当前尚无学员提交 L1 训练记录' : '尚未有 L1 训练记录，完成第一课后即可在此复盘。'}</div>${!isInstr ? `<div style="margin-top:8px;"><button type="button" id="pfEmptyStartLesson" class="pf-btn pf-btn-sm pf-btn-primary">去上第一课</button></div>` : ''}</td></tr>`;
    }

    const showFilters = isInstr || store.recordsFilterExpanded || filteredActive;

    bodyEl.innerHTML = `
      ${renderRecordsSubNav()}
      ${learnerSpotlightHtml}

      <div class="pf-kpi-grid">
        <div class="pf-kpi-card">
          <span class="pf-kpi-label">L1 训练记录</span>
          <span class="pf-kpi-value">${s.totalAttempts ?? 0}</span>
          <span class="pf-kpi-sub">常规 ${s.scoredAttempts ?? 0} · 实验 ${s.experimentAttempts ?? 0}</span>
        </div>
        <div class="pf-kpi-card">
          <span class="pf-kpi-label">常规达标率</span>
          <span class="pf-kpi-value">${passRateText}</span>
          <span class="pf-kpi-sub">达标 ${s.passedAttempts ?? 0} 次</span>
        </div>
        <div class="pf-kpi-card">
          <span class="pf-kpi-label">常规平均分</span>
          <span class="pf-kpi-value">${avgScoreText}</span>
          <span class="pf-kpi-sub">实验模式不计入均分</span>
        </div>
        <div class="pf-kpi-card">
          <span class="pf-kpi-label">L1 已练科目</span>
          <span class="pf-kpi-value">${s.distinctMissions ?? 0} / 15</span>
          <span class="pf-kpi-sub">全套 18 科目 · L2/L3 与巡视见上方标签</span>
        </div>
      </div>

      ${
        selectedStudentObj
          ? `<div class="pf-info-box pf-between-row">
              <span>当前查看学员 <strong>${escapeHtml(selectedStudentObj.displayName)}</strong> (${escapeHtml(selectedStudentObj.username)})</span>
              <div class="pf-actions">
                <button type="button" id="pfRecStudentProgress" class="pf-btn pf-btn-sm pf-btn-primary">18 科目学习进度</button>
                <button type="button" id="pfRecStudentHistory" class="pf-btn pf-btn-sm">L2/L3 与巡视历史</button>
              </div>
            </div>`
          : ''
      }

      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">L1 分科目训练分布</span>
          <button type="button" id="pfToggleMissionGrid" class="pf-btn pf-btn-sm pf-btn-ghost">${store.showMissionBreakdown ? '收起分布' : '展开分布'}</button>
        </div>
        <div id="pfMissionGridWrap" class="${store.showMissionBreakdown ? '' : 'hidden'}">
          <div class="pf-mission-grid">${missionGridHtml}</div>
        </div>
      </div>

      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">${isInstr ? '训练记录检索、评语与导出' : '全部 L1 训练记录'}</span>
          <div class="pf-actions">
            ${!isInstr ? `<button type="button" id="pfToggleRecFilters" class="pf-btn pf-btn-sm pf-btn-ghost">${showFilters ? '收起筛选' : '筛选与搜索'}</button>` : ''}
            ${filteredActive ? `<button type="button" id="pfRecResetFilters" class="pf-btn pf-btn-sm pf-btn-ghost">清除筛选</button>` : ''}
            <a id="pfRecExportCsv" class="pf-btn pf-btn-sm" href="/api/records/export.csv?${escapeHtml(buildRecordsQueryString(false))}" download="perigee-training-records.csv">导出 CSV</a>
          </div>
        </div>
        <div id="pfRecFiltersBox" class="pf-filters ${showFilters ? '' : 'hidden'}">
          <input id="pfRecQ" class="pf-input" value="${escapeHtml(q.q)}" placeholder="搜索姓名/账号/题号/科目/笔记/评语" style="min-width:180px;flex:1;" />
          ${instrFilters}
          <select id="pfRecMode" class="pf-select" aria-label="筛选模式">
            <option value="">全部模式</option>
            <option value="lesson" ${q.mode === 'lesson' ? 'selected' : ''}>引导课程</option>
            <option value="practice" ${q.mode === 'practice' ? 'selected' : ''}>自由实训</option>
          </select>
          <select id="pfRecScenario" class="pf-select" aria-label="筛选科目">
            <option value="">全部科目</option>
            ${scenarioOptions}
          </select>
          <select id="pfRecDiff" class="pf-select" aria-label="筛选难度">
            <option value="">全部难度</option>
            <option value="easy" ${q.difficulty === 'easy' ? 'selected' : ''}>简单</option>
            <option value="medium" ${q.difficulty === 'medium' ? 'selected' : ''}>中等</option>
            <option value="hard" ${q.difficulty === 'hard' ? 'selected' : ''}>困难</option>
          </select>
          <select id="pfRecPassed" class="pf-select" aria-label="筛选结果">
            <option value="">全部结果</option>
            <option value="1" ${q.passed === '1' ? 'selected' : ''}>达标</option>
            <option value="0" ${q.passed === '0' ? 'selected' : ''}>未达标</option>
          </select>
          <select id="pfRecExp" class="pf-select" aria-label="筛选实验模式">
            <option value="">常规+实验</option>
            <option value="0" ${q.experiment === '0' ? 'selected' : ''}>仅常规实训</option>
            <option value="1" ${q.experiment === '1' ? 'selected' : ''}>仅实验模式</option>
          </select>
          <input id="pfRecFrom" type="date" class="pf-input" value="${escapeHtml(q.dateFrom)}" title="开始日期" aria-label="开始日期" />
          <input id="pfRecTo" type="date" class="pf-input" value="${escapeHtml(q.dateTo)}" title="结束日期" aria-label="结束日期" />
          <button type="button" id="pfRecApply" class="pf-btn pf-btn-primary pf-btn-sm">查询</button>
        </div>

        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead>
              <tr>
                <th>训练时间</th>
                ${isInstr ? '<th>学员</th>' : ''}
                <th>训练任务</th>
                <th>结果与标记</th>
                <th>推进剂与耗时</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>

        <div class="pf-pagination">
          <span>共 ${total} 条记录 · 第 ${q.page} / ${totalPages} 页</span>
          <div class="pf-actions">
            <button type="button" id="pfRecPrev" class="pf-btn pf-btn-sm" ${q.page <= 1 ? 'disabled' : ''}>上一页</button>
            <button type="button" id="pfRecNext" class="pf-btn pf-btn-sm" ${q.page >= totalPages ? 'disabled' : ''}>下一页</button>
          </div>
        </div>
      </div>
    `;

    wireRecordsSubNav(bodyEl);

    bodyEl.querySelector('#pfToggleMissionGrid').onclick = () => {
      store.showMissionBreakdown = !store.showMissionBreakdown;
      bodyEl.querySelector('#pfMissionGridWrap').classList.toggle('hidden', !store.showMissionBreakdown);
      bodyEl.querySelector('#pfToggleMissionGrid').textContent = store.showMissionBreakdown ? '收起分布' : '展开分布';
    };

    const toggleFilterBtn = bodyEl.querySelector('#pfToggleRecFilters');
    if (toggleFilterBtn) {
      toggleFilterBtn.onclick = () => {
        store.recordsFilterExpanded = !store.recordsFilterExpanded;
        bodyEl.querySelector('#pfRecFiltersBox').classList.toggle('hidden', !store.recordsFilterExpanded);
        toggleFilterBtn.textContent = store.recordsFilterExpanded ? '收起筛选' : '筛选与搜索';
      };
    }

    const stuProgBtn = bodyEl.querySelector('#pfRecStudentProgress');
    if (stuProgBtn && selectedStudentObj) stuProgBtn.onclick = () => openStudentProgressModal(selectedStudentObj);
    const stuHistBtn = bodyEl.querySelector('#pfRecStudentHistory');
    if (stuHistBtn && selectedStudentObj) {
      stuHistBtn.onclick = async () => {
        store.trainingHistoryUserId = String(selectedStudentObj.id);
        store.recordsSubTab = 'history';
        await fetchAndRenderRecordsTab(bodyEl);
      };
    }

    const applyFilters = async () => {
      const rawQ = bodyEl.querySelector('#pfRecQ').value.trim();
      const selScenario = bodyEl.querySelector('#pfRecScenario').value;
      if (rawQ && !selScenario && SUBJECT_ALIAS_TO_ID[rawQ]) {
        q.q = '';
        q.scenarioType = SUBJECT_ALIAS_TO_ID[rawQ];
      } else {
        q.q = rawQ;
        q.scenarioType = selScenario;
      }
      if (isInstr) {
        q.classGroup = bodyEl.querySelector('#pfRecClass').value;
        q.userId = bodyEl.querySelector('#pfRecUser').value;
      }
      q.mode = bodyEl.querySelector('#pfRecMode').value;
      q.difficulty = bodyEl.querySelector('#pfRecDiff').value;
      q.passed = bodyEl.querySelector('#pfRecPassed').value;
      q.experiment = bodyEl.querySelector('#pfRecExp').value;
      q.dateFrom = bodyEl.querySelector('#pfRecFrom').value;
      q.dateTo = bodyEl.querySelector('#pfRecTo').value;
      q.page = 1;
      await fetchAndRenderRecordsTab(bodyEl);
    };

    const resetFilters = async () => {
      Object.assign(store.recordsQuery, {
        q: '',
        userId: '',
        classGroup: '',
        mode: '',
        scenarioType: '',
        difficulty: '',
        passed: '',
        experiment: '',
        dateFrom: '',
        dateTo: '',
        page: 1,
      });
      await fetchAndRenderRecordsTab(bodyEl);
    };

    bodyEl.querySelector('#pfRecApply').onclick = applyFilters;
    bodyEl.querySelector('#pfRecQ').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyFilters();
    });
    const resetBtn = bodyEl.querySelector('#pfRecResetFilters');
    if (resetBtn) resetBtn.onclick = resetFilters;
    const emptyClear = bodyEl.querySelector('#pfEmptyClearFilters');
    if (emptyClear) emptyClear.onclick = resetFilters;
    const emptyStart = bodyEl.querySelector('#pfEmptyStartLesson');
    if (emptyStart) {
      emptyStart.onclick = () => {
        closeOverlay();
        if (window.Train?.start) window.Train.start('lesson', 'L1', 'easy', 'guided');
        else document.getElementById('btnModeLesson')?.click();
      };
    }

    bodyEl.querySelector('#pfRecPrev').onclick = async () => {
      if (q.page > 1) {
        q.page -= 1;
        await fetchAndRenderRecordsTab(bodyEl);
      }
    };
    bodyEl.querySelector('#pfRecNext').onclick = async () => {
      if (q.page < totalPages) {
        q.page += 1;
        await fetchAndRenderRecordsTab(bodyEl);
      }
    };

    bodyEl.querySelectorAll('[data-rec-replay]').forEach((btn) => {
      btn.onclick = () => openReplayById(Number(btn.dataset.recReplay), { returnToRecords: true });
    });
    bodyEl.querySelectorAll('[data-rec-detail]').forEach((btn) => {
      btn.onclick = () => openRecordDetailModal(Number(btn.dataset.recDetail));
    });
    bodyEl.querySelectorAll('[data-rec-copy]').forEach((btn) => {
      btn.onclick = () => copyReplayLink(Number(btn.dataset.recCopy));
    });
    bodyEl.querySelectorAll('[data-rec-del]').forEach((btn) => {
      btn.onclick = () => openDeleteRecordModal(Number(btn.dataset.recDel));
    });
  }

  async function openRecordDetailModal(recordId) {
    try {
      const data = await apiFetch(`/api/records/${recordId}`);
      const r = data.record;
      const isOwner = r.userId === store.user?.id;
      const isInstr = store.user?.role === 'instructor';
      const snap = r.resultSnapshot || {};
      const readableBurns = formatBurnsReadable(r.burns);
      const constraintsHtml = (snap.constraints || []).length
        ? (snap.constraints || [])
            .map(
              (c) => `
            <tr>
              <td>${escapeHtml(c.label || c.key)}</td>
              <td>${escapeHtml(c.targetText || '—')}</td>
              <td>${escapeHtml(c.actualText || '—')}</td>
              <td><span class="pf-chip ${c.passed ? 'pass' : 'fail'}">${c.passed ? '达标' : '未达标'}</span></td>
            </tr>`
            )
            .join('')
        : `<tr><td colspan="4" class="pf-kpi-sub">无归档约束明细</td></tr>`;

      const titleDisplay = formatRecordTitle(r);
      const modal = mountSubOverlay(`
        <div class="pf-modal-head">
          <div class="pf-modal-title">复盘详情 #${r.id} · ${escapeHtml(titleDisplay)}</div>
          <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
        </div>
        <div class="pf-modal-body">
          <div class="pf-kpi-grid">
            <div class="pf-kpi-card">
              <span class="pf-kpi-label">学员</span>
              <strong style="font-size:15px;">${escapeHtml(r.displayName)} (${escapeHtml(r.username)})</strong>
              <span class="pf-kpi-sub">${escapeHtml(r.classGroup || '未分班')}${r.studentNo ? ` · ${escapeHtml(r.studentNo)}` : ''}</span>
            </div>
            <div class="pf-kpi-card">
              <span class="pf-kpi-label">任务定义</span>
              <strong style="font-size:15px;">${escapeHtml(titleDisplay)}</strong>
              <span class="pf-kpi-sub">${escapeHtml(formatRecordMeta(r))}</span>
            </div>
            <div class="pf-kpi-card">
              <span class="pf-kpi-label">归档成绩</span>
              <strong style="font-size:15px;">${r.isExperiment ? '物理实验模式' : r.passed ? `达标 · ${r.score ?? '—'}分 (${escapeHtml(r.grade || '—')})` : `未达标 · ${r.score ?? '—'}分`}</strong>
              <span class="pf-kpi-sub">燃耗 ${r.totalFuelUsed !== null ? r.totalFuelUsed.toFixed(2) : '—'} kg · Δv ${r.totalDvMs !== null ? r.totalDvMs.toFixed(1) : '—'} m/s</span>
            </div>
            <div class="pf-kpi-card">
              <span class="pf-kpi-label">训练行为</span>
              <strong style="font-size:15px;">规划 ${escapeHtml(formatDuration(r.planningDurationSec))}</strong>
              <span class="pf-kpi-sub">参考答案：${r.usedReferenceAnswer ? '已查看' : '未查看'} · 原理引导：${r.usedPrincipleGuide ? '已查看' : '未查看'}</span>
            </div>
          </div>

          ${
            r.diagnosisTitle || r.diagnosisSummary
              ? `<div class="pf-info-box"><strong>原理诊断：${escapeHtml(r.diagnosisTitle)}</strong>${r.diagnosisSummary ? `<div>${escapeHtml(r.diagnosisSummary)}</div>` : ''}</div>`
              : ''
          }

          <div class="pf-card">
            <div class="pf-card-title">机动方案摘要</div>
            <ul class="pf-burn-list">${readableBurns.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>
          </div>

          <div class="pf-form-grid">
            <div class="pf-card">
              <div class="pf-card-title">学员复盘笔记</div>
              <textarea id="pfDetLearnerNote" class="pf-textarea" ${isOwner ? '' : 'readonly'} placeholder="记录本次变轨思路或失误总结…">${escapeHtml(r.learnerNote)}</textarea>
              ${isOwner ? `<div style="display:flex;justify-content:flex-end;"><button type="button" id="pfSaveLearnerNote" class="pf-btn pf-btn-sm pf-btn-primary">保存笔记</button></div>` : ''}
            </div>
            <div class="pf-card">
              <div class="pf-card-title">教员评语${r.instructorCommentByName ? `（${escapeHtml(r.instructorCommentByName)}）` : ''}</div>
              <textarea id="pfDetInstrComment" class="pf-textarea" ${isInstr ? '' : 'readonly'} placeholder="暂无教员评语">${escapeHtml(r.instructorComment)}</textarea>
              ${isInstr ? `<div style="display:flex;justify-content:flex-end;"><button type="button" id="pfSaveInstrComment" class="pf-btn pf-btn-sm pf-btn-primary">保存评语</button></div>` : ''}
            </div>
          </div>

          <div class="pf-card">
            <div class="pf-card-title">归档约束判分快照</div>
            <div class="pf-table-wrap">
              <table class="pf-table">
                <thead><tr><th>约束项</th><th>目标门槛</th><th>实测/预测值</th><th>状态</th></tr></thead>
                <tbody>${constraintsHtml}</tbody>
              </table>
            </div>
          </div>

          <details class="pf-details-card">
            <summary>查看原始机动参数（Burns JSON）</summary>
            <pre class="pf-code-pre">${escapeHtml(JSON.stringify(r.burns, null, 2))}</pre>
          </details>
        </div>
        <div class="pf-modal-foot">
          <span class="pf-foot-note">复制链接后，仅本人与教员登录后可查看此回放</span>
          <div class="pf-actions">
            <button type="button" id="pfDetCopy" class="pf-btn pf-btn-sm">复制回放链接</button>
            <button type="button" id="pfDetFork" class="pf-btn pf-btn-sm">基于此方案重练</button>
            <button type="button" id="pfDetReplay" class="pf-btn pf-btn-sm pf-btn-primary">进入三维回放</button>
          </div>
        </div>
      `);

      modal.querySelector('#pfSubClose').onclick = closeSubOverlay;
      modal.querySelector('#pfDetCopy').onclick = () => copyReplayLink(r.id);
      modal.querySelector('#pfDetReplay').onclick = () => {
        closeSubOverlay();
        enterReplayWithRecord(r, { returnToRecords: store.modalOpen && store.modalTab === 'records' });
      };
      modal.querySelector('#pfDetFork').onclick = () => {
        closeSubOverlay();
        enterReplayWithRecord(r, { returnToRecords: false });
        forkReplayToTraining();
      };

      const saveNoteBtn = modal.querySelector('#pfSaveLearnerNote');
      if (saveNoteBtn) {
        saveNoteBtn.onclick = async () => {
          try {
            const learnerNote = modal.querySelector('#pfDetLearnerNote').value;
            const updated = await apiFetch(`/api/records/${r.id}`, {
              method: 'PATCH',
              body: { learnerNote },
            });
            if (store.activeReplayRecord?.id === r.id) {
              store.activeReplayRecord = updated.record;
            }
            toast('学员笔记已保存');
            if (store.modalOpen && store.modalTab === 'records') {
              await fetchAndRenderRecordsTab(document.getElementById('pfModalBody'));
            }
          } catch (err) {
            toast(err.message);
          }
        };
      }

      const saveCommentBtn = modal.querySelector('#pfSaveInstrComment');
      if (saveCommentBtn) {
        saveCommentBtn.onclick = async () => {
          try {
            const instructorComment = modal.querySelector('#pfDetInstrComment').value;
            const updated = await apiFetch(`/api/records/${r.id}`, {
              method: 'PATCH',
              body: { instructorComment },
            });
            if (store.activeReplayRecord?.id === r.id) {
              store.activeReplayRecord = updated.record;
            }
            toast('教员评语已保存');
            if (store.modalOpen && store.modalTab === 'records') {
              await fetchAndRenderRecordsTab(document.getElementById('pfModalBody'));
            }
          } catch (err) {
            toast(err.message);
          }
        };
      }
    } catch (err) {
      toast(err.message);
    }
  }

  function openDeleteRecordModal(recordId) {
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">确认删除训练记录 #${recordId}</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">取消</button>
      </div>
      <div class="pf-modal-body">
        <div class="pf-error">训练记录删除后不可恢复，仅建议用于清理测试数据或异常记录。确认永久删除记录 #${recordId} 吗？</div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="pfDelRecCancel" class="pf-btn pf-btn-ghost">取消</button>
          <button type="button" id="pfDelRecConfirm" class="pf-btn pf-btn-danger">确认删除</button>
        </div>
      </div>
    `,
      { sizeClass: 'pf-modal-sm' }
    );
    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfDelRecCancel').onclick = closeSubOverlay;
    sub.querySelector('#pfDelRecConfirm').onclick = async () => {
      try {
        await apiFetch(`/api/records/${recordId}`, { method: 'DELETE' });
        closeSubOverlay();
        toast(`已删除训练记录 #${recordId}`);
        if (store.activeReplayRecord?.id === recordId) {
          exitReplayMode();
        }
        await fetchAndRenderRecordsTab(document.getElementById('pfModalBody'));
      } catch (err) {
        toast(err.message);
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Tab 2: Profile
  // ---------------------------------------------------------------------------
  async function fetchAndRenderProfileTab(bodyEl) {
    const me = await apiFetch('/api/auth/me');
    store.user = me.user;
    renderHeaderControls();
    const u = store.user;

    bodyEl.innerHTML = `
      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">身份档案信息</span>
          <div class="pf-actions">
            <a class="pf-btn pf-btn-sm pf-btn-ghost" href="/3d.html" target="_blank" rel="noopener">打开纯单机版</a>
            <button type="button" id="pfProfileLogout" class="pf-btn pf-btn-sm pf-btn-danger">退出登录</button>
          </div>
        </div>
        <div class="pf-kpi-grid">
          <div class="pf-kpi-card">
            <span class="pf-kpi-label">登录账号</span>
            <strong style="font-size:15px;">${escapeHtml(u.username)}</strong>
            <span class="pf-kpi-sub">由教员统一管理不可自改</span>
          </div>
          <div class="pf-kpi-card">
            <span class="pf-kpi-label">系统角色</span>
            <strong style="font-size:15px;">${u.role === 'instructor' ? '教员' : '学员'}</strong>
            <span class="pf-kpi-sub">状态：${u.status === 'active' ? '正常启用' : '已停用'}</span>
          </div>
          <div class="pf-kpi-card">
            <span class="pf-kpi-label">所属班级 / 分组</span>
            <strong style="font-size:15px;">${escapeHtml(u.classGroup || '未分班')}</strong>
            <span class="pf-kpi-sub">最近训练：${escapeHtml(formatDateTime(u.lastTrainingAt))}</span>
          </div>
          <div class="pf-kpi-card">
            <span class="pf-kpi-label">账号创建时间</span>
            <strong style="font-size:14px;">${escapeHtml(formatDateTime(u.createdAt))}</strong>
            <span class="pf-kpi-sub">最近登录：${escapeHtml(formatDateTime(u.lastLoginAt))}</span>
          </div>
        </div>
      </div>

      <div class="pf-form-grid">
        <form id="pfProfileForm" class="pf-card">
          <div class="pf-card-title">编辑个人资料</div>
          <div class="pf-field">
            <label for="pfProfName">姓名 *</label>
            <input id="pfProfName" class="pf-input" name="displayName" required value="${escapeHtml(u.displayName)}" />
          </div>
          <div class="pf-field">
            <label for="pfProfStuNo">学号 / 编号</label>
            <input id="pfProfStuNo" class="pf-input" name="studentNo" value="${escapeHtml(u.studentNo)}" />
          </div>
          <div class="pf-field">
            <label for="pfProfNote">个人备注</label>
            <textarea id="pfProfNote" class="pf-textarea" name="note">${escapeHtml(u.note)}</textarea>
          </div>
          <div id="pfProfErr" class="pf-error hidden"></div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="pf-btn pf-btn-primary pf-btn-sm">保存资料</button>
          </div>
        </form>

        <form id="pfPwForm" class="pf-card">
          <div class="pf-card-title">修改登录密码</div>
          <div class="pf-field">
            <label for="pfPwCurr">当前密码 *</label>
            <input id="pfPwCurr" class="pf-input" type="password" name="currentPassword" required autocomplete="current-password" />
          </div>
          <div class="pf-field">
            <label for="pfPwNew">新密码 *（至少 6 位）</label>
            <input id="pfPwNew" class="pf-input" type="password" name="newPassword" required minlength="6" autocomplete="new-password" />
          </div>
          <div class="pf-field">
            <label for="pfPwConf">确认新密码 *</label>
            <input id="pfPwConf" class="pf-input" type="password" name="confirmPassword" required minlength="6" autocomplete="new-password" />
          </div>
          <div id="pfPwErr" class="pf-error hidden"></div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="pf-btn pf-btn-primary pf-btn-sm">更新密码</button>
          </div>
        </form>
      </div>
    `;

    bodyEl.querySelector('#pfProfileLogout').onclick = logoutUser;

    const profForm = bodyEl.querySelector('#pfProfileForm');
    const profErr = bodyEl.querySelector('#pfProfErr');
    profForm.onsubmit = async (e) => {
      e.preventDefault();
      profErr.classList.add('hidden');
      const fd = new FormData(profForm);
      try {
        const res = await apiFetch('/api/profile', {
          method: 'PATCH',
          body: Object.fromEntries(fd.entries()),
        });
        store.user = res.user;
        renderHeaderControls();
        toast('个人资料已更新');
      } catch (err) {
        profErr.textContent = err.message;
        profErr.classList.remove('hidden');
      }
    };

    const pwForm = bodyEl.querySelector('#pfPwForm');
    const pwErr = bodyEl.querySelector('#pfPwErr');
    pwForm.onsubmit = async (e) => {
      e.preventDefault();
      pwErr.classList.add('hidden');
      const fd = new FormData(pwForm);
      const currentPassword = String(fd.get('currentPassword') || '');
      const newPassword = String(fd.get('newPassword') || '');
      const confirmPassword = String(fd.get('confirmPassword') || '');
      if (newPassword !== confirmPassword) {
        pwErr.textContent = '两次输入的新密码不一致';
        pwErr.classList.remove('hidden');
        return;
      }
      try {
        const res = await apiFetch('/api/auth/change-password', {
          method: 'POST',
          body: { currentPassword, newPassword },
        });
        store.user = res.user;
        pwForm.reset();
        toast('登录密码已更新');
      } catch (err) {
        pwErr.textContent = err.message;
        pwErr.classList.remove('hidden');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Tab 3: Instructor Teaching Management & Student Progress
  // ---------------------------------------------------------------------------
  async function fetchAndRenderAdminTab(bodyEl) {
    const aq = store.adminQuery;
    const sp = new URLSearchParams();
    if (aq.q) sp.set('q', aq.q);
    if (aq.classGroup) sp.set('classGroup', aq.classGroup);
    if (aq.role) sp.set('role', aq.role);
    if (aq.status) sp.set('status', aq.status);

    const [usersRes, settingsRes, statsRes] = await Promise.all([
      apiFetch(`/api/admin/users?${sp.toString()}`),
      apiFetch('/api/admin/settings'),
      apiFetch('/api/stats/summary').catch(() => null),
    ]);
    store.adminData = usersRes;
    store.allowSelfRegister = settingsRes.allowSelfRegister;
    store.adminStatsData = statsRes;
    renderAdminTabContent(bodyEl);
  }

  function renderAdminTabContent(bodyEl) {
    const aq = store.adminQuery;
    const items = store.adminData?.items || [];
    const classes = store.adminData?.classGroups || [];
    const dbInfo = store.adminData?.dbInfo || {};
    const overall = store.adminStatsData || {};
    const learnerCount = items.filter((u) => u.role === 'learner').length;

    const rowsHtml = items.length
      ? items
          .map((u) => {
            const isSelf = u.id === store.user.id;
            const roleChip =
              u.role === 'instructor'
                ? `<span class="pf-role-tag instructor">教员</span>`
                : `<span class="pf-role-tag">学员</span>`;
            const statusChip =
              u.status === 'active'
                ? `<span class="pf-chip pass">启用</span>`
                : `<span class="pf-chip disabled">已停用</span>`;
            const pwdChip = u.mustChangePassword ? `<span class="pf-chip warn">待改密</span>` : '';
            const passText =
              u.passRate !== null && u.passRate !== undefined
                ? `${u.passCount}/${u.scoredCount} (${u.passRate}%)`
                : '—';

            return `
              <tr>
                <td>
                  <div><strong>${escapeHtml(u.displayName)}</strong> ${roleChip} ${statusChip} ${pwdChip}</div>
                  <div class="pf-kpi-sub">账号：${escapeHtml(u.username)}${u.studentNo ? ` · 学号 ${escapeHtml(u.studentNo)}` : ''}</div>
                </td>
                <td>${escapeHtml(u.classGroup || '未分班')}</td>
                <td>
                  <div>L1 记录 ${u.recordCount} 次</div>
                  <div class="pf-kpi-sub">常规达标 ${escapeHtml(passText)}</div>
                </td>
                <td>
                  <div class="pf-kpi-sub">登录：${escapeHtml(formatDateTime(u.lastLoginAt))}</div>
                  <div class="pf-kpi-sub">训练：${escapeHtml(formatDateTime(u.lastTrainingAt))}</div>
                </td>
                <td>
                  <div class="pf-actions">
                    <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-adm-progress="${u.id}">学习进度</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-adm-records="${u.id}">看记录</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-adm-edit="${u.id}">编辑</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-adm-resetpw="${u.id}">重置密码</button>
                    ${
                      isSelf
                        ? ''
                        : `<span class="pf-actions-sep" aria-hidden="true"></span>
                           <button type="button" class="pf-btn pf-btn-sm" data-adm-toggle="${u.id}">${u.status === 'active' ? '停用' : '启用'}</button>
                           <button type="button" class="pf-btn pf-btn-sm pf-btn-danger" data-adm-del="${u.id}">删除</button>`
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="5" class="pf-empty-cell">暂无符合条件的账号</td></tr>`;

    bodyEl.innerHTML = `
      <div class="pf-workflow-grid">
        <div class="pf-workflow-card">
          <div class="pf-workflow-step">01 · 建班与导入</div>
          <div class="pf-workflow-metric">${classes.length} 个班级 · ${learnerCount} 名学员</div>
          <div class="pf-actions">
            <button type="button" id="pfAdmNewUser" class="pf-btn pf-btn-sm pf-btn-primary">+ 新建账号</button>
            <button type="button" id="pfAdmBulkUser" class="pf-btn pf-btn-sm">批量导入学员</button>
          </div>
        </div>
        <div class="pf-workflow-card">
          <div class="pf-workflow-step">02 · 查成绩与进度</div>
          <div class="pf-workflow-metric">L1 记录 ${overall.totalAttempts ?? dbInfo.recordCount ?? 0} 条${overall.passRate != null ? ` · 达标率 ${overall.passRate}%` : ''}</div>
          <div class="pf-actions">
            <button type="button" id="pfAdmGoRecords" class="pf-btn pf-btn-sm">查看全部成绩</button>
            <button type="button" id="pfAdmGoHistory" class="pf-btn pf-btn-sm">L2/L3 与巡视历史</button>
          </div>
        </div>
        <div class="pf-workflow-card">
          <div class="pf-workflow-step">03 · 复盘与写评语</div>
          <div class="pf-workflow-metric">支持三维回放、约束对照与逐条点评</div>
          <div class="pf-actions">
            <button type="button" id="pfAdmGoComment" class="pf-btn pf-btn-sm pf-btn-primary">去查阅并写评语</button>
          </div>
        </div>
      </div>

      <div class="pf-card">
        <div class="pf-card-head">
          <div>
            <span class="pf-card-title">学员与教员名单</span>
            <span class="pf-kpi-sub" style="margin-left:8px;">点击「学习进度」可查看 18 科目掌握状态与 L2/L3、巡视历史</span>
          </div>
        </div>
        <div class="pf-filters">
          <input id="pfAdmQ" class="pf-input" value="${escapeHtml(aq.q)}" placeholder="搜索账号/姓名/学号/班级" style="min-width:180px;flex:1;" />
          <select id="pfAdmClass" class="pf-select" aria-label="筛选班级">
            <option value="">全部班级</option>
            <option value="__NONE__" ${aq.classGroup === '__NONE__' ? 'selected' : ''}>未分班</option>
            ${classes.map((c) => `<option value="${escapeHtml(c)}" ${aq.classGroup === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
          <select id="pfAdmRole" class="pf-select" aria-label="筛选角色">
            <option value="">全部角色</option>
            <option value="learner" ${aq.role === 'learner' ? 'selected' : ''}>学员</option>
            <option value="instructor" ${aq.role === 'instructor' ? 'selected' : ''}>教员</option>
          </select>
          <select id="pfAdmStatus" class="pf-select" aria-label="筛选状态">
            <option value="">全部状态</option>
            <option value="active" ${aq.status === 'active' ? 'selected' : ''}>启用</option>
            <option value="disabled" ${aq.status === 'disabled' ? 'selected' : ''}>已停用</option>
          </select>
          <button type="button" id="pfAdmSearch" class="pf-btn pf-btn-sm pf-btn-primary">筛选</button>
        </div>

        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead>
              <tr>
                <th>账号与身份</th>
                <th>班级 / 分组</th>
                <th>L1 训练概况</th>
                <th>最近活跃</th>
                <th>管理操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>

      <details class="pf-details-card">
        <summary>系统设置与数据备份（自助注册策略：${store.allowSelfRegister ? '已开启' : '已关闭'}）</summary>
        <div class="pf-sys-settings-body">
          <div class="pf-card-head">
            <div>
              <div class="pf-card-title">学员前台自助注册策略</div>
              <div class="pf-kpi-sub">关闭后，登录窗口将隐藏注册页并提示学员联系教员统一开通账号。</div>
            </div>
            <label class="pf-toggle-label">
              <input id="pfToggleSelfReg" type="checkbox" ${store.allowSelfRegister ? 'checked' : ''} />
              <span>允许学员前台自助注册</span>
            </label>
          </div>
          <div class="pf-info-box">
            <strong>SQLite 数据存储与备份</strong><br />
            数据库路径：<code>${escapeHtml(dbInfo.dbPath || 'data/perigee.db')}</code> · 大小 ${escapeHtml(formatBytes(dbInfo.sizeBytes))} · 账号 ${dbInfo.userCount ?? 0} 个 · L1 记录 ${dbInfo.recordCount ?? 0} 条（整库备份可直接复制该 .db 文件）
          </div>
        </div>
      </details>
    `;

    bodyEl.querySelector('#pfToggleSelfReg').onchange = async (e) => {
      try {
        const res = await apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: { allowSelfRegister: e.target.checked },
        });
        store.allowSelfRegister = res.allowSelfRegister;
        toast(res.allowSelfRegister ? '已开启学员自助注册' : '已关闭学员自助注册');
        const summary = e.target.closest('details')?.querySelector('summary');
        if (summary) {
          summary.textContent = `系统设置与数据备份（自助注册策略：${store.allowSelfRegister ? '已开启' : '已关闭'}）`;
        }
      } catch (err) {
        e.target.checked = store.allowSelfRegister;
        toast(err.message);
      }
    };

    const switchToRecordsTab = async (subTab = 'l1', userId = '') => {
      store.recordsSubTab = subTab;
      store.recordsQuery.userId = userId;
      if (userId) store.trainingHistoryUserId = String(userId);
      store.recordsQuery.page = 1;
      store.modalTab = 'records';
      const tEl = document.querySelector('#pfShellTitleText');
      if (tEl) tEl.textContent = '近地点 · 实训档案与个人中心';
      document.querySelectorAll('[data-pf-tab]').forEach((b) => {
        b.setAttribute('aria-selected', String(b.dataset.pfTab === 'records'));
      });
      await loadActiveTabData();
    };

    const runSearch = async () => {
      aq.q = bodyEl.querySelector('#pfAdmQ').value.trim();
      aq.classGroup = bodyEl.querySelector('#pfAdmClass').value;
      aq.role = bodyEl.querySelector('#pfAdmRole').value;
      aq.status = bodyEl.querySelector('#pfAdmStatus').value;
      await fetchAndRenderAdminTab(bodyEl);
    };

    bodyEl.querySelector('#pfAdmSearch').onclick = runSearch;
    bodyEl.querySelector('#pfAdmQ').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runSearch();
    });
    bodyEl.querySelector('#pfAdmNewUser').onclick = () => openUserEditorModal(null);
    bodyEl.querySelector('#pfAdmBulkUser').onclick = () => openBulkUsersModal();
    bodyEl.querySelector('#pfAdmGoRecords').onclick = () => switchToRecordsTab('l1', '');
    bodyEl.querySelector('#pfAdmGoHistory').onclick = () => switchToRecordsTab('history', '');
    bodyEl.querySelector('#pfAdmGoComment').onclick = () => switchToRecordsTab('l1', '');

    bodyEl.querySelectorAll('[data-adm-progress]').forEach((btn) => {
      const target = items.find((x) => x.id === Number(btn.dataset.admProgress));
      btn.onclick = () => openStudentProgressModal(target);
    });
    bodyEl.querySelectorAll('[data-adm-records]').forEach((btn) => {
      btn.onclick = () => switchToRecordsTab('l1', btn.dataset.admRecords);
    });

    bodyEl.querySelectorAll('[data-adm-edit]').forEach((btn) => {
      const target = items.find((x) => x.id === Number(btn.dataset.admEdit));
      btn.onclick = () => openUserEditorModal(target);
    });
    bodyEl.querySelectorAll('[data-adm-resetpw]').forEach((btn) => {
      const target = items.find((x) => x.id === Number(btn.dataset.admResetpw));
      btn.onclick = () => openResetPasswordModal(target);
    });
    bodyEl.querySelectorAll('[data-adm-toggle]').forEach((btn) => {
      const target = items.find((x) => x.id === Number(btn.dataset.admToggle));
      btn.onclick = async () => {
        if (!target) return;
        const nextStatus = target.status === 'active' ? 'disabled' : 'active';
        try {
          await apiFetch(`/api/admin/users/${target.id}`, {
            method: 'PATCH',
            body: { status: nextStatus },
          });
          toast(nextStatus === 'disabled' ? `已停用 ${target.displayName}` : `已启用 ${target.displayName}`);
          await fetchAndRenderAdminTab(bodyEl);
        } catch (err) {
          toast(err.message);
        }
      };
    });
    bodyEl.querySelectorAll('[data-adm-del]').forEach((btn) => {
      const target = items.find((x) => x.id === Number(btn.dataset.admDel));
      btn.onclick = () => openDeleteUserModal(target);
    });
  }

  async function openStudentProgressModal(user) {
    if (!user) return;
    let activeSubTab = 'progress';
    let statusFilter = '';
    let histLevelFilter = '';
    let progressList = [];
    let historyList = [];
    let progressErr = '';
    let historyErr = '';

    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">学员实训进度 · ${escapeHtml(user.displayName)} (${escapeHtml(user.username)})</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div id="pfStuProgBody" class="pf-modal-body">
        <div class="pf-info-box">正在加载学习进度与实训历史…</div>
      </div>
    `,
      { sizeClass: 'pf-modal-lg' }
    );
    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;

    const [progRes, histRes] = await Promise.allSettled([
      apiFetch(`/api/training/progress?userId=${encodeURIComponent(String(user.id))}`),
      apiFetch(`/api/training/history?userId=${encodeURIComponent(String(user.id))}`),
    ]);
    if (progRes.status === 'fulfilled') {
      progressList = Array.isArray(progRes.value?.progress) ? progRes.value.progress : [];
    } else {
      progressErr = progRes.reason?.message || '无法读取学习进度';
    }
    if (histRes.status === 'fulfilled') {
      historyList = Array.isArray(histRes.value?.records) ? histRes.value.records : [];
    } else {
      historyErr = histRes.reason?.message || '无法读取 L2/L3 与巡视历史';
    }

    const catalog = getCatalogSubjects();
    const progressMap = new Map(progressList.map((item) => [`${item.id}::${item.level}`, item]));
    const allSlots = [];
    for (const subj of catalog) {
      const levels = Array.isArray(subj.levels) && subj.levels.length ? subj.levels : ['L1'];
      for (const lvl of levels) {
        const hit = progressMap.get(`${subj.id}::${lvl}`);
        allSlots.push({
          id: subj.id,
          name: subj.name || getSubjectName(subj.id),
          group: subj.group || '实训科目',
          level: lvl,
          status: hit ? Number(hit.status) || 0 : 0,
          updatedAt: hit?.updatedAt || null,
        });
      }
    }
    for (const item of progressList) {
      if (!allSlots.some((s) => s.id === item.id && s.level === item.level)) {
        allSlots.push({
          id: item.id,
          name: getSubjectName(item.id, item.id),
          group: '其他科目',
          level: item.level,
          status: Number(item.status) || 0,
          updatedAt: item.updatedAt || null,
        });
      }
    }

    const counts = { 0: 0, 1: 0, 2: 0, 3: 0 };
    for (const slot of allSlots) counts[slot.status] = (counts[slot.status] || 0) + 1;

    const statusChipHtml = (st) =>
      st === 3
        ? '<span class="pf-chip pass">已掌握</span>'
        : st === 2
          ? '<span class="pf-chip pf-chip-learned">已学会</span>'
          : st === 1
            ? '<span class="pf-chip warn">学习中</span>'
            : '<span class="pf-chip disabled">未学习</span>';

    function renderBody() {
      const container = sub.querySelector('#pfStuProgBody');
      if (!container) return;
      const subTabsHtml = `
        <div class="pf-subnav" role="tablist">
          <button type="button" class="pf-subnav-btn" data-sp-tab="progress" aria-selected="${activeSubTab === 'progress'}">18 科目学习进度（${counts[3] + counts[2] + counts[1]}/${allSlots.length}）</button>
          <button type="button" class="pf-subnav-btn" data-sp-tab="history" aria-selected="${activeSubTab === 'history'}">L2/L3 与月面巡视历史（${historyList.length}）</button>
        </div>
      `;

      if (activeSubTab === 'progress') {
        const shownSlots =
          statusFilter === ''
            ? allSlots
            : allSlots.filter((s) => String(s.status) === String(statusFilter));
        const rows = shownSlots.length
          ? shownSlots
              .map(
                (s) => `
              <tr>
                <td><span class="pf-kpi-sub">${escapeHtml(s.group)}</span></td>
                <td><strong>${escapeHtml(s.name)}</strong></td>
                <td><span class="pf-chip">${escapeHtml(getLevelLabel(s.level))}</span></td>
                <td>${statusChipHtml(s.status)}</td>
                <td>${escapeHtml(formatDateTime(s.updatedAt))}</td>
              </tr>`
              )
              .join('')
          : `<tr><td colspan="5" class="pf-empty-cell">${progressErr ? escapeHtml(progressErr) : '该状态下暂无科目'}</td></tr>`;

        container.innerHTML = `
          ${subTabsHtml}
          <div class="pf-kpi-grid">
            <div class="pf-kpi-card"><span class="pf-kpi-label">已掌握</span><span class="pf-kpi-value">${counts[3]}</span><span class="pf-kpi-sub">独立达标且未用具体建议/答案</span></div>
            <div class="pf-kpi-card"><span class="pf-kpi-label">已学会</span><span class="pf-kpi-value">${counts[2]}</span><span class="pf-kpi-sub">已完成引导练习</span></div>
            <div class="pf-kpi-card"><span class="pf-kpi-label">学习中</span><span class="pf-kpi-value">${counts[1]}</span><span class="pf-kpi-sub">已开始训练</span></div>
            <div class="pf-kpi-card"><span class="pf-kpi-label">未学习</span><span class="pf-kpi-value">${counts[0]}</span><span class="pf-kpi-sub">共 ${catalog.length} 科目 · ${allSlots.length} 个层级</span></div>
          </div>
          ${progressErr ? `<div class="pf-error" role="alert">${escapeHtml(progressErr)}</div>` : ''}
          <div class="pf-card">
            <div class="pf-card-head">
              <span class="pf-card-title">分科目层级学习状态</span>
              <select id="pfSpStatusFilter" class="pf-select" aria-label="按学习状态筛选">
                <option value="">全部状态</option>
                <option value="3" ${statusFilter === '3' ? 'selected' : ''}>仅看已掌握</option>
                <option value="2" ${statusFilter === '2' ? 'selected' : ''}>仅看已学会</option>
                <option value="1" ${statusFilter === '1' ? 'selected' : ''}>仅看学习中</option>
                <option value="0" ${statusFilter === '0' ? 'selected' : ''}>仅看未学习</option>
              </select>
            </div>
            <div class="pf-table-wrap">
              <table class="pf-table">
                <thead><tr><th>阶段分组</th><th>科目名称</th><th>层级 / 模式</th><th>学习状态</th><th>最近更新</th></tr></thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </div>
        `;
        container.querySelector('#pfSpStatusFilter').onchange = (e) => {
          statusFilter = e.target.value;
          renderBody();
        };
      } else {
        const shownHist = historyList.filter((r) => {
          if (!histLevelFilter) return true;
          if (histLevelFilter === 'rover') return ['practice', 'remote'].includes(r.level) || r.id === 'rover';
          return r.level === histLevelFilter;
        });
        const hRows = shownHist.length
          ? shownHist
              .map((r) => {
                const subj = getSubjectName(r.id, r.title);
                const scoreStr = typeof r.score === 'number' && Number.isFinite(r.score) ? ` · ${r.score.toFixed(1)}分` : '';
                return `
                  <tr>
                    <td>${escapeHtml(formatDateTime(r.updatedAt))}</td>
                    <td><div><strong>${escapeHtml(r.title || subj)}</strong></div><div class="pf-kpi-sub">${escapeHtml(subj)} · ${escapeHtml(getLevelLabel(r.level))} · ${escapeHtml(getDiffLabel(r.difficulty))}</div></td>
                    <td><span class="pf-chip ${r.passed ? 'pass' : 'fail'}">${r.passed ? '达标' : '未达标'}${escapeHtml(scoreStr)}</span></td>
                    <td class="pf-wrap-cell">${escapeHtml(r.summary || '—')}</td>
                  </tr>`;
              })
              .join('')
          : `<tr><td colspan="4" class="pf-empty-cell">${historyErr ? escapeHtml(historyErr) : '暂无 L2/L3 规划或月面巡视实训历史'}</td></tr>`;

        container.innerHTML = `
          ${subTabsHtml}
          ${historyErr ? `<div class="pf-error" role="alert">${escapeHtml(historyErr)}</div>` : ''}
          <div class="pf-card">
            <div class="pf-card-head">
              <span class="pf-card-title">L2 / L3 规划与月面巡视实训历史</span>
              <select id="pfSpHistLevel" class="pf-select" aria-label="按层级筛选">
                <option value="">全部层级 / 模式</option>
                <option value="L2" ${histLevelFilter === 'L2' ? 'selected' : ''}>L2 综合规划</option>
                <option value="L3" ${histLevelFilter === 'L3' ? 'selected' : ''}>L3 自主决策</option>
                <option value="rover" ${histLevelFilter === 'rover' ? 'selected' : ''}>月面巡视</option>
              </select>
            </div>
            <div class="pf-table-wrap">
              <table class="pf-table">
                <thead><tr><th>结算时间</th><th>实训科目与层级</th><th>结果</th><th>任务摘要</th></tr></thead>
                <tbody>${hRows}</tbody>
              </table>
            </div>
          </div>
        `;
        container.querySelector('#pfSpHistLevel').onchange = (e) => {
          histLevelFilter = e.target.value;
          renderBody();
        };
      }

      container.querySelectorAll('[data-sp-tab]').forEach((btn) => {
        btn.onclick = () => {
          activeSubTab = btn.dataset.spTab;
          renderBody();
        };
      });
    }

    renderBody();
  }

  function openUserEditorModal(user) {
    const isCreate = !user;
    const isSelf = user && user.id === store.user.id;
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">${isCreate ? '新建实训账号' : `编辑账号 · ${escapeHtml(user.username)}`}</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-body">
        <form id="pfUserForm" class="pf-form-grid">
          <div class="pf-field">
            <label for="pfUfUser">登录账号 *</label>
            <input id="pfUfUser" class="pf-input" name="username" required value="${escapeHtml(user?.username || '')}" placeholder="3-32位字母/数字/._-" />
          </div>
          <div class="pf-field">
            <label for="pfUfName">姓名 *</label>
            <input id="pfUfName" class="pf-input" name="displayName" required value="${escapeHtml(user?.displayName || '')}" />
          </div>
          <div class="pf-field">
            <label for="pfUfRole">角色</label>
            <select id="pfUfRole" class="pf-select" name="role" ${isSelf ? 'disabled' : ''}>
              <option value="learner" ${(user?.role || 'learner') === 'learner' ? 'selected' : ''}>学员</option>
              <option value="instructor" ${user?.role === 'instructor' ? 'selected' : ''}>教员</option>
            </select>
          </div>
          <div class="pf-field">
            <label for="pfUfClass">班级 / 分组</label>
            <input id="pfUfClass" class="pf-input" name="classGroup" value="${escapeHtml(user?.classGroup || '')}" placeholder="如：飞行控制1班" />
          </div>
          <div class="pf-field">
            <label for="pfUfStuNo">学号 / 编号</label>
            <input id="pfUfStuNo" class="pf-input" name="studentNo" value="${escapeHtml(user?.studentNo || '')}" />
          </div>
          ${
            isCreate
              ? `
              <div class="pf-field">
                <label for="pfUfPwd">初始密码 *（至少 6 位）</label>
                <input id="pfUfPwd" class="pf-input" type="text" name="password" required minlength="6" value="perigee123" />
              </div>
              <div class="pf-field pf-full">
                <label class="pf-toggle-label">
                  <input type="checkbox" name="mustChangePassword" checked />
                  <span>首次登录强制修改密码</span>
                </label>
              </div>`
              : `
              <div class="pf-field">
                <label for="pfUfStatus">账号状态</label>
                <select id="pfUfStatus" class="pf-select" name="status" ${isSelf ? 'disabled' : ''}>
                  <option value="active" ${user.status === 'active' ? 'selected' : ''}>启用</option>
                  <option value="disabled" ${user.status === 'disabled' ? 'selected' : ''}>停用</option>
                </select>
              </div>`
          }
          <div class="pf-field pf-full">
            <label for="pfUfNote">备注</label>
            <textarea id="pfUfNote" class="pf-textarea" name="note">${escapeHtml(user?.note || '')}</textarea>
          </div>
          <div id="pfUfErr" class="pf-error pf-full hidden"></div>
          <div class="pf-full" style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" id="pfUfCancel" class="pf-btn pf-btn-ghost">取消</button>
            <button type="submit" class="pf-btn pf-btn-primary">${isCreate ? '创建账号' : '保存修改'}</button>
          </div>
        </form>
      </div>
    `,
      { sizeClass: 'pf-modal-md' }
    );

    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfUfCancel').onclick = closeSubOverlay;
    const form = sub.querySelector('#pfUserForm');
    const errBox = sub.querySelector('#pfUfErr');
    form.onsubmit = async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      const fd = new FormData(form);
      const body = {
        username: String(fd.get('username') || ''),
        displayName: String(fd.get('displayName') || ''),
        classGroup: String(fd.get('classGroup') || ''),
        studentNo: String(fd.get('studentNo') || ''),
        note: String(fd.get('note') || ''),
      };
      if (!isSelf) {
        body.role = String(fd.get('role') || user?.role || 'learner');
      }
      if (isCreate) {
        body.password = String(fd.get('password') || '');
        body.mustChangePassword = form.querySelector('[name="mustChangePassword"]').checked;
      } else if (!isSelf) {
        body.status = String(fd.get('status') || user.status);
      }

      try {
        if (isCreate) {
          await apiFetch('/api/admin/users', { method: 'POST', body });
          toast('账号已创建');
        } else {
          const res = await apiFetch(`/api/admin/users/${user.id}`, { method: 'PATCH', body });
          if (isSelf) {
            store.user = res.user;
            renderHeaderControls();
          }
          toast('账号资料已更新');
        }
        closeSubOverlay();
        await fetchAndRenderAdminTab(document.getElementById('pfModalBody'));
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    };
  }

  function parseBulkTextLines(rawText) {
    const rawLines = String(rawText || '').split(/\r?\n/);
    const existingSet = new Set(
      (store.adminData?.items || []).map((u) => String(u.username || '').trim().toLowerCase())
    );
    const seenInBatch = new Set();
    const parsed = [];

    rawLines.forEach((raw, idx) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const cols = trimmed.split(/[,，\t]/).map((s) => s.trim());
      const [username = '', displayName = '', classGroup = '', studentNo = '', password = ''] = cols;
      const issues = [];
      if (!username) issues.push('缺少账号');
      else if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) issues.push('账号需 3-32 位字母/数字/._-');
      else {
        const key = username.toLowerCase();
        if (existingSet.has(key)) issues.push('账号已存在');
        if (seenInBatch.has(key)) issues.push('与本批前文重名');
        seenInBatch.add(key);
      }
      if (!displayName) issues.push('缺少姓名');
      if (password && password.length < 6) issues.push('初始密码不足 6 位');
      if (!password && cols.length >= 5) issues.push('缺少初始密码');
      if (cols.length < 2) issues.push('列数不足（至少需账号、姓名）');

      parsed.push({
        line: idx + 1,
        raw: trimmed,
        username,
        displayName,
        classGroup,
        studentNo,
        password,
        ok: issues.length === 0,
        error: issues.join('；'),
      });
    });
    return parsed;
  }

  function openBulkUsersModal() {
    const sample = 'stu001,张航,轨道2401班,2024001,123456\nstu002,李天,轨道2401班,2024002,123456';
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">批量导入学员账号</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-body">
        <div class="pf-info-box">每行一名学员，支持英文逗号、中文逗号或制表符分隔，格式：<code>账号,姓名,班级,学号,初始密码</code>（初始密码至少 6 位，首次登录强制改密）。建议先点「预检名单」排查重名与格式问题。</div>
        <textarea id="pfBulkText" class="pf-textarea" style="min-height:150px;font-family:var(--mono);" placeholder="${escapeHtml(sample)}"></textarea>
        <div id="pfBulkNotice" class="pf-info-box hidden"></div>
        <div id="pfBulkErr" class="pf-error hidden" role="alert" aria-live="assertive"></div>
        <div id="pfBulkResult" class="hidden"></div>
      </div>
      <div class="pf-modal-foot">
        <button type="button" id="pfBulkPrecheck" class="pf-btn">预检名单</button>
        <div class="pf-actions">
          <button type="button" id="pfBulkCancel" class="pf-btn pf-btn-ghost">关闭</button>
          <button type="button" id="pfBulkSubmit" class="pf-btn pf-btn-primary">开始批量导入</button>
        </div>
      </div>
    `,
      { sizeClass: 'pf-modal-md' }
    );

    const textArea = sub.querySelector('#pfBulkText');
    const noticeBox = sub.querySelector('#pfBulkNotice');
    const errBox = sub.querySelector('#pfBulkErr');
    const resBox = sub.querySelector('#pfBulkResult');

    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfBulkCancel').onclick = closeSubOverlay;

    function runPrecheck() {
      clearFormError(errBox);
      noticeBox.classList.add('hidden');
      const parsed = parseBulkTextLines(textArea.value);
      if (!parsed.length) {
        resBox.classList.add('hidden');
        return showFormError(errBox, '请先粘贴或输入至少一行学员名单', textArea);
      }
      const okCount = parsed.filter((r) => r.ok).length;
      const badCount = parsed.length - okCount;
      const rows = parsed
        .map(
          (r) => `
          <tr>
            <td>第 ${r.line} 行</td>
            <td>${escapeHtml(r.username || '—')}</td>
            <td>${escapeHtml(r.displayName || '—')}</td>
            <td>${escapeHtml(r.classGroup || '—')}</td>
            <td>${r.ok ? '<span class="pf-chip pass">预检通过</span>' : `<span class="pf-chip fail">${escapeHtml(r.error)}</span>`}</td>
          </tr>`
        )
        .join('');
      resBox.innerHTML = `
        <div class="pf-info-box pf-between-row" style="margin-bottom:8px;">
          <span>预检完成：共 ${parsed.length} 行，通过 <strong>${okCount}</strong> 行，待修正 <strong>${badCount}</strong> 行。</span>
          ${badCount > 0 && okCount > 0 ? `<button type="button" id="pfBulkKeepValid" class="pf-btn pf-btn-sm">仅保留通过行</button>` : ''}
        </div>
        <div class="pf-table-wrap"><table class="pf-table"><thead><tr><th>行号</th><th>账号</th><th>姓名</th><th>班级</th><th>预检结果</th></tr></thead><tbody>${rows}</tbody></table></div>
      `;
      resBox.classList.remove('hidden');
      const keepValid = resBox.querySelector('#pfBulkKeepValid');
      if (keepValid) {
        keepValid.onclick = () => {
          textArea.value = parsed.filter((r) => r.ok).map((r) => r.raw).join('\n');
          runPrecheck();
          textArea.focus();
        };
      }
    }

    sub.querySelector('#pfBulkPrecheck').onclick = runPrecheck;

    sub.querySelector('#pfBulkSubmit').onclick = async () => {
      clearFormError(errBox);
      noticeBox.classList.add('hidden');
      const rawText = textArea.value;
      const rawLines = rawText.split(/\r?\n/);
      const nonEmptyLines = rawLines
        .map((raw, idx) => ({ line: idx + 1, raw: raw.trim() }))
        .filter((x) => x.raw);
      if (!nonEmptyLines.length) return showFormError(errBox, '请先输入要导入的学员名单', textArea);

      const submitBtn = sub.querySelector('#pfBulkSubmit');
      submitBtn.disabled = true;
      submitBtn.textContent = '导入中…';
      try {
        const res = await apiFetch('/api/admin/users/bulk', { method: 'POST', body: { text: rawText } });
        const results = res.results || [];
        const failedRawLines = [];
        results.forEach((r, idx) => {
          if (r.ok) return;
          const byExactLine = rawLines[(Number(r.line) || 0) - 1]?.trim();
          const byOrder = nonEmptyLines[idx]?.raw;
          const picked =
            byExactLine && (!r.username || byExactLine.includes(r.username))
              ? byExactLine
              : byOrder || byExactLine || '';
          if (picked) failedRawLines.push(picked);
        });

        const rows = results
          .map(
            (r) => `
          <tr>
            <td>第 ${r.line} 行</td>
            <td>${escapeHtml(r.username)}</td>
            <td>${escapeHtml(r.displayName || '—')}</td>
            <td>${r.ok ? '<span class="pf-chip pass">创建成功</span>' : `<span class="pf-chip fail">${escapeHtml(r.error)}</span>`}</td>
          </tr>`
          )
          .join('');
        resBox.innerHTML = `
          <div class="pf-info-box pf-between-row" style="margin-bottom:8px;">
            <span>导入完成：成功 <strong>${res.createdCount}</strong> 人，失败 <strong>${res.failedCount}</strong> 人。</span>
            ${failedRawLines.length ? `<button type="button" id="pfBulkEditFailed" class="pf-btn pf-btn-sm pf-btn-primary">仅编辑失败行并重试（${failedRawLines.length} 行）</button>` : ''}
          </div>
          <div class="pf-table-wrap"><table class="pf-table"><thead><tr><th>行号</th><th>账号</th><th>姓名</th><th>结果</th></tr></thead><tbody>${rows}</tbody></table></div>
        `;
        resBox.classList.remove('hidden');

        const editFailedBtn = resBox.querySelector('#pfBulkEditFailed');
        if (editFailedBtn) {
          editFailedBtn.onclick = () => {
            textArea.value = failedRawLines.join('\n');
            noticeBox.textContent = `已剔除 ${res.createdCount} 条已成功行，仅保留 ${failedRawLines.length} 条失败行。修正后点击「开始批量导入」即可重试，不会重复提交成功行。`;
            noticeBox.classList.remove('hidden');
            textArea.focus();
          };
        }
        if (res.createdCount > 0) {
          await fetchAndRenderAdminTab(document.getElementById('pfModalBody'));
        }
      } catch (err) {
        showFormError(errBox, err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '开始批量导入';
      }
    };
  }

  function openResetPasswordModal(user) {
    if (!user) return;
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">重置密码 · ${escapeHtml(user.displayName)} (${escapeHtml(user.username)})</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-body">
        <div class="pf-info-box">重置密码将立即使该账号所有已登录会话失效。</div>
        <form id="pfResetPwForm" class="pf-form-grid">
          <div class="pf-field pf-full">
            <label for="pfRpInput">新临时密码（手动输入至少 6 位，或点击右侧随机生成）</label>
            <div style="display:flex;gap:8px;">
              <input id="pfRpInput" class="pf-input" name="newPassword" minlength="6" style="flex:1;font-family:var(--mono);" placeholder="输入临时密码" />
              <button type="button" id="pfRpRandBtn" class="pf-btn pf-btn-sm">生成随机密码</button>
            </div>
          </div>
          <div class="pf-field pf-full">
            <label class="pf-toggle-label">
              <input type="checkbox" id="pfRpMustChange" checked />
              <span>要求该账号下次登录时强制修改密码</span>
            </label>
          </div>
          <div id="pfRpErr" class="pf-error pf-full hidden"></div>
          <div id="pfRpDone" class="pf-info-box pf-full hidden"></div>
          <div class="pf-full" style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" id="pfRpCancel" class="pf-btn pf-btn-ghost">关闭</button>
            <button type="submit" class="pf-btn pf-btn-primary">确认重置密码</button>
          </div>
        </form>
      </div>
    `,
      { sizeClass: 'pf-modal-sm' }
    );

    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfRpCancel').onclick = closeSubOverlay;

    const input = sub.querySelector('#pfRpInput');
    const errBox = sub.querySelector('#pfRpErr');
    const doneBox = sub.querySelector('#pfRpDone');

    async function submitReset(generateRandom) {
      errBox.classList.add('hidden');
      doneBox.classList.add('hidden');
      try {
        const mustChangePassword = sub.querySelector('#pfRpMustChange').checked;
        const payload = generateRandom
          ? { generateRandom: true, mustChangePassword }
          : { newPassword: input.value, mustChangePassword };
        const res = await apiFetch(`/api/admin/users/${user.id}/reset-password`, {
          method: 'POST',
          body: payload,
        });
        input.value = res.temporaryPassword;
        doneBox.innerHTML = `密码已重置为：<code style="font-family:var(--mono);font-weight:700;">${escapeHtml(res.temporaryPassword)}</code>（请妥善告知本人）`;
        doneBox.classList.remove('hidden');
        toast(`已重置 ${user.username} 的密码`);
        await fetchAndRenderAdminTab(document.getElementById('pfModalBody'));
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    }

    sub.querySelector('#pfRpRandBtn').onclick = () => submitReset(true);
    sub.querySelector('#pfResetPwForm').onsubmit = (e) => {
      e.preventDefault();
      submitReset(false);
    };
  }

  function openDeleteUserModal(user) {
    if (!user) return;
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">彻底删除账号 · ${escapeHtml(user.username)}</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">取消</button>
      </div>
      <div class="pf-modal-body">
        <div class="pf-error">警告：彻底删除账号将级联清除该账号名下的全部训练记录（${user.recordCount} 条）且不可恢复。若只需禁止其登录同时保留成绩记录，请使用「停用」。</div>
        <div class="pf-field">
          <label for="pfDelUserConfirm">请输入该账号名 <strong>${escapeHtml(user.username)}</strong> 以确认删除：</label>
          <input id="pfDelUserConfirm" class="pf-input" placeholder="${escapeHtml(user.username)}" />
        </div>
        <div id="pfDelUserErr" class="pf-error hidden"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="pfDelUserCancel" class="pf-btn pf-btn-ghost">取消</button>
          <button type="button" id="pfDelUserGo" class="pf-btn pf-btn-danger">确认彻底删除</button>
        </div>
      </div>
    `,
      { sizeClass: 'pf-modal-sm' }
    );

    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfDelUserCancel').onclick = closeSubOverlay;
    sub.querySelector('#pfDelUserGo').onclick = async () => {
      const errBox = sub.querySelector('#pfDelUserErr');
      errBox.classList.add('hidden');
      const confirmUsername = sub.querySelector('#pfDelUserConfirm').value.trim();
      try {
        await apiFetch(`/api/admin/users/${user.id}`, {
          method: 'DELETE',
          body: { confirmUsername },
        });
        closeSubOverlay();
        toast(`已彻底删除账号 ${user.username}`);
        await fetchAndRenderAdminTab(document.getElementById('pfModalBody'));
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Bootstrap & Bridge Event Binding
  // ---------------------------------------------------------------------------
  async function handleSimulationFinished(payload) {
    if (!payload || payload.replayMode) return;
    const fp = computeRunFingerprint(payload);
    if (fp === store.lastArchivedFingerprint) return;

    const recordPayload = buildRecordPayloadFromEvent(payload);

    if (!store.authenticated || !store.user || store.user.mustChangePassword) {
      store.pendingGuestClaim = recordPayload;
      store.saveState = {
        status: 'guest',
        fp,
        payload: recordPayload,
        error: '',
        recordId: null,
        dismissed: false,
      };
      renderGuestClaimBanner();
      return;
    }

    store.savingInFlight = true;
    store.saveState = {
      status: 'saving',
      fp,
      payload: recordPayload,
      error: '',
      recordId: null,
      dismissed: false,
    };
    renderGuestClaimBanner();

    try {
      const res = await submitRecordIdempotent(recordPayload);
      store.lastArchivedFingerprint = fp;
      store.pendingGuestClaim = null;
      store.saveState = {
        status: 'saved',
        fp,
        payload: recordPayload,
        error: '',
        recordId: res?.record?.id || null,
        dismissed: false,
      };
      toast('已自动保存本次训练记录');
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        store.authenticated = false;
        store.user = null;
        store.pendingGuestClaim = recordPayload;
        store.saveState = {
          status: 'expired',
          fp,
          payload: recordPayload,
          error: '登录已过期，重新登录后可直接保存（自动去重）',
          recordId: null,
          dismissed: false,
        };
        renderHeaderControls();
      } else {
        store.saveState = {
          status: 'failed',
          fp,
          payload: recordPayload,
          error: err.message || '网络异常，请重试保存',
          recordId: null,
          dismissed: false,
        };
        toast(`训练记录保存失败：${err.message}`);
      }
    } finally {
      store.savingInFlight = false;
      renderGuestClaimBanner();
    }
  }

  function observeDebriefPanel() {
    const debrief = document.getElementById('debriefPanel');
    if (!debrief || debriefObserver) return;
    debriefObserver = new MutationObserver(() => {
      const notice = getActiveSaveNotice();
      if (notice && !debrief.classList.contains('hidden') && !debrief.querySelector('#pfDebriefSaveBar')) {
        renderDebriefSaveBar(notice);
      }
    });
    debriefObserver.observe(debrief, { attributes: true, attributeFilter: ['class'], childList: true });
  }

  async function initPlatform() {
    bridge = window.__PERIGEE_BRIDGE__;
    if (!bridge) return;

    bridge.on('taskLoaded', () => {
      store.attemptStartedAt = Date.now();
      store.usedReferenceAnswer = false;
      store.usedPrincipleGuide = false;
      store.lastArchivedFingerprint = null;
      store.pendingGuestClaim = null;
      store.saveState = null;
      renderGuestClaimBanner();
    });

    bridge.on('auxiliary', (ev) => {
      if (ev?.kind === 'answer') store.usedReferenceAnswer = true;
      if (ev?.kind === 'principle') store.usedPrincipleGuide = true;
    });

    bridge.on('simulationFinished', handleSimulationFinished);
    observeDebriefPanel();
    window.addEventListener('keydown', handleDialogKeydown, true);

    try {
      const me = await apiFetch('/api/auth/me');
      store.authenticated = Boolean(me.authenticated);
      store.user = me.user || null;
      store.allowSelfRegister = Boolean(me.allowSelfRegister);
      store.kernelVersion = me.kernelVersion || '';
      store.dbInfo = me.dbInfo || null;
    } catch {
      store.authenticated = false;
      store.user = null;
    }

    renderHeaderControls();

    const params = new URLSearchParams(window.location.search);
    const replayParam = params.get('replay');
    const replayId = replayParam && /^\d+$/.test(replayParam) ? Number(replayParam) : null;

    if (store.user?.mustChangePassword) {
      if (replayId) store.pendingReplayId = replayId;
      openForcePasswordModal();
      return;
    }

    if (replayId) {
      try {
        window.Train?.hideHome?.();
      } catch {
        // ignore
      }
      await openReplayById(replayId);
    }
  }

  function bootWhenBridgeReady() {
    const b = window.__PERIGEE_BRIDGE__;
    if (b && b.ready) {
      initPlatform();
    } else if (b) {
      b.on('ready', initPlatform);
    } else {
      window.addEventListener('load', () => {
        const loadedBridge = window.__PERIGEE_BRIDGE__;
        if (!loadedBridge) return;
        if (loadedBridge.ready) initPlatform();
        else loadedBridge.on('ready', initPlatform);
      });
    }
  }

  bootWhenBridgeReady();
})();
