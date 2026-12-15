(function () {
  'use strict';

  const DIFF_LABELS = { easy: '入门', medium: '标准', hard: '挑战' };
  const CTRL_LABELS = { basic: '入门控制', pro: '进阶控制' };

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
    pendingReplayId: null,
    preReplaySnapshot: null,
    activeReplayRecord: null,
    activeReplayDrift: false,
    modalTab: 'records',
    modalOpen: false,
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
    showMissionBreakdown: false,
    adminQuery: { q: '', classGroup: '', role: '', status: '' },
    adminData: { items: [], classGroups: [], dbInfo: null },
  };

  let bridge = null;
  let replayLockObserver = null;

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
      scenarioName: payload.scenarioName || payload.scenarioType,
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

  // ---------------------------------------------------------------------------
  // Header Mount
  // ---------------------------------------------------------------------------
  // A second tab can replace the session while a credential or replay is open.
  const authChanges = typeof BroadcastChannel === 'function' ? new BroadcastChannel('perigee-account') : null;
  if (authChanges) authChanges.onmessage = () => {
    if (store.user?.role !== 'instructor') return;
    closeSubOverlay();
    closeOverlay();
    if (store.activeReplayRecord?.agentReplay) exitReplayMode();
    window.location.reload();
  };

  function openAgents(resume) {
    if (store.user?.role !== 'instructor') return;
    if (store.user.mustChangePassword) return openForcePasswordModal();
    if (!window.PerigeeAgents) return toast('评测模块未加载，请刷新页面');
    window.PerigeeAgents.open({ mountOverlay, closeOverlay, apiFetch, escapeHtml, formatDateTime,
      user: store.user, resume: resume?.sessionId ? resume : null, play: enterReplayWithRecord });
  }

  window.orbitAccount = () => store.user?.id;
  function renderHeaderControls() {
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
      group.innerHTML = `
        <button type="button" id="pfBtnHeaderLogin" class="pf-btn pf-btn-primary">登录 / 注册</button>
      `;
      group.querySelector('#pfBtnHeaderLogin').onclick = () => openAuthModal('login');
      return;
    }

    const u = store.user;
    const initial = escapeHtml((u.displayName || u.username || '?').slice(0, 1).toUpperCase());
    const roleLabel = u.role === 'instructor' ? '教员' : '学员';
    const roleCls = u.role === 'instructor' ? 'instructor' : '';
    const adminBtn =
      u.role === 'instructor'
        ? `<button type="button" id="pfBtnHeaderAdmin" class="pf-btn pf-hide-sm">学员管理</button><button type="button" class="pf-btn pf-hide-sm" data-agents>Agent 评测</button>`
        : '';

    group.innerHTML = `
      <button type="button" id="pfBtnHeaderRecords" class="pf-btn pf-hide-sm">训练记录</button>
      ${adminBtn}
      <button type="button" id="pfBtnUserPill" class="pf-user-pill" title="打开个人中心与训练档案">
        <span class="pf-avatar">${initial}</span>
        <span>${escapeHtml(u.displayName)}</span>
        <span class="pf-role-tag ${roleCls}">${roleLabel}</span>
      </button>
    `;

    group.querySelector('#pfBtnHeaderRecords').onclick = () => openManagementModal('records');
    const adm = group.querySelector('#pfBtnHeaderAdmin');
    if (adm) group.querySelector('[data-agents]').onclick = openAgents;
    if (adm) adm.onclick = () => openManagementModal('admin');
    group.querySelector('#pfBtnUserPill').onclick = () => openManagementModal('profile');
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

    banner.innerHTML = `
      <div class="pf-banner-left">
        <span class="pf-banner-badge">${r.agentReplay ? '评测回放' : '训练回放'} · 只读</span>
        <span class="pf-banner-badge ${statusCls}">${escapeHtml(scoreText)}</span>
        ${driftChip}
        <strong>${escapeHtml(ownerText)}</strong>
        <span class="pf-banner-meta">${escapeHtml(r.scenarioName)}${r.bodyName ? ` / ${escapeHtml(r.bodyName)}` : ''}${r.agentReplay ? '' : ' · 题号 ' + escapeHtml(r.seed)} · ${escapeHtml(formatDateTime(r.createdAt))}</span>
      </div>
      <div class="pf-banner-actions">
        <button type="button" id="pfReplayRestart" class="pf-btn pf-btn-sm">重头播放</button>
        <button type="button" id="pfReplayDetail" class="pf-btn pf-btn-sm">复盘与评语</button>
        <button type="button" id="pfReplayCopyLink" class="pf-btn pf-btn-sm">复制链接</button>
        <button type="button" id="pfReplayFork" class="pf-btn pf-btn-sm pf-btn-primary">基于此方案再次训练</button>
        <button type="button" id="pfReplayExit" class="pf-btn pf-btn-sm pf-btn-danger">退出回放</button>
      </div>
    `;

    banner.querySelector('#pfReplayRestart').onclick = () => bridge.restartReplay();
    if (r.agentReplay) {
      for (const key of ['Detail', 'CopyLink', 'Fork']) banner.querySelector('#pfReplay' + key).remove();
      const exit = banner.querySelector('#pfReplayExit');
      exit.textContent = '返回评测中心';
      exit.onclick = () => { exitReplayMode(); openAgents(r.resume); };
      return;
    }
    banner.querySelector('#pfReplayDetail').onclick = () => openRecordDetailModal(r.id);
    banner.querySelector('#pfReplayCopyLink').onclick = () => copyReplayLink(r.id);
    banner.querySelector('#pfReplayFork').onclick = () => forkReplayToTraining();
    banner.querySelector('#pfReplayExit').onclick = () => exitReplayMode();
  }

  function renderGuestClaimBanner() {
    let banner = document.getElementById('platformClaimBanner');
    if (!store.authenticated || !store.pendingGuestClaim || store.activeReplayRecord || store.user?.mustChangePassword) {
      if (banner) banner.remove();
      return;
    }
    const stage = document.querySelector('main .stage');
    if (!stage) return;
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'platformClaimBanner';
      stage.insertBefore(banner, stage.firstChild);
    }

    const c = store.pendingGuestClaim;
    banner.innerHTML = `
      <div class="pf-banner-left">
        <span class="pf-banner-badge pass">待认领仿真</span>
        <span>是否将刚完成的「${escapeHtml(c.scenarioName)} · ${escapeHtml(c.seed)}」归档到你的训练记录？</span>
      </div>
      <div class="pf-banner-actions">
        <button type="button" id="pfClaimConfirm" class="pf-btn pf-btn-sm pf-btn-primary">归档到我的记录</button>
        <button type="button" id="pfClaimDismiss" class="pf-btn pf-btn-sm pf-btn-ghost">忽略</button>
      </div>
    `;

    banner.querySelector('#pfClaimConfirm').onclick = async () => {
      try {
        await apiFetch('/api/records', { method: 'POST', body: store.pendingGuestClaim });
        store.pendingGuestClaim = null;
        renderGuestClaimBanner();
        toast('已将本次仿真结果归档到你的训练记录');
      } catch (err) {
        toast(err.message);
      }
    };
    banner.querySelector('#pfClaimDismiss').onclick = () => {
      store.pendingGuestClaim = null;
      renderGuestClaimBanner();
    };
  }

  async function copyReplayLink(recordId) {
    const url = `${window.location.origin}/?replay=${recordId}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast('已复制训练回放直达链接');
        return;
      }
    } catch {
      // fallback below
    }
    window.prompt('请复制以下训练回放链接：', url);
  }

  function enterReplayWithRecord(record) {
    if (!bridge || !record) return;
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
    renderGuestClaimBanner();
    closeOverlay();
    applyReplayDomLock(true);
    renderReplayBanner();
    syncUrlReplayParam(record.agentReplay ? null : record.id);
    if (res.drift) {
      toast('提示：物理内核版本已更新，历史成绩以归档为准');
    }
  }

  function exitReplayMode() {
    if (!store.activeReplayRecord) return;
    const snap = store.preReplaySnapshot;
    store.activeReplayRecord = null;
    store.activeReplayDrift = false;
    store.preReplaySnapshot = null;
    applyReplayDomLock(false);
    renderReplayBanner();
    syncUrlReplayParam(null);
    bridge.exitReplay(snap);
    toast('已退出训练回放，恢复原工作台现场');
  }

  function forkReplayToTraining() {
    if (!store.activeReplayRecord) return;
    store.activeReplayRecord = null;
    store.activeReplayDrift = false;
    store.preReplaySnapshot = null;
    applyReplayDomLock(false);
    renderReplayBanner();
    syncUrlReplayParam(null);
    bridge.forkReplayToPlanning();
  }

  async function openReplayById(recordId) {
    if (!store.authenticated) {
      store.pendingReplayId = recordId;
      openAuthModal('login', '请登录后查看该训练回放');
      return;
    }
    if (store.user?.mustChangePassword) {
      store.pendingReplayId = recordId;
      openForcePasswordModal();
      return;
    }
    try {
      const data = await apiFetch(`/api/records/${recordId}`);
      enterReplayWithRecord(data.record);
    } catch (err) {
      syncUrlReplayParam(null);
      toast(err.message || '无法查看该训练记录');
    }
  }

  // ---------------------------------------------------------------------------
  // Overlay / Dialog Helpers
  // ---------------------------------------------------------------------------
  function closeOverlay() {
    const el = document.getElementById('platformOverlay');
    if (el) el.remove();
    store.modalOpen = false;
    updateModalOpenFlag();
  }

  function closeSubOverlay() {
    const el = document.getElementById('platformSubOverlay');
    if (el) el.remove();
    updateModalOpenFlag();
  }

  function mountOverlay(html, { sizeClass = '', dismissible = true } = {}) {
    closeOverlay();
    if (bridge && bridge.getState().simStatus === 'running') {
      bridge.pauseSimulation();
    }
    const backdrop = document.createElement('div');
    backdrop.id = 'platformOverlay';
    backdrop.className = 'pf-overlay';
    backdrop.innerHTML = `<div class="pf-modal ${sizeClass}" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissible) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeOverlay();
      });
    }
    document.body.appendChild(backdrop);
    store.modalOpen = true;
    updateModalOpenFlag();
    return backdrop;
  }

  function mountSubOverlay(html, { sizeClass = 'pf-modal-md', dismissible = true } = {}) {
    closeSubOverlay();
    const backdrop = document.createElement('div');
    backdrop.id = 'platformSubOverlay';
    backdrop.className = 'pf-suboverlay';
    backdrop.innerHTML = `<div class="pf-modal ${sizeClass}" role="dialog" aria-modal="true">${html}</div>`;
    if (dismissible) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeSubOverlay();
      });
    }
    document.body.appendChild(backdrop);
    updateModalOpenFlag();
    return backdrop;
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
          ? `<div class="pf-info-box">当前系统由教员统一创建账号，若无账号请联系教员开通。</div>`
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
        errBox.classList.add('hidden');
        const fd = new FormData(form);
        const body = Object.fromEntries(fd.entries());
        try {
          const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
          const res = await apiFetch(endpoint, { method: 'POST', body });
          authChanges?.postMessage('changed');
          store.authenticated = true;
          store.user = res.user;
          closeOverlay();
          renderHeaderControls();
          toast(`欢迎回来，${res.user.displayName}`);

          if (res.user.mustChangePassword) {
            openForcePasswordModal();
            return;
          }
          await handlePostLoginActions();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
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
        closeOverlay();
        renderHeaderControls();
        toast('密码修改成功');
        await handlePostLoginActions();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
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
    if (store.activeReplayRecord) {
      exitReplayMode();
    }
    closeSubOverlay();
    closeOverlay();
    renderHeaderControls();
    renderGuestClaimBanner();
    authChanges?.postMessage('changed');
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
    const adminTab = isInstr
      ? `<button type="button" class="pf-tab-btn" data-pf-tab="admin" aria-selected="${store.modalTab === 'admin'}">学员管理</button><button type="button" class="pf-tab-btn" data-agents>Agent 评测</button>`
      : '';
    const overlay = mountOverlay(`
      <div class="pf-modal-head">
        <div class="pf-modal-title">
          <span>近地点 · 实训档案与管理中心</span>
          <span class="pf-role-tag ${isInstr ? 'instructor' : ''}">${isInstr ? '教员' : '学员'} · ${escapeHtml(store.user.displayName)}</span>
        </div>
        <button type="button" id="pfModalClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-tabs">
        <button type="button" class="pf-tab-btn" data-pf-tab="records" aria-selected="${store.modalTab === 'records'}">训练记录</button>
        <button type="button" class="pf-tab-btn" data-pf-tab="profile" aria-selected="${store.modalTab === 'profile'}">个人中心</button>
        ${adminTab}
      </div>
      <div id="pfModalBody" class="pf-modal-body">
        <div class="pf-info-box">正在加载数据…</div>
      </div>
    `);

    if (isInstr) overlay.querySelector('[data-agents]').onclick = openAgents;
    overlay.querySelector('#pfModalClose').onclick = closeOverlay;
    overlay.querySelectorAll('[data-pf-tab]').forEach((btn) => {
      btn.onclick = async () => {
        store.modalTab = btn.dataset.pfTab;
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

  async function fetchAndRenderRecordsTab(bodyEl) {
    const isInstr = store.user.role === 'instructor';
    const q = store.recordsQuery;
    const statsParams = new URLSearchParams();
    if (isInstr && q.userId) statsParams.set('userId', q.userId);
    if (isInstr && q.classGroup) statsParams.set('classGroup', q.classGroup);

    const requests = [
      apiFetch(`/api/records?${buildRecordsQueryString(true)}`),
      apiFetch(`/api/stats/summary?${statsParams.toString()}`),
    ];
    if (isInstr) {
      requests.push(apiFetch('/api/admin/users'));
    }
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
          `<option value="${escapeHtml(k)}" ${q.scenarioType === k ? 'selected' : ''}>${escapeHtml(meta.name)}</option>`
      )
      .join('');

    let instrFilters = '';
    if (isInstr) {
      const classes = store.adminData?.classGroups || [];
      const users = store.adminData?.items || [];
      instrFilters = `
        <select id="pfRecClass" class="pf-select">
          <option value="">全部班级</option>
          <option value="__NONE__" ${q.classGroup === '__NONE__' ? 'selected' : ''}>未分班</option>
          ${classes.map((c) => `<option value="${escapeHtml(c)}" ${q.classGroup === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
        <select id="pfRecUser" class="pf-select">
          <option value="">全部学员</option>
          ${users.map((u) => `<option value="${u.id}" ${String(q.userId) === String(u.id) ? 'selected' : ''}>${escapeHtml(u.displayName)} (${escapeHtml(u.username)})</option>`).join('')}
        </select>
      `;
    }

    const passRateText = s.passRate !== null && s.passRate !== undefined ? `${s.passRate}%` : '—';
    const avgScoreText = s.avgScore !== null && s.avgScore !== undefined ? `${s.avgScore}` : '—';

    const missionGridHtml = (s.byScenario || []).length
      ? (s.byScenario || [])
          .map(
            (m) => `
          <div class="pf-mission-stat">
            <strong>${escapeHtml(m.scenarioName)}</strong>
            <span class="pf-kpi-sub">训练 ${m.attempts} 次 · 常规达标 ${m.passed}/${m.scoredAttempts} (${m.passRate !== null ? m.passRate + '%' : '—'})</span>
            <span class="pf-kpi-sub">最高分 ${m.bestScore !== null ? m.bestScore : '—'}</span>
          </div>`
          )
          .join('')
      : `<div class="pf-kpi-sub">暂无分科目统计数据</div>`;

    const items = store.recordsData?.items || [];
    const total = store.recordsData?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / q.pageSize));

    const rowsHtml = items.length
      ? items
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
            const taskTitle = `${r.mode === 'lesson' ? `引导第${r.lessonStage || 1}步` : r.scenarioName}${r.bodyName ? ` / ${r.bodyName}` : ''}`;

            return `
              <tr>
                <td>${escapeHtml(formatDateTime(r.createdAt))}</td>
                ${ownerCell}
                <td>
                  <div><strong>${escapeHtml(taskTitle)}</strong></div>
                  <div class="pf-kpi-sub">${escapeHtml(DIFF_LABELS[r.difficulty] || r.difficulty)} · 题号 ${escapeHtml(r.seed)} · ${escapeHtml(CTRL_LABELS[r.controlMode] || r.controlMode)}</div>
                </td>
                <td>
                  <div>${statusChip}</div>
                  <div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px;">${auxFlags}</div>
                </td>
                <td>
                  <div>燃耗 ${r.totalFuelUsed !== null ? r.totalFuelUsed.toFixed(2) : '—'} kg</div>
                  <div class="pf-kpi-sub">耗时 ${escapeHtml(formatDuration(r.planningDurationSec))}</div>
                </td>
                <td>
                  <div class="pf-actions">
                    <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-rec-replay="${r.id}">回放</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-rec-detail="${r.id}">详情</button>
                    <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-rec-copy="${r.id}">链接</button>
                    ${deleteBtn}
                  </div>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="${isInstr ? 6 : 5}" style="text-align:center;padding:24px;color:#8aa0b8;">暂无符合筛选条件的训练记录</td></tr>`;

    bodyEl.innerHTML = `
      <div class="pf-kpi-grid">
        <div class="pf-kpi-card">
          <span class="pf-kpi-label">总训练记录</span>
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
          <span class="pf-kpi-label">已练科目数</span>
          <span class="pf-kpi-value">${s.distinctMissions ?? 0} / 15</span>
          <span class="pf-kpi-sub">累计规划 ${escapeHtml(formatDuration(s.totalPlanningSec))}</span>
        </div>
      </div>

      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">分科目训练分布</span>
          <button type="button" id="pfToggleMissionGrid" class="pf-btn pf-btn-sm pf-btn-ghost">${store.showMissionBreakdown ? '收起分布' : '展开分布'}</button>
        </div>
        <div id="pfMissionGridWrap" class="${store.showMissionBreakdown ? '' : 'hidden'}">
          <div class="pf-mission-grid">${missionGridHtml}</div>
        </div>
      </div>

      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">训练记录检索与导出</span>
          <div class="pf-actions">
            <button type="button" id="pfRecResetFilters" class="pf-btn pf-btn-sm pf-btn-ghost">清空筛选</button>
            <a id="pfRecExportCsv" class="pf-btn pf-btn-sm" href="/api/records/export.csv?${escapeHtml(buildRecordsQueryString(false))}" download="perigee-training-records.csv">导出 CSV</a>
          </div>
        </div>
        <div class="pf-filters">
          <input id="pfRecQ" class="pf-input" value="${escapeHtml(q.q)}" placeholder="搜索姓名/账号/题号/笔记/评语" style="min-width:200px;flex:1;" />
          ${instrFilters}
          <select id="pfRecMode" class="pf-select">
            <option value="">全部模式</option>
            <option value="lesson" ${q.mode === 'lesson' ? 'selected' : ''}>引导课程</option>
            <option value="practice" ${q.mode === 'practice' ? 'selected' : ''}>自由实训</option>
          </select>
          <select id="pfRecScenario" class="pf-select">
            <option value="">全部科目</option>
            ${scenarioOptions}
          </select>
          <select id="pfRecDiff" class="pf-select">
            <option value="">全部难度</option>
            <option value="easy" ${q.difficulty === 'easy' ? 'selected' : ''}>入门</option>
            <option value="medium" ${q.difficulty === 'medium' ? 'selected' : ''}>标准</option>
            <option value="hard" ${q.difficulty === 'hard' ? 'selected' : ''}>挑战</option>
          </select>
          <select id="pfRecPassed" class="pf-select">
            <option value="">全部结果</option>
            <option value="1" ${q.passed === '1' ? 'selected' : ''}>达标</option>
            <option value="0" ${q.passed === '0' ? 'selected' : ''}>未达标</option>
          </select>
          <select id="pfRecExp" class="pf-select">
            <option value="">常规+实验</option>
            <option value="0" ${q.experiment === '0' ? 'selected' : ''}>仅常规实训</option>
            <option value="1" ${q.experiment === '1' ? 'selected' : ''}>仅实验模式</option>
          </select>
          <input id="pfRecFrom" type="date" class="pf-input" value="${escapeHtml(q.dateFrom)}" title="开始日期" />
          <input id="pfRecTo" type="date" class="pf-input" value="${escapeHtml(q.dateTo)}" title="结束日期" />
          <button type="button" id="pfRecApply" class="pf-btn pf-btn-primary pf-btn-sm">查询</button>
        </div>

        <div class="pf-table-wrap">
          <table class="pf-table">
            <thead>
              <tr>
                <th>训练时间</th>
                ${isInstr ? '<th>学员</th>' : ''}
                <th>训练任务</th>
                <th>结果与辅助标记</th>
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

    bodyEl.querySelector('#pfToggleMissionGrid').onclick = () => {
      store.showMissionBreakdown = !store.showMissionBreakdown;
      bodyEl.querySelector('#pfMissionGridWrap').classList.toggle('hidden', !store.showMissionBreakdown);
      bodyEl.querySelector('#pfToggleMissionGrid').textContent = store.showMissionBreakdown ? '收起分布' : '展开分布';
    };

    const applyFilters = async () => {
      q.q = bodyEl.querySelector('#pfRecQ').value.trim();
      if (isInstr) {
        q.classGroup = bodyEl.querySelector('#pfRecClass').value;
        q.userId = bodyEl.querySelector('#pfRecUser').value;
      }
      q.mode = bodyEl.querySelector('#pfRecMode').value;
      q.scenarioType = bodyEl.querySelector('#pfRecScenario').value;
      q.difficulty = bodyEl.querySelector('#pfRecDiff').value;
      q.passed = bodyEl.querySelector('#pfRecPassed').value;
      q.experiment = bodyEl.querySelector('#pfRecExp').value;
      q.dateFrom = bodyEl.querySelector('#pfRecFrom').value;
      q.dateTo = bodyEl.querySelector('#pfRecTo').value;
      q.page = 1;
      await fetchAndRenderRecordsTab(bodyEl);
    };

    bodyEl.querySelector('#pfRecApply').onclick = applyFilters;
    bodyEl.querySelector('#pfRecQ').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyFilters();
    });
    bodyEl.querySelector('#pfRecResetFilters').onclick = async () => {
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
      btn.onclick = () => openReplayById(Number(btn.dataset.recReplay));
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

      const modal = mountSubOverlay(`
        <div class="pf-modal-head">
          <div class="pf-modal-title">训练记录详情 #${r.id} · ${escapeHtml(r.scenarioName)}</div>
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
              <strong style="font-size:15px;">${escapeHtml(r.mode === 'lesson' ? `引导第${r.lessonStage || 1}步` : r.scenarioName)}${r.bodyName ? ` / ${escapeHtml(r.bodyName)}` : ''}</strong>
              <span class="pf-kpi-sub">${escapeHtml(DIFF_LABELS[r.difficulty] || r.difficulty)} · ${escapeHtml(r.seed)} · ${escapeHtml(CTRL_LABELS[r.controlMode] || r.controlMode)}</span>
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
            <div class="pf-card-title">归档约束判分快照</div>
            <div class="pf-table-wrap">
              <table class="pf-table">
                <thead><tr><th>约束项</th><th>目标门槛</th><th>实测/预测值</th><th>状态</th></tr></thead>
                <tbody>${constraintsHtml}</tbody>
              </table>
            </div>
          </div>

          <div class="pf-card">
            <div class="pf-card-title">机动方案参数快照（Burns JSON）</div>
            <pre style="margin:0;padding:10px;border-radius:8px;background:rgba(0,0,0,0.22);overflow:auto;font-size:12px;font-family:var(--mono);">${escapeHtml(JSON.stringify(r.burns, null, 2))}</pre>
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

          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <button type="button" id="pfDetCopy" class="pf-btn">复制回放直达链接</button>
            <button type="button" id="pfDetReplay" class="pf-btn pf-btn-primary">进入三维训练回放</button>
          </div>
        </div>
      `);

      modal.querySelector('#pfSubClose').onclick = closeSubOverlay;
      modal.querySelector('#pfDetCopy').onclick = () => copyReplayLink(r.id);
      modal.querySelector('#pfDetReplay').onclick = () => {
        closeSubOverlay();
        enterReplayWithRecord(r);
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
  // Tab 3: Instructor Admin (Users & System Settings)
  // ---------------------------------------------------------------------------
  async function fetchAndRenderAdminTab(bodyEl) {
    const aq = store.adminQuery;
    const sp = new URLSearchParams();
    if (aq.q) sp.set('q', aq.q);
    if (aq.classGroup) sp.set('classGroup', aq.classGroup);
    if (aq.role) sp.set('role', aq.role);
    if (aq.status) sp.set('status', aq.status);

    const [usersRes, settingsRes] = await Promise.all([
      apiFetch(`/api/admin/users?${sp.toString()}`),
      apiFetch('/api/admin/settings'),
    ]);
    store.adminData = usersRes;
    store.allowSelfRegister = settingsRes.allowSelfRegister;
    renderAdminTabContent(bodyEl);
  }

  function renderAdminTabContent(bodyEl) {
    const aq = store.adminQuery;
    const items = store.adminData?.items || [];
    const classes = store.adminData?.classGroups || [];
    const dbInfo = store.adminData?.dbInfo || {};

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
            const pwdChip = u.mustChangePassword
              ? `<span class="pf-chip warn">待改密</span>`
              : '';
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
                  <div>共 ${u.recordCount} 次</div>
                  <div class="pf-kpi-sub">常规达标 ${escapeHtml(passText)}</div>
                </td>
                <td>
                  <div class="pf-kpi-sub">登录：${escapeHtml(formatDateTime(u.lastLoginAt))}</div>
                  <div class="pf-kpi-sub">训练：${escapeHtml(formatDateTime(u.lastTrainingAt))}</div>
                </td>
                <td>
                  <div class="pf-actions">
                    <button type="button" class="pf-btn pf-btn-sm pf-btn-primary" data-adm-records="${u.id}">看记录</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-adm-edit="${u.id}">编辑</button>
                    <button type="button" class="pf-btn pf-btn-sm" data-adm-resetpw="${u.id}">重置密码</button>
                    ${
                      isSelf
                        ? ''
                        : `<button type="button" class="pf-btn pf-btn-sm" data-adm-toggle="${u.id}">${u.status === 'active' ? '停用' : '启用'}</button>
                           <button type="button" class="pf-btn pf-btn-sm pf-btn-danger" data-adm-del="${u.id}">删除</button>`
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="5" style="text-align:center;padding:22px;color:#8aa0b8;">暂无符合条件的账号</td></tr>`;

    bodyEl.innerHTML = `
      <div class="pf-card">
        <div class="pf-card-head">
          <div>
            <div class="pf-card-title">系统注册策略与 SQLite 数据备份信息</div>
            <div class="pf-kpi-sub">数据库路径：<code>${escapeHtml(dbInfo.dbPath || 'data/perigee.db')}</code> · 大小 ${escapeHtml(formatBytes(dbInfo.sizeBytes))} · 账号 ${dbInfo.userCount ?? 0} 个 · 记录 ${dbInfo.recordCount ?? 0} 条（整库备份可直接复制该 .db 文件）</div>
          </div>
          <label class="pf-toggle-label">
            <input id="pfToggleSelfReg" type="checkbox" ${store.allowSelfRegister ? 'checked' : ''} />
            <span>允许学员前台自助注册</span>
          </label>
        </div>
      </div>

      <div class="pf-card">
        <div class="pf-card-head">
          <span class="pf-card-title">学员与教员账号管理</span>
          <div class="pf-actions">
            <button type="button" id="pfAdmNewUser" class="pf-btn pf-btn-sm pf-btn-primary">+ 新建账号</button>
            <button type="button" id="pfAdmBulkUser" class="pf-btn pf-btn-sm">批量创建学员</button>
          </div>
        </div>
        <div class="pf-filters">
          <input id="pfAdmQ" class="pf-input" value="${escapeHtml(aq.q)}" placeholder="搜索账号/姓名/学号/班级" style="min-width:190px;flex:1;" />
          <select id="pfAdmClass" class="pf-select">
            <option value="">全部班级</option>
            <option value="__NONE__" ${aq.classGroup === '__NONE__' ? 'selected' : ''}>未分班</option>
            ${classes.map((c) => `<option value="${escapeHtml(c)}" ${aq.classGroup === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
          <select id="pfAdmRole" class="pf-select">
            <option value="">全部角色</option>
            <option value="learner" ${aq.role === 'learner' ? 'selected' : ''}>学员</option>
            <option value="instructor" ${aq.role === 'instructor' ? 'selected' : ''}>教员</option>
          </select>
          <select id="pfAdmStatus" class="pf-select">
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
                <th>训练情况</th>
                <th>最近活跃</th>
                <th>管理操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;

    bodyEl.querySelector('#pfToggleSelfReg').onchange = async (e) => {
      try {
        const res = await apiFetch('/api/admin/settings', {
          method: 'PATCH',
          body: { allowSelfRegister: e.target.checked },
        });
        store.allowSelfRegister = res.allowSelfRegister;
        toast(res.allowSelfRegister ? '已开启学员自助注册' : '已关闭学员自助注册');
      } catch (err) {
        e.target.checked = store.allowSelfRegister;
        toast(err.message);
      }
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

    bodyEl.querySelectorAll('[data-adm-records]').forEach((btn) => {
      btn.onclick = async () => {
        store.recordsQuery.userId = btn.dataset.admRecords;
        store.recordsQuery.page = 1;
        store.modalTab = 'records';
        document.querySelectorAll('[data-pf-tab]').forEach((b) => {
          b.setAttribute('aria-selected', String(b.dataset.pfTab === 'records'));
        });
        await loadActiveTabData();
      };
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

  function openBulkUsersModal() {
    const sample = 'stu001,张航,轨道2401班,2024001,123456\nstu002,李天,轨道2401班,2024002,123456';
    const sub = mountSubOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">批量创建学员账号</div>
        <button type="button" id="pfSubClose" class="pf-btn pf-btn-sm pf-btn-ghost">关闭</button>
      </div>
      <div class="pf-modal-body">
        <div class="pf-info-box">每行一名学员，支持英文逗号、中文逗号或制表符分隔，格式：<code>账号,姓名,班级,学号,初始密码</code>（初始密码至少 6 位，首次登录将强制改密）。</div>
        <textarea id="pfBulkText" class="pf-textarea" style="min-height:150px;font-family:var(--mono);" placeholder="${escapeHtml(sample)}"></textarea>
        <div id="pfBulkErr" class="pf-error hidden"></div>
        <div id="pfBulkResult" class="hidden"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" id="pfBulkCancel" class="pf-btn pf-btn-ghost">关闭</button>
          <button type="button" id="pfBulkSubmit" class="pf-btn pf-btn-primary">开始批量导入</button>
        </div>
      </div>
    `,
      { sizeClass: 'pf-modal-md' }
    );

    sub.querySelector('#pfSubClose').onclick = closeSubOverlay;
    sub.querySelector('#pfBulkCancel').onclick = closeSubOverlay;
    sub.querySelector('#pfBulkSubmit').onclick = async () => {
      const errBox = sub.querySelector('#pfBulkErr');
      const resBox = sub.querySelector('#pfBulkResult');
      errBox.classList.add('hidden');
      resBox.classList.add('hidden');
      const text = sub.querySelector('#pfBulkText').value;
      try {
        const res = await apiFetch('/api/admin/users/bulk', {
          method: 'POST',
          body: { text },
        });
        const rows = (res.results || [])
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
          <div class="pf-info-box" style="margin-bottom:8px;">导入完成：成功 ${res.createdCount} 人，失败 ${res.failedCount} 人。</div>
          <div class="pf-table-wrap"><table class="pf-table"><thead><tr><th>行号</th><th>账号</th><th>姓名</th><th>结果</th></tr></thead><tbody>${rows}</tbody></table></div>
        `;
        resBox.classList.remove('hidden');
        if (res.createdCount > 0) {
          await fetchAndRenderAdminTab(document.getElementById('pfModalBody'));
        }
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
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
    if (fp === store.lastArchivedFingerprint) {
      return;
    }

    const recordPayload = buildRecordPayloadFromEvent(payload);

    if (!store.authenticated || !store.user || store.user.mustChangePassword) {
      store.pendingGuestClaim = recordPayload;
      return;
    }

    try {
      await apiFetch('/api/records', { method: 'POST', body: recordPayload });
      store.lastArchivedFingerprint = fp;
      store.pendingGuestClaim = null;
      toast('已自动保存本次训练记录');
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') {
        store.authenticated = false;
        store.user = null;
        store.pendingGuestClaim = recordPayload;
        renderHeaderControls();
      } else {
        toast(`训练记录保存失败：${err.message}`);
      }
    }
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
      renderGuestClaimBanner();
    });

    bridge.on('auxiliary', (ev) => {
      if (ev?.kind === 'answer') store.usedReferenceAnswer = true;
      if (ev?.kind === 'principle') store.usedPrincipleGuide = true;
    });

    bridge.on('simulationFinished', handleSimulationFinished);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (document.getElementById('platformSubOverlay')) {
          closeSubOverlay();
        } else if (document.getElementById('platformOverlay') && !store.user?.mustChangePassword) {
          closeOverlay();
        }
      }
    });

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
