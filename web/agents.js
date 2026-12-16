(() => {
  'use strict';

  const ICONS = {
    orbit:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.5"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-28 12 12)"/><circle cx="18.6" cy="8.2" r="1.4" fill="currentColor" stroke="none"/></svg>',
    sessions:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 14h4"/></svg>',
    agents:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7" width="16" height="12" rx="2"/><path d="M12 3v4M9 13h.01M15 13h.01M9 16h6"/></svg>',
    papers:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    ranking:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20V10M12 20V4M18 20v-7"/></svg>',
    analysis:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 21 9 18 20 6 20 3 9 12 2"/><polygon points="12 7 16.5 11 14.8 16.5 9.2 16.5 7.5 11 12 7"/></svg>',
    review:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>',
    board:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2M6 4h12v6a6 6 0 0 1-12 0V4zM12 16v4M8 20h8"/></svg>',
    guide:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    refresh:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    lock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>',
  };

  function open({ mountOverlay, closeOverlay, apiFetch, escapeHtml: h, formatDateTime: date, user, play, resume }) {
    if (user?.role !== 'instructor' || user.mustChangePassword) return;

    const navGroups = [
      [
        { id: 0, label: '评测场次', icon: 'sessions', badge: true },
        { id: 1, label: 'Agent 管理', icon: 'agents' },
        { id: 2, label: '试卷管理', icon: 'papers' },
      ],
      [
        { id: 3, label: '成绩排行', icon: 'ranking' },
        { id: 4, label: '能力分析', icon: 'analysis' },
        { id: 5, label: '答题复盘', icon: 'review' },
        { id: 7, label: '试卷总榜', icon: 'board' },
      ],
      [{ id: 6, label: '接入指南', icon: 'guide' }],
    ];

    const navHtml = navGroups
      .map(
        (group) =>
          `<div class="ag-tab-group">${group
            .map(
              (item) =>
                `<button type="button" class="pf-tab-btn" data-act="tab" value="${item.id}">${ICONS[item.icon]}<span>${item.label}</span>${item.badge ? '<span class="ag-tab-badge ag-pending-badge" hidden></span>' : ''}</button>`,
            )
            .join('')}</div>`,
      )
      .join('<span class="ag-tab-sep" aria-hidden="true"></span>');

    const root = mountOverlay(
      `
      <div class="pf-modal-head">
        <div class="ag-brand">
          <div class="ag-brand-mark" aria-hidden="true">${ICONS.orbit}</div>
          <div class="ag-brand-text">
            <div class="ag-brand-title">Agent 评测中心 <span class="pf-role-tag instructor">教员 · ${h(user.displayName)}</span></div>
            <div class="ag-brand-sub">受测智能体同题评测 · 能力对比与三维轨道诊断</div>
          </div>
        </div>
        <div class="ag-head-actions">
          <label class="ag-monitor-pill ag-monitor"><input type="checkbox" name="watch"><span class="ag-switch" aria-hidden="true"></span><span>15s 自动刷新</span></label>
          <button type="button" class="pf-btn pf-btn-sm" data-act="sync">${ICONS.refresh}<span>刷新</span></button>
          <button type="button" class="pf-btn pf-btn-sm pf-btn-ghost" data-act="close" aria-label="关闭评测中心">${ICONS.close}<span>关闭</span></button>
        </div>
      </div>
      <div class="pf-modal-tabs" role="tablist" aria-label="评测中心导航">${navHtml}</div>
      <div class="ag-error" role="alert"></div>
      <div class="ag-body"><div class="ag-loading"><div class="ag-spinner"></div><div>正在读取评测数据…</div></div></div>
      <dialog><div class="ag-error" role="alert"></div><div class="ag-editor"></div></dialog>`,
      { sizeClass: 'ag-center', dismissible: false },
    );

    const $ = (s) => root.querySelector(s);
    const body = $('.ag-body'),
      dialog = $('dialog'),
      editor = $('.ag-editor');

    const difficulty = { easy: '简单', medium: '中等', hard: '困难' };
    const kinds = { quick: '快速 · 15 题', standard: '标准 · 45 题', full: '综合 · 135 题', custom: '自定义' };
    const statuses = { open: '进行中', settling: '结算中', closed: '已结束' };
    const explanationModes = { optional: '鼓励提交', required: '必须提交', off: '关闭' };
    const explanationShort = { optional: '选填', required: '必填', off: '关闭' };
    const metrics = {
      score: '评测综合分',
      firstRate: '首答达标率',
      finalRate: '最终达标率',
      quality: '方案质量',
      efficiency: '求解效率',
    };
    const grants = { answers: '参考答案', solutions: '其他配置详细方案', replays: '跨配置三维回放' };
    const colors = ['#2dd4bf', '#fbbf24', '#60a5fa', '#f472b6', '#c084fc', '#a3e635'];

    let monitor;
    let data,
      report,
      board,
      busy = false,
      selected = null,
      order = 'score',
      auditQuery = '',
      tracks = [];
    let pendingSessionDraft = null;
    let dialogPrevFocus = null;
    let tab = resume ? 5 : 0;
    let { sessionId, configId, questionId } = resume || {};

    const configLabel = (c) => `${c.name} · ${c.version}`;
    const paperLabel = (p) => {
      if (!p) return '未知试卷';
      const base = (p.level?p.level+(p.extreme?' · 极限挑战 ':' · '):'')+(p.rover ? '月面 · 每题一次 · ' : '') + (p.name || '未命名试卷');
      const ver = p.version != null ? ` V${p.version}` : '';
      const cnt = p.count != null ? ` · ${p.count} 题` : '';
      return `${base}${ver}${cnt}`;
    };
    const label = (items, id) => (items || []).find((x) => x.id === id)?.name || id;
    const questionLabel = (q) =>
      [label(q.level?data.catalog?.planning:q.type === 'rover' ? data.catalog?.surfaceTasks : data.catalog?.tasks, q.type), difficulty[q.difficulty], label(data.catalog?.bodies, q.bodyId)]
        .filter(Boolean)
        .join(' · ');
    const num = (v) => (Number.isFinite(v) ? Number(v.toFixed(2)) : '—');
    const pct = (part, total) => (total ? Math.round((100 * part) / total) : 0);

    const option = (id, text, value) =>
      `<option value="${h(id)}" ${value === id ? 'selected' : ''}>${h(text)}</option>`;
    const options = (obj, value) =>
      Object.entries(obj)
        .map(([k, v]) => option(k, v, value))
        .join('');
    const btn = (act, text, id = '', style = '') =>
      `<button type="button" class="pf-btn pf-btn-sm ${style ? 'pf-btn-' + style : ''}" data-act="${act}" value="${h(id)}">${text}</button>`;
    const field = (title, name, val = '', type = 'text', props = 'required') =>
      `<label>${title}<input name="${name}" type="${type}" value="${h(val)}" ${props}></label>`;
    const check = (name, id, text, on) =>
      `<label class="ag-check"><input type="checkbox" name="${name}" value="${h(id)}" ${on ? 'checked' : ''}><span>${h(text)}</span></label>`;

    const box = (title, content, actions = '', extra = {}) => {
      const cls = extra.variant ? ` ag-box-${extra.variant}` : '';
      const count = extra.count !== undefined ? `<span class="ag-count-pill">${h(extra.count)}</span>` : '';
      const sub = extra.subtitle ? `<span class="ag-box-subtitle">${h(extra.subtitle)}</span>` : '';
      return `<section class="ag-box${cls}"><div class="ag-box-head"><div class="ag-box-title"><strong>${title}</strong>${count}${sub}</div>${actions ? `<div class="ag-row">${actions}</div>` : ''}</div>${content}</section>`;
    };

    const emptyState = (title, desc = '', actions = '', icon = 'orbit') =>
      `<div class="ag-empty"><div class="ag-empty-icon" aria-hidden="true">${ICONS[icon]}</div><div class="ag-empty-title">${title}</div>${desc ? `<div class="ag-empty-desc">${desc}</div>` : ''}${actions ? `<div class="ag-row">${actions}</div>` : ''}</div>`;

    const table = (titles, rows, empty = emptyState('暂无记录'), opts = {}) =>
      rows.length
        ? `<div class="ag-scroll${opts.tall ? ' ag-scroll-tall' : ''}${opts.compact ? ' ag-table-compact' : ''}"><table><thead><tr>${titles
            .map((col) =>
              typeof col === 'string'
                ? `<th>${col}</th>`
                : `<th class="${col.cls || ''}"${col.title ? ` title="${h(col.title)}"` : ''}>${col.label}</th>`,
            )
            .join('')}</tr></thead><tbody>${rows
            .map(
              (cells) =>
                `<tr>${cells
                  .map((cell) =>
                    typeof cell === 'object' && cell !== null && 'html' in cell
                      ? `<td class="${cell.cls || ''}">${cell.html}</td>`
                      : `<td>${cell}</td>`,
                  )
                  .join('')}</tr>`,
            )
            .join('')}</tbody></table></div>`
        : typeof empty === 'string' && empty.trim().startsWith('<')
          ? empty
          : emptyState(empty);

    const info = (text, tone = '') => `<div class="ag-info${tone ? ' ag-info-' + tone : ''}">${text}</div>`;
    const json = (obj) => `<pre>${h(JSON.stringify(obj, null, 2))}</pre>`;
    const codeBlock = (code) =>
      `<div class="ag-code-wrap"><pre>${h(code)}</pre><button type="button" class="pf-btn pf-btn-sm ag-copy-btn" data-act="copy-block">复制</button></div>`;
    const status = (s) => {
      const cls = s === 'open' ? 'ag-live' : s === 'settling' ? 'ag-warn' : '';
      return `<span class="ag-tag ${cls}">${h(statuses[s] || s)}</span>`;
    };
    const rankBadge = (rank) => {
      if (rank == null) return '<span class="ag-pill">重考</span>';
      const cls = rank <= 3 ? ` ag-rank-${rank}` : '';
      return `<span class="ag-rank${cls}">#${rank}</span>`;
    };
    const scoreCell = (val, highlight = false) => {
      const n = Number.isFinite(val) ? Math.max(0, Math.min(100, val)) : 0;
      return `<div class="ag-score-cell"><span class="ag-score-val${highlight ? ' ag-live' : ''}">${num(val)}</span><div class="ag-score-bar"><i style="width:${n}%"></i></div></div>`;
    };
    const progressCell = (done, total) => {
      const p = pct(done, total);
      return `<div class="ag-progress-wrap"><div class="ag-progress-head"><strong>${done} / ${total}</strong><span>${p}%</span></div><div class="ag-track"><div class="ag-track-fill" style="width:${p}%"></div></div></div>`;
    };
    const heatLevel = (ratio) => {
      if (ratio <= 0) return 0;
      if (ratio < 0.35) return 1;
      if (ratio < 0.6) return 2;
      if (ratio < 0.8) return 3;
      if (ratio < 1) return 4;
      return 5;
    };

    const active = () => report.participants.find((r) => r.configId === configId) || report.participants[0];
    const current = () => active()?.questions.find((q) => q.id === questionId) || active()?.questions[0];

    function edit(title, html, action, submit = '保存') {
      if (!dialog.open && typeof document !== 'undefined') {
        dialogPrevFocus = document.activeElement;
      }
      dialog.querySelector('.ag-error').textContent = '';
      editor.innerHTML = `<form autocomplete="off" data-action="${action || ''}">
        <div class="ag-dialog-head"><strong>${title}</strong>${btn('cancel', '关闭', '', 'ghost')}</div>
        ${html}
        <div class="ag-row">${btn('cancel', action ? '取消' : '完成')}${action ? `<button type="submit" class="pf-btn pf-btn-primary">${submit}</button>` : ''}</div>
      </form>`;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      const firstField = editor.querySelector?.('input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
      firstField?.focus?.();
    }
    function dismiss() {
      if (dialog.open) dialog.close();
      editor.replaceChildren();
      if (dialogPrevFocus?.isConnected) {
        try {
          dialogPrevFocus.focus();
        } catch {
          // ignore
        }
      }
      dialogPrevFocus = null;
    }

    /* ------------------------------------------------------------------------
       Dialogs: Agent Config, Paper, Session, Invitations, Publish, Secret
       ------------------------------------------------------------------------ */
    function configForm(c = {}, clone = false) {
      edit(
        clone ? '新增配置版本' : c.id ? '编辑参评配置' : '注册受测智能体',
        `
        ${info('同名受测智能体可设置多个参评配置版本。修改后，已有评测场次仍保留参评时的配置快照。请勿填写模型密钥。')}
        <input type="hidden" name="id" value="${clone ? '' : h(c.id || '')}">
        <div class="ag-grid">
          ${field('智能体名称', 'name', c.name, 'text', 'required placeholder="如 Perigee-Solver"')}
          ${field('配置版本', 'version', clone ? '' : c.version, 'text', 'required placeholder="如 v1.2"')}
          ${field('基础模型', 'model', c.model, 'text', 'required placeholder="如 Gemini 2.5 Pro"')}
          ${field('编程能力', 'coding', c.coding, 'text', 'required placeholder="如 Python / NumPy / SciPy"')}
          ${field('预先开发的求解程序', 'solver', c.solver||'', 'text','placeholder="无，或程序名称和版本"')}
          ${field('可用工具', 'tools', c.tools, 'text', 'required placeholder="如 本地沙箱 / MCP"')}
          ${field('联网条件', 'network', c.network, 'text', 'required placeholder="如 离线 / 受限联网"')}
        </div>`,
        'config',
        clone || !c.id ? '创建并生成凭证' : '保存修改',
      );
    }

    const bodies = (kind) =>
      option('', '自动选择') +
      (data.catalog?.bodies || [])
        .filter((b) => !kind || b.kind === kind)
        .map((b) => option(b.id, b.name))
        .join('');

    function itemLine(level = 'easy',fresh=false) {
      const tasks = !fresh&&editor.querySelector('[name=tier]')?.value?data.catalog.planning:[...(data.catalog?.tasks || []), ...(data.catalog?.surfaceTasks || [])];
      return `<div class="ag-row ag-item">
        <select aria-label="任务" name="type">${tasks.map((t) => option(t.id, t.name)).join('')}</select>
        <select name="difficulty" aria-label="难度">${options(difficulty, level)}</select>
        <select name="itemBody" aria-label="天体">${bodies(tasks[0]?.id)}</select>
        <input aria-label="题量" type="number" name="count" min="1" required value="1">
        ${btn('remove', '移除', '', 'ghost')}
      </div>`;
    }

    function paperForm() {
      edit(
        '新建保密试卷',
        `
        ${field('试卷名称', 'name', '', 'text', 'required placeholder="如 2026 秋季轨道机动综合评测"')}
        <div class="ag-grid">
          <label>组卷类型<select name="kind">${options(kinds)}</select></label>
          <label class="ag-auto">适用任务的指定天体<select name="bodyId">${bodies()}</select></label>
        </div>
        <div class="ag-custom" hidden>
          <label>评测层级<select name="tier"><option value="">L1 基础计算或月面巡视</option><option>L2</option><option>L3</option></select></label>
          <details class="ag-plan-opts" hidden><summary>规划任务扩展设置（仅 L2 / L3 适用，调整规模或预算将独立排名）</summary>
          <div class="ag-grid">
          ${field('自定义目标 / 星数','size','','number','min="2"')}
          <span class="ag-l3-only" hidden>${field('L3 场景数','scenarios','','number','min="1" max="100"')}</span>
          ${field('燃料预算倍率','fuelScale',1,'number','step="0.01" min="0.01"')}
          ${field('时间预算倍率','timeScale',1,'number','step="0.01" min="0.01"')}
          </div>${check('real','yes','多天体采用真实行星近似星历')}
          <label>扰动参数 JSON（留空采用题型默认值）<input name="errors" placeholder='{"positionKm":0.02}'></label></details>
          <div class="ag-row ag-bulk">
            <label>统一难度<select name="bulkDifficulty">${options(difficulty)}</select></label>
            ${btn('applyDifficulty', '应用到全部任务')}
            <span>新增任务沿用所选难度，单项仍可调整</span>
          </div>
          <div class="ag-items">${itemLine('easy',true)}</div>
          <div>${btn('add', '＋ 添加任务行')}</div>
        </div>
        ${info(pendingSessionDraft ? '生成保密试卷后将自动带回刚才的创建场次页面并保留已填选项。' : '系统按实际条件去重，自动排除已公开解法的原题。自动组卷覆盖 L1 轨道任务；月面巡视与 L2/L3 规划请选自定义组卷。')}`,
        'paper',
        pendingSessionDraft ? '生成保密试卷并继续建场' : '生成保密试卷',
      );
    }

    function updateSessionFormAdaptive() {
      const form = editor.querySelector?.('form[data-action="session"]');
      if (!form || !form.elements) return;
      const p = data.papers.find((x) => x.id === form.elements.paperId?.value);
      const isPlanning = Boolean(p?.level);
      const isL3 = p?.level === 'L3';
      const isRover = Boolean(p?.rover);
      const once = isRover || isL3;

      const limitEl = form.elements.limit;
      if (limitEl) {
        limitEl.readOnly = once;
        if (once) limitEl.value = 1;
      }
      const planFields = form.querySelectorAll?.('.ag-planning-only') || [];
      planFields.forEach((el) => {
        el.hidden = !isPlanning;
        el.querySelectorAll?.('input').forEach((inp) => (inp.disabled = !isPlanning));
      });

      const ruleNote = form.querySelector?.('.ag-attempt-note');
      if (ruleNote) {
        ruleNote.textContent = isRover
          ? '月面受限遥操作按单次巡视独立判分，每题固定 1 次机会，不可撤销或重试。'
          : isL3
            ? 'L3 自主决策按实时分步执行与扰动场景综合计分，每题固定 1 次正式作答机会。'
            : isPlanning
              ? 'L2 综合规划支持先预演再提交完整方案，可设置预演上限与基准耗时。'
              : 'L1 基础计算仅适用每题提交上限与解题说明要求，已自动隐藏规划专属项。';
      }

      const summaryEl = form.querySelector?.('.ag-launch-summary');
      if (summaryEl && p) {
        const invited = [...(form.querySelectorAll?.('[name="configIds"]:checked') || [])].length;
        const enroll = Boolean(form.elements.enrollment?.checked);
        const modeText =
          invited && enroll
            ? `直接邀请 ${invited} 个配置 + 开放报名`
            : invited
              ? `直接邀请 ${invited} 个配置`
              : enroll
                ? '开放报名（经教员审批加入）'
                : '尚未选择参评方式（请勾选配置或开放报名）';
        const deadlineText = form.elements.deadline?.value ? form.elements.deadline.value.replace('T', ' ') : '手动结束场次';
        const lim = limitEl?.value || (once ? 1 : isPlanning ? 3 : 5);
        summaryEl.innerHTML = `
          <div><strong>开场前核对</strong></div>
          <div class="ag-launch-grid">
            <span><b>保密状态：</b>保密试卷（完场前不公开题面与解答）</span>
            <span><b>参与方式：</b>${h(modeText)}</span>
            <span><b>截止时限：</b>${h(deadlineText)}</span>
            <span><b>每题次数：</b>${h(lim)} 次${once ? '（规则锁定）' : ''}</span>
          </div>
        `;
      }
    }

    function sessionForm(id, source) {
      const draft = source || pendingSessionDraft || null;
      const available = data.papers.filter((p) => !p.public && !p.deletedAt),
        configs = data.configs.filter((c) => c.enabled);
      if (!available.length) {
        pendingSessionDraft = draft || { fromWizard: true };
        edit(
          '创建评测场次 · 需先准备保密试卷',
          `${info('正式评测必须绑定一份保密试卷。完成建卷后将自动返回此页并保留你的设置。', 'warn')}
          <div class="ag-row">${btn('paper-for-session', '＋ 立即生成保密试卷', '', 'primary')}${!configs.length ? btn('register', '先去注册 Agent') : ''}</div>`,
        );
        return;
      }
      const paper = available.find((p) => p.id === id) || available[0];
      const isPlanning = Boolean(paper.level);
      const once = Boolean(paper.rover || paper.level === 'L3');
      const selectedConfigs = new Set(draft?.configIds || []);
      const defaultName = source
        ? source.name.slice(0, 120) + ' · 复用'
        : draft?.name || '';

      edit(
        source ? '复用评测场次' : '创建评测场次',
        `
        ${source ? info('已继承原场次规则，请重新确认场次名称、参评配置与截止时间。') : ''}
        ${!source && pendingSessionDraft?.name ? info('已恢复刚才填写的场次草稿，并自动选中新生成的保密试卷。', 'accent') : ''}
        ${field('场次名称', 'name', defaultName, 'text', 'required placeholder="如 第一轮正式评测"')}
        <div class="ag-row" style="align-items:flex-end;">
          <label style="flex:1;">保密试卷<select name="paperId">${available.map((p) => option(p.id, paperLabel(p), paper.id)).join('')}</select></label>
          ${btn('paper-for-session', '＋ 新建保密卷')}
        </div>
        <div class="ag-info ag-attempt-note"></div>
        <div class="ag-grid">
          ${field('每题有效提交上限', 'limit', once ? 1 : draft?.limit ?? (isPlanning ? 3 : 5), 'number', 'required min="1"' + (once ? ' readonly' : ''))}
          <label>解题说明要求<select name="explanation">${options(explanationModes, draft?.explanation)}</select></label>
          <span class="ag-planning-only"${isPlanning ? '' : ' hidden'}>${field('规划题预演上限（0 关闭）', 'previewLimit', draft?.previewLimit ?? 10, 'number', 'min="0"' + (isPlanning ? '' : ' disabled'))}</span>
          <span class="ag-planning-only"${isPlanning ? '' : ' hidden'}>${field('规划卷基准秒数（默认 300 秒/题）', 'timeBase', draft?.timeBase || '', 'number', 'min="1"' + (isPlanning ? '' : ' disabled'))}</span>
        </div>
        ${field('截止时间（当地时间，留空则手动结束场次）', 'deadline', draft?.deadline || '', 'datetime-local', '')}
        ${check('enrollment', 'yes', '开放报名 · 允许受测智能体提交参评申请，经教员批准后加入', Boolean(draft?.enrollment))}
        <div class="ag-field-section">直接邀请参评配置（已启用 ${configs.length} 个）</div>
        <div class="ag-checklist">${configs.map((c) => check('configIds', c.id, configLabel(c) + (c.model ? ' · ' + c.model : ''), selectedConfigs.has(c.id))).join('') || info('暂无已启用配置，可勾选「开放报名」或前往 Agent 管理注册。')}</div>
        <div class="ag-launch-summary"></div>`,
        'session',
        '确认并创建场次',
      );
      pendingSessionDraft = null;
      updateSessionFormAdaptive();
    }

    function invitations(x) {
      const list = data.configs.filter((c) => c.enabled && !(x.configIds || []).includes(c.id));
      edit(
        '追加邀请 · ' + h(x.name),
        `<input type="hidden" name="sessionId" value="${h(x.id)}">
        ${list.length ? info('选择已启用的参评配置加入本场次。参评快照将在邀请时固化。') : ''}
        <div class="ag-checklist">${list.map((c) => check('configIds', c.id, configLabel(c) + (c.model ? ' · ' + c.model : ''))).join('') || info('没有其他可邀请的已启用参评配置。')}</div>`,
        list.length ? 'invite' : undefined,
        '发送邀请',
      );
    }

    function secret(token) {
      edit(
        '保存访问凭证',
        `${info('此凭证仅显示一次，关闭后系统不再提供明文查看。请通过安全渠道交付给参评方。', 'warn')}
        <div class="ag-secret-card">
          <pre class="ag-key">${h(token)}</pre>
          <div class="ag-row">${btn('copy', '复制访问凭证', '', 'primary')}</div>
        </div>`,
      );
    }

    /* ------------------------------------------------------------------------
       Tab 0: 评测场次 (Sessions)
       ------------------------------------------------------------------------ */
    function applications(s) {
      const rows = s
        .filter((x) => x.status === 'open')
        .flatMap((x) =>
          (x.applications || []).map((a) => {
            const c = data.configs.find((item) => item.id === a.configId);
            if (!c) return null;
            const key = x.id + '/' + c.id;
            return [
              `<div class="ag-cell-main"><span class="ag-cell-title">${h(x.name)}</span></div>`,
              `<div class="ag-cell-main"><span class="ag-cell-title">${h(c.name)} <span class="ag-pill ag-mono">${h(c.version)}</span></span></div>`,
              `<span class="ag-pill ag-mono">${h(c.model || '—')}</span>`,
              `<span class="ag-cell-sub">${h(date(a.requested))}</span>`,
              `<div class="ag-actions">${c.enabled ? btn('approve', '批准参评', key, 'primary') : '<span class="ag-tag">已停用</span>'}${btn('reject', '拒绝', key, 'ghost')}</div>`,
            ];
          }),
        )
        .filter(Boolean);
      return rows.length
        ? box(
            '待审批参评申请',
            table(['目标场次', '申请配置', '基础模型', '申请时间', '审批操作'], rows),
            '',
            { variant: 'alert', count: rows.length, subtitle: '批准后配置立即获得本场作答权限' },
          )
        : '';
    }

    function sessions() {
      const s = data.sessions || [];
      const openCount = s.filter((x) => x.status === 'open').length;
      const closedCount = s.filter((x) => x.status === 'closed').length;
      const pendingApps = s
        .filter((x) => x.status === 'open')
        .reduce((n, x) => n + (x.applications?.length || 0), 0);
      const enabledConfigs = data.configs.filter((x) => x.enabled).length;
      const secretPapers = data.papers.filter((x) => !x.public && !x.deletedAt).length;
      const activePapers = data.papers.filter((x) => !x.deletedAt).length;

      const kpis = [
        {
          label: '进行中场次',
          val: openCount,
          sub: pendingApps ? `${pendingApps} 条报名待审批` : `累计 ${s.length} 个场次`,
          tone: 'live',
          icon: 'spark',
        },
        {
          label: '已结束场次',
          val: closedCount,
          sub: closedCount ? '已锁定成绩并计入总榜' : '尚无已结算场次',
          tone: 'blue',
          icon: 'check',
        },
        {
          label: '已启用配置',
          val: enabledConfigs,
          sub: `共注册 ${data.configs.length} 个参评配置`,
          tone: 'emerald',
          icon: 'agents',
        },
        {
          label: '可用保密试卷',
          val: secretPapers,
          sub: `共 ${activePapers} 份有效试卷`,
          tone: 'amber',
          icon: 'lock',
        },
      ];

      const kpiHtml = `<div class="ag-stats">${kpis
        .map(
          (k) =>
            `<div class="ag-kpi" data-tone="${k.tone}"><div class="ag-kpi-top"><span>${k.label}</span>${ICONS[k.icon]}</div><strong>${k.val}</strong><div class="ag-kpi-sub">${k.sub}</div></div>`,
        )
        .join('')}</div>`;

      const step1Done = enabledConfigs > 0;
      const step2Done = secretPapers > 0;
      const step3Done = s.length > 0;
      const wizardHtml = !step3Done
        ? box(
            '首次评测准备向导',
            `<div class="ag-wizard">
              <div class="ag-wizard-step ${step1Done ? 'is-done' : 'is-next'}">
                <div class="ag-wizard-head"><span class="ag-step-num">01</span><strong>注册参评配置</strong><span class="ag-tag ${step1Done ? 'ag-pass' : 'ag-no-dot'}">${step1Done ? `已就绪 · ${enabledConfigs} 个` : '直接邀请需完成'}</span></div>
                <div class="ag-wizard-desc">创建受测智能体配置并获取一次性 Bearer 凭证；若计划采用开放报名，也可先组卷再开场。</div>
                <div class="ag-row">${btn('register', step1Done ? '继续新增配置' : '注册首个 Agent', '', step1Done ? '' : 'primary')}</div>
              </div>
              <div class="ag-wizard-step ${step2Done ? 'is-done' : step1Done ? 'is-next' : ''}">
                <div class="ag-wizard-head"><span class="ag-step-num">02</span><strong>生成保密试卷</strong><span class="ag-tag ${step2Done ? 'ag-pass' : 'ag-warn'}">${step2Done ? `已就绪 · ${secretPapers} 份` : '开场必需'}</span></div>
                <div class="ag-wizard-desc">保密试卷用于正式同题评测与排名；L1、L2/L3 规划及月面巡视各自适用独立规则。</div>
                <div class="ag-row">${btn('paper', step2Done ? '再建保密试卷' : '生成保密试卷', '', !step2Done ? 'primary' : '')}</div>
              </div>
              <div class="ag-wizard-step ${step2Done ? 'is-next' : 'is-locked'}">
                <div class="ag-wizard-head"><span class="ag-step-num">03</span><strong>创建正式评测场次</strong><span class="ag-tag ${step2Done ? 'ag-live' : ''}">${step2Done ? '可立即开场' : '请先完成步骤 02'}</span></div>
                <div class="ag-wizard-desc">${step2Done ? '选择保密试卷、确认参与方式与适用规则后即可开场并跟踪交卷进度。' : '缺少可用保密试卷，请先在步骤 02 生成保密试卷后再开场。'}</div>
                <div class="ag-row">${step2Done ? btn('create', '＋ 创建正式场次', '', 'primary') : btn('paper-for-session', '先生成保密试卷', '', 'primary')}</div>
              </div>
            </div>`,
            '',
            { subtitle: '可按顺序完成或随时恢复；自由练习数据独立统计' },
          )
        : '';

      const emptySessions = emptyState(
        '尚未创建正式评测场次',
        step2Done
          ? '前置条件已齐备，点击下方按钮即可创建首场正式评测。'
          : '请先按上方准备向导生成一份保密试卷，再创建正式评测场次。',
        step2Done ? btn('create', '＋ 创建正式场次', '', 'primary') : btn('paper-for-session', '＋ 生成保密试卷', '', 'primary'),
        'sessions',
      );

      const headerAction = step2Done
        ? btn('create', '＋ 创建场次', '', 'primary')
        : btn('paper-for-session', '＋ 先新建保密试卷', '', 'primary');

      return (
        kpiHtml +
        wizardHtml +
        applications(s) +
        box(
          '正式评测场次',
          table(
            ['场次信息', '评测试卷与规则', '状态', '交卷进度', '截止时间', '操作'],
            s.map((x) => {
              const p = data.papers.find((item) => item.id === x.paperId);
              const ruleParts = [];
              if (x.limit != null) ruleParts.push(`每题 ${x.limit} 次`);
              if (x.explanation) ruleParts.push(`说明${explanationShort[x.explanation] || x.explanation}`);
              const enrollBadge =
                x.status === 'open' && x.enrollment
                  ? '<span class="ag-tag ag-info-tag ag-no-dot">开放报名</span>'
                  : '';
              return [
                `<div class="ag-cell-main"><div class="ag-cell-title">${h(x.name)} ${enrollBadge}</div><div class="ag-cell-sub">${x.createdAt ? h(date(x.createdAt)) : '—'}</div></div>`,
                `<div class="ag-cell-main"><div class="ag-cell-title">${h(paperLabel(p))}</div><div class="ag-cell-sub">${h(ruleParts.join(' · ') || '—')}</div></div>`,
                status(x.status),
                progressCell(x.finished || 0, x.total || 0),
                `<span class="ag-cell-sub">${x.deadline ? h(date(x.deadline)) : '不限'}</span>`,
                `<div class="ag-actions">
                  ${btn('report', '进度与成绩', x.id, 'primary')}
                  ${btn('reuse', '复用', x.id)}
                  ${
                    x.status === 'open'
                      ? btn('invite', '邀请', x.id) +
                        (x.total
                          ? btn('enrollment', x.enrollment ? '关闭报名' : '开放报名', x.id)
                          : '<span class="ag-tag ag-live">报名中</span>') +
                        '<span class="ag-actions-sep" aria-hidden="true"></span>' +
                        btn('end', '结束', x.id, 'danger')
                      : ''
                  }
                </div>`,
              ];
            }),
            emptySessions,
          ),
          s.length ? headerAction : '',
          { count: s.length, subtitle: '所有正式场次均使用参评时的不可变配置快照' },
        )
      );
    }

    /* ------------------------------------------------------------------------
       Tab 1: Agent 管理 (Configs, Practice, Audit)
       ------------------------------------------------------------------------ */
    function auditTable(list, query = '') {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? list.filter((a) => `${a.actor || ''} ${a.action || ''} ${a.status || ''}`.toLowerCase().includes(q))
        : list;
      return table(
        ['时间', '调用方', '操作接口', '响应状态'],
        filtered.map((a) => {
          const st = String(a.status ?? '');
          const isOk = st === 'ok' || st === '200' || st.startsWith('2');
          const isErr = /err|fail|4\d\d|5\d\d|deny|reject/i.test(st);
          const tagCls = isOk ? 'ag-pass' : isErr ? 'ag-fail' : 'ag-no-dot';
          return [
            `<span class="ag-cell-sub">${h(date(a.at))}</span>`,
            `<strong>${h(a.actor)}</strong>`,
            `<span class="ag-pill ag-mono">${h(a.action)}</span>`,
            `<span class="ag-tag ${tagCls}">${h(st)}</span>`,
          ];
        }),
        q ? '没有匹配筛选条件的审计记录' : '暂无调用审计记录',
        { tall: true },
      );
    }

    function agents() {
      const practice = new Map((data.practice || []).map((stats) => [stats.configId, stats]));
      const auditList = data.audit || [];
      return (
        box(
          '参评配置版本',
          table(
            ['受测智能体 / 版本', '基础模型', '能力与环境声明', '访问权限', '管理操作'],
            data.configs.map((c) => {
              const specs = [
                c.coding && `<div class="ag-spec-line"><span>编程</span>${h(c.coding)}</div>`,
                c.solver && `<div class="ag-spec-line"><span>求解器</span>${h(c.solver)}</div>`,
                c.tools && `<div class="ag-spec-line"><span>工具</span>${h(c.tools)}</div>`,
                c.network && `<div class="ag-spec-line"><span>联网</span>${h(c.network)}</div>`,
              ]
                .filter(Boolean)
                .join('');
              return [
                `<div class="ag-cell-main"><div class="ag-cell-title ag-nowrap"><strong>${h(c.name)}</strong><span class="ag-pill ag-mono">${h(c.version)}</span></div></div>`,
                `<span class="ag-pill ag-mono">${h(c.model || '—')}</span>`,
                `<div class="ag-specs">${specs || '<span class="ag-cell-sub">—</span>'}</div>`,
                c.enabled
                  ? '<span class="ag-tag ag-pass">已启用</span>'
                  : '<span class="ag-tag">已停用</span>',
                `<div class="ag-actions">
                  ${btn('edit', '编辑', c.id)}
                  ${btn('clone', '新版本', c.id)}
                  ${btn('token', '重置凭证', c.id)}
                  <span class="ag-actions-sep" aria-hidden="true"></span>
                  ${btn('access', c.enabled ? '停用' : '启用', c.id, c.enabled ? 'danger' : 'primary')}
                </div>`,
              ];
            }),
            emptyState(
              '尚未注册受测智能体',
              '注册首个受测智能体配置后，系统将生成一次性访问凭证，请通过安全渠道交付参评方。',
              btn('register', '＋ 注册 Agent', '', 'primary'),
              'agents',
            ),
          ),
          btn('register', '＋ 注册 Agent', '', 'primary'),
          { count: data.configs.length, subtitle: '同名智能体可建立多版本配置同场对比' },
        ) +
        box(
          '自由练习统计',
          table(
            ['参评配置', { label: '已答练习题', cls: 'ag-num' }, { label: '曾达标题', cls: 'ag-num' }, '达标比例', { label: '有效提交次数', cls: 'ag-num' }],
            data.configs.map((config) => {
              const stats = practice.get(config.id);
              const answered = stats?.answered || 0;
              const passed = stats?.passed || 0;
              return [
                `<div class="ag-cell-title">${h(config.name)} <span class="ag-pill ag-mono">${h(config.version)}</span></div>`,
                { html: num(stats?.answered), cls: 'ag-num' },
                { html: num(stats?.passed), cls: 'ag-num' },
                answered ? progressCell(passed, answered) : '<span class="ag-cell-sub">—</span>',
                { html: num(stats?.attempts), cls: 'ag-num' },
              ];
            }),
            '暂无自由练习记录',
          ),
          '',
          { subtitle: '独立于正式评测排名' },
        ) +
        box(
          '近期调用审计',
          `<div class="ag-audit-table">${auditTable(auditList, auditQuery)}</div>`,
          `<input type="search" name="auditFilter" class="ag-filter-input" value="${h(auditQuery)}" placeholder="筛选调用方 / 接口 / 状态…" aria-label="筛选调用审计">`,
          { count: auditList.length, subtitle: '最近 100 条接口调用记录' },
        )
      );
    }

    /* ------------------------------------------------------------------------
       Tab 2: 试卷管理 (Papers & Recycle Bin)
       ------------------------------------------------------------------------ */
    let bankFilter=""
    function papers() {
      const deleted = data.papers.filter((p) => p.deletedAt);
      const activePapers = data.papers.filter(p=>!p.deletedAt&&(!bankFilter||(bankFilter==='extreme'?p.extreme:(p.rover?'rover':p.level||'L1')===bankFilter)));
      return (
        box(
          '评测试卷库',
          table(
            ['试卷版本与题目明细', '组卷规格', '保密状态', '场后授权范围', '操作'],
            activePapers.map((p) => {
              const grantList = Object.keys(grants)
                .filter((k) => p[k])
                .map((k) => `<span class="ag-pill">${h(grants[k])}</span>`)
                .join('');
              return [
                `<details><summary>${h(paperLabel(p))}</summary><div class="ag-detail-panel"><ol class="ag-q-list">${(p.items || [])
                  .map((q) => `<li>${h(questionLabel(q))}</li>`)
                  .join('')}</ol></div></details>`,
                `<span class="ag-pill">${h(kinds[p.kind] || p.kind || '—')}</span>`,
                p.public
                  ? '<span class="ag-tag ag-warn">公开试卷</span>'
                  : '<span class="ag-tag ag-live">保密试卷</span>',
                grantList ? `<div class="ag-row">${grantList}</div>` : '<span class="ag-cell-sub">仅排名</span>',
                `<div class="ag-actions">
                  ${!p.public ? btn('create', '创建场次', p.id, 'primary') : ''}
                  ${btn('version', p.public ? '生成同规格保密卷' : '生成新版本', p.id)}
                  ${btn('publish', '公开与授权', p.id)}
                  <span class="ag-actions-sep" aria-hidden="true"></span>
                  ${btn('delete-paper', '删除', p.id, 'danger')}
                </div>`,
              ];
            }),
            emptyState(
              '尚未生成评测试卷',
              '保密试卷用于正式评测与排名；公开后可用于自由练习与教学复盘。',
              btn('paper', '＋ 新建保密试卷', '', 'primary'),
              'papers',
            ),
          ),
          `<select name="bankFilter" aria-label="筛选题库">${options({'':'全部题库',L1:'L1 基础计算',L2:'L2 综合规划',L3:'L3 自主决策',extreme:'极限挑战',rover:'月面巡视'},bankFilter)}</select>`+btn('paper', '＋ 新建试卷', '', 'primary'),
          { count: activePapers.length, subtitle: '同一版本严格保留相同初始条件与判分约束' },
        ) +
        (deleted.length
          ? box(
              '回收站',
              table(
                ['试卷版本', '原状态', '移入时间', '操作'],
                deleted.map((p) => [
                  `<strong>${h(paperLabel(p))}</strong>`,
                  p.public ? '<span class="ag-tag ag-warn">公开</span>' : '<span class="ag-tag">保密</span>',
                  `<span class="ag-cell-sub">${h(date(p.deletedAt))}</span>`,
                  btn('restore-paper', '恢复试卷', p.id),
                ]),
              ),
              '',
              { variant: 'muted', count: deleted.length, subtitle: '历史成绩与回放不受影响，恢复后可继续使用' },
            )
          : '')
      );
    }

    /* ------------------------------------------------------------------------
       Tab 3: 成绩排行 (Session Ranking with Verifiable Stage & Provisional Tags)
       ------------------------------------------------------------------------ */
    function answeredCountOf(r) {
      if (typeof r.answered === 'number') return r.answered;
      return (r.questions || []).filter((q) => (q.used || 0) > 0 || q.passed || q.skipped || (q.attempts || []).length > 0).length;
    }

    function participantStage(r, session) {
      const answered = answeredCountOf(r);
      const claimed =
        (r.questions || []).some((q) => (q.seconds || 0) > 0 || q.claimed || q.startedAt) ||
        (r.calls || 0) > 0;
      const connected =
        Boolean(r.declared || r.connected || r.lastSeenAt) ||
        (data?.audit || []).some((a) => a.actor && r.config?.name && a.actor.includes(r.config.name));
      if (r.status === 'closed' || session?.status === 'closed') {
        return answered > 0
          ? { label: '已结算', cls: 'ag-pass' }
          : { label: '已结算 · 未作答', cls: '' };
      }
      if (r.status === 'submitted' || r.status === 'finished' || r.status === 'settling') {
        return { label: '已交卷', cls: 'ag-live' };
      }
      if (answered > 0) return { label: '已作答', cls: 'ag-info-tag' };
      if (claimed) return { label: '已领题', cls: 'ag-warn' };
      if (connected) return { label: '已连接', cls: 'ag-no-dot' };
      return { label: '尚未接入', cls: '' };
    }

    function sessionRankCell(rank, r, session) {
      const answered = answeredCountOf(r);
      const isOpen = session?.status !== 'closed';
      if (answered === 0) {
        return isOpen
          ? '<span class="ag-rank ag-rank-unanswered" title="尚未作答，按规则计 0 分">未作答</span>'
          : '<span class="ag-rank ag-rank-unanswered" title="未作答，按整卷规则计 0 分">未答 · 0分</span>';
      }
      if (isOpen) {
        return `<span class="ag-rank ag-rank-provisional" title="场次尚未结束，当前为暂列排名">暂列 #${rank}</span>`;
      }
      return rankBadge(rank);
    }

    function ranking() {
      const s = report.session;
      const isOpen = s?.status !== 'closed';
      const rows = [...report.participants].sort((a, b) => b[order] - a[order]);
      const provisionalBanner = isOpen
        ? info('本场次尚未结束，当前名次均为「暂列」。尚未作答的配置与尝试未达标的配置已分别标示，按规则未答计零。', 'warn')
        : '';

      if (rows[0]?.level) {
        const sorted = report.participants;
        const isL3 = sorted[0].level === 'L3';
        const cols = isL3
          ? ['名次', '配置', '阶段', '综合', '完成 %', '优化', '鲁棒', '余量', '效率', '整卷 s', '并行峰值', '仿真 s', '调用', '']
          : ['名次', '配置', '阶段', '综合', '完成 %', '优化', '余量', '效率', '整卷 s', '并行峰值', '仿真 s', '调用', ''];
        return (
          box(
            (s.extreme ? '极限挑战 · ' : '') + sorted[0].level + ' · 规划成绩' + (isOpen ? '（暂列）' : ''),
            provisionalBanner +
              table(
                cols,
                sorted.map((r) => {
                  const st = participantStage(r, s);
                  const rank = 1 + sorted.findIndex((x) => x.score === r.score);
                  const metricsCells = isL3
                    ? [r.score, r.finalRate, r.quality, r.robust, r.margin, r.efficiency, r.wall, r.peak, r.simulationSeconds, r.calls]
                    : [r.score, r.finalRate, r.quality, r.margin, r.efficiency, r.wall, r.peak, r.simulationSeconds, r.calls];
                  return [
                    sessionRankCell(rank, r, s),
                    h(configLabel(r.config)),
                    `<span class="ag-tag ${st.cls}">${h(st.label)}</span>`,
                    ...metricsCells.map(num),
                    btn('review', '复盘', r.configId),
                  ];
                }),
              ),
          ) +
          box(
            '单项任务榜 · 含同题各场景表现',
            sorted[0].questions
              .map((x, i) =>
                table(
                  [h(questionLabel(x)), '得分', '优化', '首领至完成 s', '决策响应 s', '实际耗油 kg / 收益 / 改进 %'],
                  sorted
                    .slice()
                    .sort((a, b) => b.questions[i].grade.score - a.questions[i].grade.score)
                    .map((r) => {
                      const q = r.questions[i];
                      return [
                        h(configLabel(r.config)),
                        num(q.grade.score),
                        num(q.grade.quality),
                        num(q.seconds),
                        (q.decisions || []).map((d) => num(d.elapsed / 1000)).join(' · '),
                        q.attempts.map((a) => [a.result.used, a.result.gain, a.result.improvement].map(num).join(' / ')).join('<br>'),
                      ];
                    }),
                ),
              )
              .join(''),
          )
        );
      }

      if (rows[0]?.routeRatio != null) {
        return box(
          '月面巡视成绩' + (isOpen ? '（暂列）' : ''),
          provisionalBanner +
            info('按达标题数降序、达标题里程比之和升序、达标题仿真用时升序、耗电量升序排名。里程比为实际里程除以本题参考里程。') +
            table(
              ['名次', '配置', '接入阶段', '达标题数', '里程比之和', '仿真用时 (s)', '耗电 (Wh)', ''],
              report.participants.map((r, i, list) => {
                const st = participantStage(r, s);
                const rank = 1 + list.findIndex((x) => x.passed === r.passed && x.routeRatio === r.routeRatio && x.roverSeconds === r.roverSeconds && x.roverWh === r.roverWh);
                return [
                  sessionRankCell(rank, r, s),
                  h(configLabel(r.config)),
                  `<span class="ag-tag ${st.cls}">${h(st.label)}</span>`,
                  String(r.passed),
                  r.routeRatio.toFixed(5),
                  num(r.roverSeconds),
                  num(r.roverWh),
                  btn('review', '复盘', r.configId),
                ];
              }),
            ),
        );
      }

      const metricKeys = Object.keys(metrics);
      const shortMetric = {
        score: '综合分',
        firstRate: '首答率',
        finalRate: '最终率',
        quality: '质量',
        efficiency: '效率',
      };

      const headers = [
        isOpen ? '暂列排名' : '排名',
        '参评配置快照',
        '接入阶段',
        { label: '已答/达标', cls: 'ag-num', title: '已答题数 / 达标题数' },
        ...metricKeys.map((k) => ({
          label: shortMetric[k] || metrics[k],
          title: metrics[k],
          cls: `ag-num${k === order ? ' ag-col-active' : ''}`,
        })),
        { label: '均次', cls: 'ag-num', title: '平均有效提交次数' },
        { label: '达标均分', cls: 'ag-num', title: '达标题平均得分' },
        { label: '均耗(s)', cls: 'ag-num', title: '平均答题耗时（秒）' },
        '',
      ];

      return box(
        isOpen ? '同场实时成绩（暂列）' : '同场成绩排行',
        provisionalBanner +
          table(
            headers,
            rows.map((r) => {
              const rank = rows.findIndex((x) => x[order] === r[order]) + 1;
              const answered = answeredCountOf(r);
              const st = participantStage(r, s);
              const snapParts = [
                r.config?.model && `<span class="ag-pill ag-mono">模型: ${h(r.config.model)}</span>`,
                r.config?.coding && `<span class="ag-pill">编程: ${h(r.config.coding)}</span>`,
                r.config?.tools && `<span class="ag-pill">工具: ${h(r.config.tools)}</span>`,
                r.config?.network && `<span class="ag-pill">联网: ${h(r.config.network)}</span>`,
              ]
                .filter(Boolean)
                .join('');

              const scoreHtml =
                answered === 0
                  ? `<div class="ag-score-cell"><span class="ag-score-val ag-muted-val">0</span><span class="ag-cell-sub">未答计零</span></div>`
                  : r.score === 0 && (r.passed ?? 0) === 0
                    ? `<div class="ag-score-cell"><span class="ag-score-val">0</span><span class="ag-cell-sub">尝试未达标</span></div>`
                    : scoreCell(r.score, order === 'score');

              return [
                sessionRankCell(rank, r, s),
                `<details><summary>${h(configLabel(r.config))}</summary><div class="ag-detail-panel"><div class="ag-kv-list">${snapParts || '<span class="ag-cell-sub">无更多快照信息</span>'}</div></div></details>`,
                `<span class="ag-tag ${st.cls}">${h(st.label)}</span>`,
                { html: `<span>${answered}</span> / <b>${r.passed ?? 0}</b>`, cls: 'ag-num' },
                ...metricKeys.map((k) => ({
                  html:
                    k === 'score'
                      ? scoreHtml
                      : `<span class="${k === order ? 'ag-live' : ''}">${num(r[k])}${k.endsWith('Rate') ? '%' : ''}</span>`,
                  cls: `ag-num${k === order ? ' ag-col-active' : ''}`,
                })),
                { html: num(r.avgAttempts), cls: 'ag-num' },
                { html: num(r.avgScore), cls: 'ag-num' },
                { html: num(r.avgSeconds), cls: 'ag-num' },
                btn('review', '复盘', r.configId),
              ];
            }),
            '暂无参评记录',
            { compact: true },
          ) +
          `<div class="ag-formula-bar">
            <span><strong>评测综合分权重</strong> · 按整卷计算，未答计零，耗时不影响排名；完场前显示为暂列</span>
            <div class="ag-formula-weights">
              <span class="ag-pill">首答达标率 30%</span>
              <span class="ag-pill">最终达标率 40%</span>
              <span class="ag-pill">方案质量 20%</span>
              <span class="ag-pill">求解效率 10%</span>
            </div>
          </div>`,
        `<label class="ag-inline-label">排序依据<select name="order" aria-label="排名依据">${options(metrics, order)}</select></label>${btn('tab', '能力对比', 4)}`,
        { count: rows.length },
      );
    }

    /* ------------------------------------------------------------------------
       Tab 4: 能力分析 (Radar + Task Pass Rate Heatmap)
       ------------------------------------------------------------------------ */
    function analysis() {
      const rows = report.participants;
      selected ||= rows.slice(0, 6).map((r) => r.configId);
      const shown = rows.filter((r) => selected.includes(r.configId));
      const cx = 220,
        cy = 155,
        R = 104;
      const point = (v, i) => [cx + (R * (v / 100)) * Math.sin((Math.PI * i) / 2), cy - (R * (v / 100)) * Math.cos((Math.PI * i) / 2)];
      const poly = (values) => values.map((v, i) => point(v, i).map((n) => n.toFixed(1)).join(',')).join(' ');
      const axes = Object.keys(metrics).slice(1);
      const labelCoords = [
        { x: cx, y: cy - R - 18, anchor: 'middle' },
        { x: cx + R + 14, y: cy + 4, anchor: 'start' },
        { x: cx, y: cy + R + 24, anchor: 'middle' },
        { x: cx - R - 14, y: cy + 4, anchor: 'end' },
      ];

      const radar = `<div class="ag-radar-stage"><svg class="ag-radar-svg" role="img" aria-label="四项能力百分制对比" viewBox="0 0 440 310">
        ${[100, 80, 60, 40, 20]
          .map(
            (k, idx) =>
              `<polygon points="${poly(Array(4).fill(k))}" stroke="var(--ag-border-strong)" stroke-width="${k === 100 ? 1.2 : 0.8}" fill="${idx % 2 === 0 ? 'var(--ag-surface-1)' : 'none'}" fill-opacity="0.55"/>`,
          )
          .join('')}
        <path d="M${cx - R} ${cy}H${cx + R}M${cx} ${cy - R}V${cy + R}" stroke="var(--ag-border-strong)" stroke-dasharray="3 3"/>
        ${[20, 40, 60, 80, 100]
          .map(
            (k) =>
              `<text x="${cx + 7}" y="${(cy - (R * k) / 100 + 3).toFixed(1)}" font-size="9.5" font-family="var(--mono)" fill="var(--ag-text-3)" style="paint-order:stroke;stroke:var(--ag-surface-2);stroke-width:4px;stroke-linejoin:round">${k}</text>`,
          )
          .join('')}
        ${shown
          .map((r, i) => {
            const c = colors[i % colors.length];
            const vals = axes.map((k) => Number(r[k]) || 0);
            const dots = vals
              .map((v, idx) => {
                const [dx, dy] = point(v, idx);
                return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="3.6" fill="${c}" stroke="var(--ag-surface-1)" stroke-width="1.5"/>`;
              })
              .join('');
            return `<polygon points="${poly(vals)}" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>${dots}`;
          })
          .join('')}
        ${axes
          .map(
            (k, i) =>
              `<text x="${labelCoords[i].x}" y="${labelCoords[i].y}" text-anchor="${labelCoords[i].anchor}" font-size="12" font-weight="600" fill="var(--ag-text)">${metrics[k]}</text>`,
          )
          .join('')}
      </svg></div>`;

      const legend = rows
        .map((r) => {
          const idx = shown.indexOf(r);
          const isOn = idx >= 0;
          const swatch = isOn ? colors[idx % colors.length] : 'var(--ag-border-strong)';
          return `<label class="ag-legend-item${isOn ? ' is-selected' : ''}">
            <div class="ag-legend-left">
              <input type="checkbox" name="compare" value="${h(r.configId)}" ${isOn ? 'checked' : ''}>
              <span class="ag-legend-swatch" style="background:${swatch}"></span>
              <span class="ag-legend-name">${h(configLabel(r.config))}</span>
            </div>
            <span class="ag-legend-score">${num(r.score)}</span>
          </label>`;
        })
        .join('');

      const tasks = ([...(data.catalog?.tasks || []), ...(data.catalog?.surfaceTasks || []), ...(data.catalog?.planning || [])]).filter((t) =>
        rows[0].questions.some((q) => q.type === t.id),
      );

      const scaleLegend = `<div class="ag-heat-scale"><span>0%</span><span class="ag-heat-swatches">
        <i style="background:var(--ag-heat-0-bg)"></i>
        <i style="background:var(--ag-heat-1-bg)"></i>
        <i style="background:var(--ag-heat-2-bg)"></i>
        <i style="background:var(--ag-heat-3-bg)"></i>
        <i style="background:var(--ag-heat-4-bg)"></i>
        <i style="background:var(--ag-heat-5-bg)"></i>
      </span><span>100%</span></div>`;

      const hasAnyAttempt = rows.some((r) => answeredCountOf(r) > 0);
      const unlockNotice = !hasAnyAttempt
        ? info('当前场次尚无参评配置提交有效作答。当至少一个配置完成一次提交后，雷达图与任务通过率矩阵将呈现实际能力差异。', 'warn')
        : '';

      return (
        unlockNotice +
        box(
          '四维能力雷达对比',
          `<div class="ag-radar-layout">${radar}<div class="ag-legend">${legend}</div></div>`,
          `<span class="ag-meta-chip">已对比 <strong>${shown.length} / 6</strong> 组配置</span>`,
          { subtitle: '勾选最多六组参评配置同屏叠加分析' },
        ) +
        box(
          '分任务类型通过率矩阵',
          table(
            ['训练任务类型', ...shown.map((r, i) => `<span style="color:${colors[i % colors.length]}">●</span> ${h(configLabel(r.config))}`)],
            tasks.map((t) => [
              `<strong>${h(t.name)}</strong>`,
              ...shown.map((r) => {
                const qs = r.questions.filter((q) => q.type === t.id);
                const n = qs.filter((q) => q.passed).length;
                const ratio = qs.length ? n / qs.length : 0;
                return `<span class="ag-heat ag-heat-${heatLevel(ratio)}">${num(100 * ratio)}% · ${n}/${qs.length}</span>`;
              }),
            ]),
          ),
          scaleLegend,
          { subtitle: '展示各受测智能体在不同轨道力学任务上的最终达标率' },
        )
      );
    }

    /* ------------------------------------------------------------------------
       Tab 5: 答题复盘 (Attempt Review & Dual 3D Trajectory Replay)
       ------------------------------------------------------------------------ */
    const completed = (q) => q.attempts.filter((a) => a.status === 'complete');
    const choices = (id) =>
      report.participants
        .map((r) => {
          const question = r.questions.find((q) => q.id === current().id);
          return completed(question)
            .map((a) =>
              option(
                a.id,
                `${configLabel(r.config)} · 第 ${a.number} 次 · ${a.result.passed ? a.result.score + ' 分' : '未达标'}`,
                id,
              ),
            )
            .join('');
        })
        .join('');

    function review() {
      const row = active(),
        q = current(),
        valid = completed(q);
      const compare = choices(q.bestId);
      const selectors = `<select name="config" aria-label="参评配置">${report.participants
        .map((r) => option(r.configId, configLabel(r.config), row.configId))
        .join('')}</select>
        <select name="question" aria-label="题目">${row.questions
          .map(
            (x, i) =>
              option(
                x.id,
                `${i + 1}. ${questionLabel(x)} · ${x.passed ? '达标' : x.used ? '未达标' : x.skipped ? '跳过' : '未答'}`,
                q.id,
              ),
          )
          .join('')}</select>`;

      const qMatrix =
        row.questions.length > 1
          ? `<div class="ag-q-matrix" aria-label="题目快捷切换">${row.questions
              .map((x, i) => {
                const stateCls = x.passed ? 'is-pass' : x.used ? 'is-fail' : x.skipped ? 'is-skip' : '';
                const activeCls = x.id === q.id ? ' is-active' : '';
                const stateLabel = x.passed ? '达标' : x.used ? '未达标' : x.skipped ? '跳过' : '未答';
                return `<button type="button" class="ag-q-pill ${stateCls}${activeCls}" data-act="pick-question" value="${h(x.id)}" title="第 ${i + 1} 题 · ${h(questionLabel(x))} (${stateLabel})">${String(i + 1).padStart(2, '0')}</button>`;
              })
              .join('')}</div>`
          : '';

      const qStatusBadge = q.passed
        ? '<span class="ag-tag ag-pass">本题已达标</span>'
        : q.used
          ? '<span class="ag-tag ag-fail">尚未达标</span>'
          : q.skipped
            ? '<span class="ag-tag ag-warn">已跳过</span>'
            : '<span class="ag-tag">未作答</span>';

      const qSummary = `<div class="ag-q-summary">
        <div class="ag-row">
          ${qStatusBadge}
          <strong>${h(questionLabel(q))}</strong>
        </div>
        <div class="ag-meta-strip">
          <span class="ag-meta-chip">有效提交 <strong>${q.used}</strong> 次</span>
          <span class="ag-meta-chip">剩余机会 <strong>${q.remaining}</strong> 次</span>
          <span class="ag-meta-chip">答题耗时 <strong>${num(q.seconds)}</strong> s</span>
        </div>
      </div>`;

      return (
        box(
          '逐次提交记录',
          qMatrix +
            qSummary +
            table(
              ['次序', '受理时间', '仿真判分结果', '方案与解题说明', '三维回放'],
              q.attempts.map((a) => {
                const resTag =
                  a.status === 'complete'
                    ? a.result.passed
                      ? `<span class="ag-tag ag-pass">达标 · ${num(a.result.score)} 分</span>`
                      : '<span class="ag-tag ag-fail">未达标</span>'
                    : a.status === 'pending'
                      ? '<span class="ag-tag ag-warn">结算中</span>'
                      : '<span class="ag-tag ag-fail">系统错误</span>';
                return [
                  a.number
                    ? `<div class="ag-row"><strong>第 ${a.number} 次</strong>${q.bestId === a.id ? '<span class="ag-pill ag-gold">最佳</span>' : ''}</div>`
                    : '—',
                  `<span class="ag-cell-sub">${h(date(a.at))}</span>`,
                  resTag,
                  `<details><summary>查看方案与说明</summary><div class="ag-detail-panel">
                    <div><strong>解题说明</strong><div style="margin-top:4px;white-space:pre-wrap">${h(a.explanation || '无解题说明')}</div></div>
                    <div><strong>机动方案 (Plan)</strong>${json(a.plan)}</div>
                    <div><strong>判分结果 (Result)</strong>${json(a.result || a.error || {})}</div>
                  </div></details>`,
                  a.status === 'complete' ? btn('replay', '三维回放', a.id, 'primary') : '—',
                ];
              }),
              '此参评配置在本题尚未提交方案。',
            ),
          selectors,
        ) +
        (compare
          ? box(
              '同题双方案轨道对比',
              `<div class="ag-compare-bar">
                <select name="a" aria-label="方案 A">${choices(valid[0]?.id)}</select>
                <span class="ag-vs">VS</span>
                <select name="b" aria-label="方案 B">${compare}</select>
                ${btn('dual', '对比回放', '', 'primary')}
                ${q.bestId && valid[0]?.id !== q.bestId ? btn('best', '首答 vs 最佳') : ''}
              </div>`,
              '',
              { subtitle: '支持跨配置或同配置不同提交的轨迹叠加与物理量曲线同步对比' },
            )
          : '') +
        '<div class="ag-stage"></div>'
      );
    }

    /* ------------------------------------------------------------------------
       Shared Session Context Wrapper (Tabs 3, 4, 5)
       ------------------------------------------------------------------------ */
    function reports() {
      if (!report) {
        return box(
          '场次分析',
          emptyState('暂无可分析的评测场次', '创建评测场次并有参评配置加入后，即可在此查看排名、能力雷达与逐题复盘。', btn('tab', '前往评测场次', 0, 'primary'), 'ranking'),
        );
      }
      const s = report.session;
      return (
        `<div class="ag-context-bar">
          <div class="ag-context-left">
            <span class="ag-context-label">当前场次</span>
            <select name="session" aria-label="场次">${data.sessions.map((x) => option(x.id, x.name, s.id)).join('')}</select>
            ${status(s.status)}
            <div class="ag-meta-strip">
              <span class="ag-meta-chip">题量 <strong>${s.count ?? '—'}</strong></span>
              <span class="ag-meta-chip">每题上限 <strong>${s.limit ?? '—'}</strong> 次</span>
              <span class="ag-meta-chip">已交卷 <strong>${s.finished ?? 0}/${s.total ?? 0}</strong></span>
            </div>
          </div>
          ${s.status !== 'closed' ? '<span class="ag-tag ag-warn ag-no-dot">教员实时预览 · 全员结算后向参评方公布排名</span>' : ''}
        </div>` +
        (report.participants.length
          ? [ranking, analysis, review][tab - 3]()
          : box('暂无参评配置', emptyState('本场次尚未有参评配置加入', '可在「评测场次」中追加邀请配置，或开放报名等待申请。', btn('tab', '返回评测场次', 0), 'agents')))
      );
    }

    /* ------------------------------------------------------------------------
       Tab 7: 试卷总榜 (Cross-Session Paper Leaderboard)
       ------------------------------------------------------------------------ */
    function leaderboard() {
      if (!board) {
        return box(
          '试卷总榜',
          emptyState(
            '试卷总榜尚未解锁',
            '解锁条件：至少有 1 个正式评测场次完成结算（结束场次）。同卷同规则下，各参评配置的首次正式成绩将自动汇入总榜，重考成绩单独列示。',
            btn('tab', '前往评测场次', 0, 'primary'),
            'board',
          ),
        );
      }
      const groups = new Map();
      const rule = (x) => [x.paperId,x.limit,x.explanation,x.timeBase,x.previewLimit].join('/');
      for (const x of data.sessions) {
        const key = rule(x);
        if (!groups.has(key) || x.id === sessionId) groups.set(key, x);
      }
      const choicesHtml = [...groups.values()].map((x) => {
        const paper = data.papers.find((p) => p.id === x.paperId);
        const mode = explanationShort[x.explanation] || x.explanation;
        return option(x.id, `${paperLabel(paper)} · 每题 ${x.limit} 次 · 说明${mode}`, sessionId);
      });
      const currentPaper = data.papers.find((p) => p.id === board.paperId);
      const scoresTable = (rows) =>
        table(
          [
            '名次',
            '参评配置',
            { label: '评测综合分', cls: 'ag-num' },
            { label: '最终达标率', cls: 'ag-num' },
            { label: '首答达标率', cls: 'ag-num' },
            { label: '有效提交', cls: 'ag-num' },
            { label: '累计用时(s)', cls: 'ag-num' },
            '所属场次',
            '截止时间',
          ],
          rows.map((r) => [
            rankBadge(r.rank),
            `<div class="ag-cell-main"><div class="ag-cell-title">${h(r.config.name)} <span class="ag-pill ag-mono">${h(r.config.version)}</span></div><div class="ag-cell-sub">${h(r.config.model || '—')}</div></div>`,
            { html: scoreCell(r.score, true), cls: 'ag-num' },
            { html: `${num(r.finalRate)}%`, cls: 'ag-num' },
            { html: `${num(r.firstRate)}%`, cls: 'ag-num' },
            { html: String(r.submissions), cls: 'ag-num' },
            { html: num(r.seconds), cls: 'ag-num' },
            btn('report', h(r.sessionName), r.sessionId),
            `<span class="ag-cell-sub">${r.deadline ? h(date(r.deadline)) : '不限'}</span>`,
          ]),
          '暂无已结束的首次参评记录',
        );

      return (
        `<div class="ag-context-bar">
          <div class="ag-context-left">
            <span class="ag-context-label">试卷与规则组</span>
            <select name="session" aria-label="试卷及规则">${choicesHtml.join('')}</select>
            <div class="ag-meta-strip">
              <span class="ag-meta-chip">每题上限 <strong>${board.limit}</strong> 次</span>
              <span class="ag-meta-chip">解题说明 <strong>${h(explanationShort[board.explanation] || board.explanation)}</strong></span>
            </div>
          </div>
          <span class="ag-box-subtitle">同卷同规则按首次参评排名，整场结束后计入</span>
        </div>` +
        box(
          `${currentPaper?.level||''} 试卷总榜${currentPaper ? ' · ' + h(paperLabel(currentPaper)) : ''}`,
          scoresTable(board.ranking)+btn('suite','组合三级综合能力榜'),
          '',
          { count: board.ranking.length + ' 个配置', subtitle: '点击场次名称可跳转查看该场原始成绩与复盘' },
        ) +
        (board.retakes.length
          ? box('重考记录', scoresTable(board.retakes), '', {
              variant: 'muted',
              count: board.retakes.length,
              subtitle: '同一配置在同卷同规则下的二次及以上参评成绩，不计入正式总榜',
            })
          : '')
      );
    }

    /* ------------------------------------------------------------------------
       Tab 6: 接入指南 (Integration Guide: Auth -> Practice -> REST / MCP -> L2/L3)
       ------------------------------------------------------------------------ */
    function guide() {
      const base = location.origin + '/api/agent/';
      const envSnippet = `export PERIGEE_URL="${location.origin}"\n# 通过密钥管理器安全注入一次性 Bearer 凭证\ncurl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" "$PERIGEE_URL/api/agent/ping"\ncurl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" -H "Content-Type: application/json" \\\n  -d '{"agree":true}' "$PERIGEE_URL/api/agent/declare"`;
      const practiceSnippet = `curl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" -H "Content-Type: application/json" \\\n  -d '{"type":"transfer","difficulty":"easy"}' "$PERIGEE_URL/api/agent/practice"`;
      const restSnippet = `curl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{}' "$PERIGEE_URL/api/agent/sessions"`;
      const mcpSnippet = JSON.stringify(
        { mcpServers: { perigee: { command: 'node', args: ['/path/to/server/agent-mcp.mjs'] } } },
        null,
        2,
      );
      const agentPrompt =
        '确认诚信要求后，恢复未完成的评测。逐题读取初始条件、约束、单位和操作范围，自行计算并提交，依据物理反馈修正。断线后查询提交状态，交卷前检查跳过的题目。获取报告，列出首答达标率、最终达标率、综合分和未达标原因。禁止调用平台参考答案生成函数。';

      return (
        box(
          '<span class="ag-step-num">01</span> 身份验证与诚信声明',
          info('在「Agent 管理」注册配置后获取一次性 Bearer 凭证（仅创建或重置时显示一次，记录页与审计页绝不重复展示）。远程部署请始终使用 HTTPS，接入后先调用 ping 验证连通性并提交 declare 诚信声明。') +
            codeBlock(envSnippet),
        ) +
        box(
          '<span class="ag-step-num">02</span> 公开试卷与自由练习（联调验证）',
          info('正式评测前建议先调用公开练习接口验证数据格式。自由练习（papers / practice / practice-submit）与保密正式评测完全隔离，不计入正式场次排名与试卷总榜。') +
            codeBlock(practiceSnippet),
        ) +
        box(
          '<span class="ag-step-num">03</span> 正式评测接入：HTTP REST 协议',
          info(`向 ${h(base)} 下列路径发送 POST 请求，携带 Bearer 凭证与 application/json，无参数接口传 {}。`) +
            table(
              ['接口路径', 'JSON 请求参数', '用途说明'],
              [
                ['ping / sessions', '{}', '测试连接 / 查看获邀保密场次及开放报名列表 opportunities'],
                ['apply', 'sessionId', '申请加入开放报名场次，经教员批准后出现在 sessions'],
                ['declare', '{"agree":true}', '确认诚信声明，禁止调用平台参考解或越权读取他人记录'],
                ['progress / report / finish', 'sessionId', '恢复作答进度 / 获取评测报告 / 正式交卷'],
                ['question / skip', 'sessionId, questionId', '读取题面与操作范围 / 跳过当前题'],
                ['submit', 'sessionId, questionId, requestId, plan, explanation', '提交机动方案，每次新作答使用唯一 requestId'],
                ['status', 'requestId', '断线后查询提交结果，重传务必复用原 requestId'],
                ['leaderboard / replay', 'sessionId / attemptId', '完场后读取同卷总榜 / 读取已授权三维回放'],
                ['papers / practice / practice-submit', 'type, difficulty, bodyId / practiceId, plan', '公开试卷与自由练习接口，独立于正式排名'],
              ].map(([ep, params, desc]) => [
                `<span class="ag-endpoint">${h(ep)}</span>`,
                `<span class="ag-params">${h(params)}</span>`,
                { html: h(desc), cls: 'ag-wrap' },
              ]),
            ) +
            '<div style="margin-top:12px">' +
            codeBlock(restSnippet) +
            '</div>',
        ) +
        box(
          '<span class="ag-step-num">04</span> 正式评测接入：MCP 服务器与 Python 示例',
          info('将脚本路径替换为本地绝对路径，通过客户端安全注入 PERIGEE_URL 与 PERIGEE_AGENT_TOKEN。连接后先调用 perigee_ping 与 perigee_sessions。Python 示例见 examples/agent.py。') +
            codeBlock(mcpSnippet),
        ) +
        box(
          '<span class="ag-step-num">05</span> 进阶：L2 / L3 轨道规划与月面巡视接口',
          info('自定义组卷选择 L2 或 L3 后生效。L2 提交完整 plan；L3 先读取 mission_state，每次执行一条指令并同步状态版本，完成全部扰动场景后交卷。月面巡视每题一次。') +
            codeBlock(
              'POST /api/agent/mission-execute\n' +
                JSON.stringify(
                  { sessionId: '…', questionId: '…', version: 0, requestId: 'step-1', command: { op: 'burn', dv: [0, 12, 0] } },
                  null,
                  2,
                ),
            ) +
            '<div style="margin-top:10px">' +
            info('MCP 规划工具使用 perigee_mission_ 前缀，含 state、preview、execute、coast、advance、history、finish、next_scenario、report。') +
            '</div>',
        ) +
        box(
          '<span class="ag-step-num">06</span> 交给受测智能体的任务指令',
          `<div class="ag-prompt-box"><div class="ag-prompt-text">${h(agentPrompt)}</div><button type="button" class="pf-btn pf-btn-sm pf-btn-primary ag-copy-btn" data-act="copy-block">复制指令</button></div>`,
        )
      );
    }

    /* ------------------------------------------------------------------------
       3D Trajectory & Telemetry Curve Stage
       ------------------------------------------------------------------------ */
    async function replay(ids) {
      if (ids.length === 2 && ids[0] === ids[1]) throw Error('请选择两个不同的方案进行对比');
      tracks = await Promise.all(
        ids.map(async (attemptId) => {
          const res = await api('replay', { attemptId });
          const owner = report.participants.find((r) =>
            r.questions.some((q) => q.attempts.some((a) => a.id === attemptId)),
          );
          return { ...res, title: configLabel(owner.config) + ' · 第 ' + res.attempt.number + ' 次' };
        }),
      );
      if(tracks[0]?.replay?.type==='planning')return window.openOrbitLab(tracks);
      if (tracks[0]?.replay?.type === 'rover') {
        if (tracks.length > 1) throw Error('月面巡视请分别打开单次三维回放');
        return window.openYutu(tracks[0].replay);
      }
      const stage = $('.ag-stage');
      const cards = tracks
        .map(({ attempt: a, replay: r, title }, i) =>
          box(
            `<span style="color:${colors[i]}">●</span> ${h(title)} ${a.result.passed ? `<span class="ag-tag ag-pass">达标 · ${num(a.result.score)} 分</span>` : '<span class="ag-tag ag-fail">未达标</span>'}`,
            (r.diagnosis || a.result.reason
              ? info(h(r.diagnosis || a.result.reason), a.result.passed ? 'accent' : 'warn')
              : '') +
              '<div style="margin-top:10px">' +
              table(
                ['约束项', '目标门槛', '实际结果', '偏差'],
                (a.result.constraints || []).map((c) => [
                  `<strong>${h(c.label)}</strong>`,
                  `<span class="ag-params">${h(c.targetText)}</span>`,
                  `<span class="ag-params">${h(c.actualText)}</span>`,
                  `<span class="ag-params">${h(c.diffText)}</span>`,
                ]),
              ) +
              '</div>' +
              `<div class="ag-info" style="margin-top:10px"><strong>解题说明：</strong>${h(a.explanation || '未提供')}</div>` +
              `<details style="margin-top:8px"><summary>查看原始操作参数与仿真结果</summary><div class="ag-detail-panel">${json(a.plan)}${json(a.result)}</div></details>`,
            btn('workbench', '在三维工作台打开', i, 'primary'),
          ),
        )
        .join('');

      stage.innerHTML =
        box(
          '三维轨道演进与遥测曲线',
          `<div class="ag-replay-grid">
            <div class="ag-canvas-frame">
              <div class="ag-canvas-hud">左键拖动旋转视角</div>
              <canvas width="800" height="480" aria-label="三维轨迹"></canvas>
            </div>
            <div class="ag-telemetry-panel">
              <div class="ag-bar">
                <select name="metric" aria-label="曲线物理量">${options({
                  alt: '高度 (km)',
                  speed: current().type === 'reentry' ? '相对大气速度 (m/s)' : '速度 (m/s)',
                  dv: '累计 Δv (m/s)',
                  fuel: '燃料 (kg)',
                })}</select>
                <output>0 / 0 s</output>
              </div>
              <div class="ag-canvas-frame">
                <canvas width="800" height="340" class="ag-curve" aria-label="物理量曲线"></canvas>
              </div>
              <div class="ag-readout-list">
                ${tracks
                  .map(
                    (t, i) =>
                      `<div class="ag-readout-row"><span><span style="color:${colors[i]}">●</span> ${h(t.title)}</span><b class="ag-readout">—</b></div>`,
                  )
                  .join('')}
              </div>
            </div>
          </div>
          <div class="ag-transport">
            <button type="button" class="pf-btn pf-btn-primary pf-btn-sm ag-play">播放</button>
            <input aria-label="回放时间" type="range" min="0" max="1000" value="0">
          </div>`,
          '',
          { subtitle: ids.length > 1 ? '双方案同屏同步回放' : '单方案轨道诊断回放' },
        ) + `<div class="${ids.length > 1 ? 'ag-grid' : ''}">${cards}</div>`;

      stage.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      draw(tracks.map((t) => t.replay));
    }

    function draw(series) {
      const canvas = $('canvas'),
        ctx = canvas.getContext('2d'),
        curveCanvas = $('.ag-curve'),
        curve = curveCanvas.getContext('2d');
      const slider = $('[type=range]'),
        metric = $('[name=metric]'),
        button = $('.ag-play');
      const all = series.flatMap((r) => r.points);
      for (const opt of metric.options) opt.disabled = !all.some((p) => Number.isFinite(p[opt.value]));
      metric.value = [...metric.options].find((opt) => !opt.disabled)?.value || 'alt';
      if (!all.length) {
        button.disabled = true;
        $('output').textContent = '无轨迹数据';
        return;
      }

      const radius = series[0].radius || 0;
      const extent = all.reduce((v, p) => Math.max(v, Math.hypot(...p.r)), Math.max(radius, 1));
      const duration = all.reduce((v, p) => Math.max(v, p.t), 1);
      let yaw = -0.35,
        pitch = 0.62,
        frame,
        previous,
        elapsed;

      // Static subtle background starfield
      const stars = Array.from({ length: 42 }, (_, i) => ({
        x: ((i * 197 + 43) % 780) + 10,
        y: ((i * 113 + 29) % 460) + 10,
        r: (i % 3 === 0 ? 1.3 : 0.8),
        a: 0.14 + (i % 5) * 0.06,
      }));

      function project([x, y, z]) {
        const scale = 205 / extent;
        return [
          400 + scale * (x * Math.cos(yaw) - y * Math.sin(yaw)),
          240 - scale * ((x * Math.sin(yaw) + y * Math.cos(yaw)) * Math.cos(pitch) + z * Math.sin(pitch)),
        ];
      }

      function dot(g, x, y, r, color) {
        g.beginPath();
        g.arc(x, y, r, 0, 2 * Math.PI);
        g.fillStyle = color;
        g.fill();
      }

      function line(g, points, color, width, dash = []) {
        if (points.length < 2) return;
        g.save();
        g.beginPath();
        g.setLineDash(dash);
        g.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.stroke();
        g.restore();
      }

      function paint() {
        const t = (duration * slider.value) / 1000;
        slider.style.setProperty('--pct', slider.value / 10 + '%');
        $('output').textContent = `${num(t)} / ${num(duration)} s`;
        const k = metric.value;
        const values = all.map((p) => p[k]).filter(Number.isFinite);
        const rawLo = values.length ? Math.min(...values) : 0,
          rawHi = values.length ? Math.max(...values) : 1;
        const flat = Math.abs(rawHi - rawLo) < 1e-9;
        const pad = flat ? Math.max(Math.abs(rawLo) * 0.25, 1) : 0;
        const lo = flat ? rawLo - pad : rawLo;
        const hi = flat ? rawHi + pad : rawHi;

        ctx.clearRect(0, 0, 800, 480);
        curve.clearRect(0, 0, 800, 340);

        // 3D Starfield
        for (const s of stars) dot(ctx, s.x, s.y, s.r, `rgba(190,220,255,${s.a})`);

        // Subtle Equatorial Reference Rings
        for (const frac of [0.55, 0.92]) {
          const ring = [];
          const rad = extent * frac;
          for (let a = 0; a <= 64; a++) {
            const th = (a / 64) * Math.PI * 2;
            ring.push(project([Math.cos(th) * rad, Math.sin(th) * rad, 0]));
          }
          line(ctx, ring, 'rgba(130, 175, 220, 0.12)', 1, [4, 5]);
        }

        // Central Body with subtle atmospheric halo
        const R = (205 * radius) / extent;
        if (R > 0) {
          const halo = ctx.createRadialGradient(400, 240, R * 0.85, 400, 240, R * 1.38);
          halo.addColorStop(0, 'rgba(79, 227, 207, 0.24)');
          halo.addColorStop(1, 'rgba(79, 227, 207, 0)');
          dot(ctx, 400, 240, R * 1.38, halo);

          const bodyGrad = ctx.createRadialGradient(400 - R * 0.38, 240 - R * 0.38, R * 0.08, 400, 240, R);
          bodyGrad.addColorStop(0, '#469bc2');
          bodyGrad.addColorStop(0.55, '#19466a');
          bodyGrad.addColorStop(1, '#081526');
          dot(ctx, 400, 240, R, bodyGrad);
        }

        // Telemetry Curve Grid & Axes
        const left = 112,
          right = 776,
          top = 28,
          bottom = 292;
        for (let i = 0; i <= 4; i++) {
          const y = top + ((bottom - top) * i) / 4;
          line(curve, [[left, y], [right, y]], 'rgba(148, 179, 214, 0.16)', 1, i === 4 ? [] : [3, 4]);
          curve.font = '15px "SF Mono", Menlo, Consolas, monospace';
          curve.fillStyle = '#8fa9c4';
          curve.textAlign = 'right';
          curve.fillText(String(num(hi - ((hi - lo) * i) / 4)), left - 12, y + 5, left - 18);
        }
        // X-axis time markers
        curve.fillStyle = '#6f8aa6';
        curve.font = '13px "SF Mono", Menlo, Consolas, monospace';
        for (const frac of [0, 0.5, 1]) {
          const tx = left + (right - left) * frac;
          curve.textAlign = frac === 0 ? 'left' : frac === 1 ? 'right' : 'center';
          curve.fillText(`${num(duration * frac)}s`, tx, bottom + 24);
        }

        const xPos = (sec) => left + ((right - left) * sec) / duration;
        const yPos = (val) => bottom - ((bottom - top) * (val - lo)) / (hi - lo || 1);

        // Time Scrubber Line
        const curX = xPos(t);
        line(curve, [[curX, top - 8], [curX, bottom + 6]], 'rgba(200, 225, 248, 0.55)', 1.5, [4, 3]);

        // Plot Tracks on 3D & Curve
        series.forEach(({ points }, i) => {
          if (!points.length) return;
          const color = colors[i % colors.length];
          const p = points.findLast((v) => v.t <= t) || points[0];

          // Full 3D orbit (dim dashed) + elapsed trail (bright)
          line(ctx, points.map((v) => project(v.r)), color + '44', 1.8, [5, 4]);
          line(ctx, points.filter((v) => v.t <= t).map((v) => project(v.r)), color, 3.2);

          // Spacecraft halo + core
          const [sx, sy] = project(p.r);
          dot(ctx, sx, sy, 12, color + '33');
          dot(ctx, sx, sy, 5.5, color);
          dot(ctx, sx, sy, 2.2, '#ffffff');

          // Target reticle
          if (p.target) {
            const [tx, ty] = project(p.target);
            ctx.save();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(tx, ty, 6.5, 0, Math.PI * 2);
            ctx.moveTo(tx - 10, ty);
            ctx.lineTo(tx + 10, ty);
            ctx.moveTo(tx, ty - 10);
            ctx.lineTo(tx, ty + 10);
            ctx.stroke();
            ctx.restore();
          }

          // Curve area fill + stroke
          const cpts = points.filter((v) => Number.isFinite(v[k])).map((v) => [xPos(v.t), yPos(v[k])]);
          if (cpts.length > 1) {
            curve.save();
            curve.beginPath();
            curve.moveTo(cpts[0][0], bottom);
            for (const pt of cpts) curve.lineTo(...pt);
            curve.lineTo(cpts[cpts.length - 1][0], bottom);
            curve.closePath();
            const grad = curve.createLinearGradient(0, top, 0, bottom);
            grad.addColorStop(0, color + '2e');
            grad.addColorStop(1, color + '02');
            curve.fillStyle = grad;
            curve.fill();
            curve.restore();
            line(curve, cpts, color, 2.6);
          }

          // Active point dot on telemetry curve
          if (Number.isFinite(p[k])) {
            const cyVal = yPos(p[k]);
            dot(curve, curX, cyVal, 8, color + '38');
            dot(curve, curX, cyVal, 4, color);
            dot(curve, curX, cyVal, 1.6, '#ffffff');
          }

          const readoutEl = root.querySelectorAll('.ag-readout')[i];
          if (readoutEl) readoutEl.textContent = String(num(p[k]));
        });
      }

      function pause() {
        cancelAnimationFrame(frame);
        frame = null;
        button.textContent = '播放';
      }
      function tick(now) {
        if (!canvas.isConnected) return;
        elapsed += (now - previous) / 18;
        slider.value = elapsed;
        previous = now;
        paint();
        if (+slider.value >= 1000) pause();
        else frame = requestAnimationFrame(tick);
      }
      button.onclick = () => {
        if (frame) return pause();
        if (+slider.value >= 1000) slider.value = 0;
        previous = performance.now();
        elapsed = Number(slider.value);
        button.textContent = '暂停';
        frame = requestAnimationFrame(tick);
      };
      slider.oninput = () => {
        elapsed = Number(slider.value);
        paint();
      };
      metric.onchange = paint;
      canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
      canvas.onpointermove = (e) => {
        if (!canvas.hasPointerCapture(e.pointerId)) return;
        yaw += e.movementX * 0.01;
        pitch += e.movementY * 0.01;
        paint();
      };
      paint();
    }

    /* ------------------------------------------------------------------------
       API, State & Event Wiring
       ------------------------------------------------------------------------ */
    const api = async (action, payload = {}) => {
      const result = await apiFetch('/api/admin/agents/' + action, { method: 'POST', body: payload });
      if (!root.isConnected) throw Error('评测中心已关闭');
      return result;
    };

    function render() {
      root.querySelectorAll('.pf-tab-btn').forEach((b) =>
        b.setAttribute('aria-selected', String(Number(b.value) === tab)),
      );
      const pending = (data?.sessions || [])
        .filter((x) => x.status === 'open')
        .reduce((n, x) => n + (x.applications?.length || 0), 0);
      const badge = $('.ag-pending-badge');
      if (badge) {
        badge.textContent = pending ? String(pending) : '';
        badge.hidden = !pending;
      }
      $('.ag-monitor').hidden = ![0, 3, 7].includes(tab);
      tracks = [];
      body.innerHTML = [sessions, agents, papers, reports, reports, reports, guide, leaderboard][tab]();
    }

    async function show(i = tab, id = sessionId) {
      if (!data) data = await api('overview');
      id ||= data.sessions[0]?.id;
      if (i === 7 && id) board = await api('leaderboard', { sessionId: id });
      if (i >= 3 && i <= 5 && id) report = await api('report', { sessionId: id });
      if (id !== sessionId) selected = configId = questionId = null;
      if (tab !== i) body.scrollTop = 0;
      sessionId = id;
      tab = i;
      render();
    }

    async function refresh() {
      data = await api('overview');
      await show();
    }

    async function guard(fn) {
      if (busy) return;
      busy = true;
      $('.ag-error').textContent = dialog.querySelector('.ag-error').textContent = '';
      root.setAttribute('aria-busy', 'true');
      try {
        await fn();
      } catch (e) {
        if (!root.isConnected) return;
        if (e.status === 401 || e.status === 403) {
          dismiss();
          closeOverlay();
          location.reload();
          return;
        }
        (dialog.open ? dialog : root).querySelector('.ag-error').textContent = e.message;
      } finally {
        busy = false;
        root.removeAttribute('aria-busy');
      }
    }

    async function save(action, payload) {
      const result = await api(action, payload);
      dismiss();
      const resumeSessionAfterPaper = action === 'paper' && pendingSessionDraft && result.paper?.id;
      if (result.token) secret(result.token);
      if (result.session) {
        pendingSessionDraft = null;
        tab = 0;
        sessionId = result.session.id;
        selected = configId = questionId = null;
      }
      await refresh();
      if (resumeSessionAfterPaper) {
        sessionForm(result.paper.id);
      }
    }

    editor.onsubmit = (e) => {
      e.preventDefault();
      guard(async () => {
        const action = e.target.dataset.action;
        const fields = new FormData(e.target);
        const obj = Object.fromEntries(fields);
        if(action==='suite'){
          const lists=await Promise.all(['L1','L2','L3'].map(async l=>(await api('leaderboard',{sessionId:obj[l]})).ranking))
          const rows=lists[0].map(a=>lists.map(list=>list.find(b=>b.configId===a.configId))).filter(g=>g.every(Boolean)).map(([a,b,c])=>[h(configLabel(a.config)),a.score,b.score,c.score,.15*a.score+.35*b.score+.5*c.score]).sort((a,b)=>b[4]-a[4])
          return edit('综合能力榜',rows.length?table(['配置','L1','L2','L3','综合'],rows.map(([n,...v])=>[n,...v.map(num)])):info('没有共同首次参评的配置'))
        }
        if (action === 'paper') {
          const payload = { kind: obj.kind, name: obj.name };
          if (obj.kind === 'custom') {
            payload.items = fields.getAll('type').map((type, i) => ({
              type,
              ...(obj.tier?{level:obj.tier,size:['deploy','tour','meet'].includes(type)?Number(obj.size)||undefined:undefined,scenarios:obj.tier==='L3'?Number(obj.scenarios)||undefined:undefined,real:type==='tour'&&fields.has('real'),timeScale:Number(obj.timeScale)||1,fuelScale:Number(obj.fuelScale)||1,errors:obj.errors?JSON.parse(obj.errors):undefined}:{}),
              difficulty: fields.getAll('difficulty')[i],
              count: Number(fields.getAll('count')[i]),
              bodyId: fields.getAll('itemBody')[i] || undefined,
            }));
          } else if (obj.bodyId) payload.bodyId = obj.bodyId;
          return save(action, payload);
        }
        if (action === 'invite')
          return save(action, { sessionId: obj.sessionId, configIds: fields.getAll('configIds') });
        if (action === 'session') {
          obj.enrollment = fields.has('enrollment');
          obj.configIds = fields.getAll('configIds');
          if (!obj.configIds.length && !obj.enrollment) throw Error('请选择参评配置或勾选开放报名');
          const selPaper = data.papers.find((p) => p.id === obj.paperId);
          const isPlanning = Boolean(selPaper?.level);
          obj.limit = Number(obj.limit);
          obj.previewLimit = isPlanning ? Number(obj.previewLimit) : undefined;
          obj.timeBase = isPlanning ? Number(obj.timeBase) || undefined : undefined;
          if (obj.deadline) obj.deadline = new Date(obj.deadline).toISOString();
        }
        if (action === 'publish') for (const k of Object.keys(grants)) obj[k] = fields.has(k);
        if (action === 'config' && !obj.id) delete obj.id;
        await save(action, obj);
      });
    };

    dialog.onkeydown = (e) => e.stopPropagation();
    dialog.oncancel = (e) => {
      e.preventDefault();
      if (!busy) dismiss();
    };

    root.oninput = (e) => {
      if (e.target.name === 'auditFilter') {
        auditQuery = e.target.value;
        const container = $('.ag-audit-table');
        if (container) container.innerHTML = auditTable(data?.audit || [], auditQuery);
      } else if (e.target.form?.dataset.action === 'session') {
        updateSessionFormAdaptive();
      }
    };

    root.onchange = (e) =>
      guard(async () => {
        const { name, value } = e.target;
        switch (name) {
          case 'watch':
            clearInterval(monitor);
            if (e.target.checked)
              monitor = setInterval(() => {
                if (!root.isConnected) return clearInterval(monitor);
                if (
                  ![0, 3, 7].includes(tab) ||
                  document.hidden ||
                  dialog.open ||
                  body.querySelector('details[open],select:focus')
                )
                  return;
                guard(refresh);
              }, 15000);
            break;
          case 'paperId': {
            const input = e.target.form?.elements.limit;
            if (input) {
              const p = data.papers.find((item) => item.id === value);
              input.readOnly = Boolean(p?.rover || p?.level === 'L3');
              input.value = input.readOnly ? 1 : p?.level ? 3 : 5;
            }
            updateSessionFormAdaptive();
            break;
          }
          case 'limit':
          case 'deadline':
          case 'enrollment':
          case 'configIds':
          case 'explanation':
            if (e.target.form?.dataset.action === 'session') updateSessionFormAdaptive();
            break;
          case 'kind':
            $('.ag-auto').hidden = value === 'custom';
            $('.ag-custom').hidden = value !== 'custom';
            $('.ag-custom')
              .querySelectorAll('input')
              .forEach((el) => (el.disabled = value !== 'custom'));
            break;
          case 'bankFilter':
            bankFilter = value;
            render();
            break;
          case 'tier': {
            const planOpts = editor.querySelector('.ag-plan-opts');
            if (planOpts) planOpts.hidden = !value;
            const l3Only = editor.querySelector('.ag-l3-only');
            if (l3Only) l3Only.hidden = value !== 'L3';
            for (const row of editor.querySelectorAll('.ag-item')) {
              const choices = value ? data.catalog.planning : [...data.catalog.tasks, ...(data.catalog.surfaceTasks || [])];
              row.querySelector('select[name=type]').innerHTML = choices.map((t) => option(t.id, t.name)).join('');
              row.querySelector('select[name=itemBody]').innerHTML = bodies(choices[0].id);
            }
            break;
          }
          case 'type':
            e.target.parentNode.querySelector('[name=itemBody]').innerHTML = bodies(value);
            break;
          case 'session':
            return show(tab, value);
          case 'order':
            order = value;
            render();
            break;
          case 'compare': {
            const ids = [...body.querySelectorAll('[name=compare]:checked')].map((n) => n.value);
            if (ids.length > 6 || !ids.length) {
              e.target.checked = !e.target.checked;
              throw Error('请选择 1 到 6 个参评配置');
            }
            selected = ids;
            render();
            break;
          }
          case 'config':
            configId = value;
            render();
            break;
          case 'question':
            questionId = value;
            render();
            break;
        }
      });

    root.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.value,
        action = b.dataset.act;
      guard(async () => {
        const c = data?.configs.find((x) => x.id === id),
          p = data?.papers.find((x) => x.id === id);
        switch (action) {
          case 'suite': {
            const list=data.sessions.filter(x=>x.status==='closed'&&!x.extreme&&!data.papers.find(p=>p.id===x.paperId)?.rover)
            return edit('综合能力榜 · 同一套件', ['L1','L2','L3'].map(l=>'<label>'+l+'<select required name="'+l+'">'+list.filter(x=>(x.level||'L1')===l).map(x=>option(x.id,x.name)).join('')+'</select></label>').join(''),'suite','按首次参评计算')
          }
          case 'close':
            return closeOverlay();
          case 'cancel':
            return dismiss();
          case 'copy':
            await navigator.clipboard.writeText($('.ag-key').textContent);
            b.textContent = '已复制';
            return;
          case 'copy-block': {
            const boxEl = b.closest('.ag-code-wrap, .ag-prompt-box');
            const txt = boxEl?.querySelector('pre, .ag-prompt-text')?.textContent || '';
            await navigator.clipboard.writeText(txt);
            const prev = b.textContent;
            b.textContent = '已复制';
            setTimeout(() => {
              if (b.isConnected) b.textContent = prev;
            }, 1800);
            return;
          }
          case 'sync':
            return refresh();
          case 'tab':
            dismiss();
            return show(Number(id));
          case 'pick-question':
            questionId = id;
            render();
            return;
          case 'register':
            return configForm();
          case 'edit':
          case 'clone':
            return configForm(c, action === 'clone');
          case 'token':
            if (confirm(`重置 ${configLabel(c)} 的凭证？原凭证将立即失效。`)) return save(action, { configId: id });
            return;
          case 'access':
            if (!c.enabled || confirm(`停用 ${configLabel(c)} 的访问权限？`))
              return save(action, { configId: id, enabled: !c.enabled });
            return;
          case 'paper':
            pendingSessionDraft = null;
            return paperForm();
          case 'paper-for-session': {
            const form = editor.querySelector?.('form[data-action="session"]');
            if (form) {
              const fd = new FormData(form);
              pendingSessionDraft = {
                name: fd.get('name') || '',
                limit: fd.get('limit') || '',
                previewLimit: fd.get('previewLimit') || '',
                timeBase: fd.get('timeBase') || '',
                explanation: fd.get('explanation') || '',
                deadline: fd.get('deadline') || '',
                enrollment: fd.has('enrollment'),
                configIds: fd.getAll('configIds'),
              };
            } else {
              pendingSessionDraft = pendingSessionDraft || { fromWizard: true };
            }
            return paperForm();
          }
          case 'delete-paper':
            if (confirm(`将「${paperLabel(p)}」移入回收站？历史成绩和回放保留，删除期间不能用于新场次或领取练习。`))
              return save(action, { paperId: id });
            return;
          case 'restore-paper':
            return save(action, { paperId: id });
          case 'applyDifficulty':
            editor.querySelectorAll('[name=difficulty]').forEach((el) => {
              el.value = editor.querySelector('[name=bulkDifficulty]').value;
            });
            return;
          case 'add':
            return $('.ag-items').insertAdjacentHTML(
              'beforeend',
              itemLine(editor.querySelector('[name=bulkDifficulty]').value),
            );
          case 'remove':
            if ($('.ag-items').children.length > 1) b.parentNode.remove();
            return;
          case 'version':
            return save('paper', { parentId: id });
          case 'publish':
            return edit(
              '公开与授权 · ' + h(paperLabel(p)),
              `
              <input type="hidden" name="paperId" value="${h(id)}">
              ${info(
                '公开影响说明：\n1. 对排名的影响：本版本永久转为公开试卷，不可再用于新建正式场次；已结束场次的历史排名和试卷总榜不受影响。若需继续正式评测，请点击「生成同规格保密卷」（独立排名）。\n2. 对可见范围的影响：勾选下方授权项后，参评配置可通过接口获取对应参考答案、其他配置方案或跨配置回放；若仅需公布排名，无需公开本试卷。',
                'warn',
              )}
              <div class="ag-field-section">场后授权可见范围</div>
              <div class="ag-checklist">${Object.entries(grants)
                .map(([k, v]) => check(k, 'yes', v, p[k]))
                .join('')}</div>`,
              action,
              p.public ? '保存授权范围' : '确认永久公开并保存',
            );
          case 'invite':
            return invitations(data.sessions.find((x) => x.id === id));
          case 'enrollment':
            return save(action, { sessionId: id, enabled: !data.sessions.find((x) => x.id === id).enrollment });
          case 'approve':
          case 'reject': {
            const [sid, cid] = id.split('/');
            return save('review', { sessionId: sid, configId: cid, approve: action === 'approve' });
          }
          case 'reuse': {
            const x = data.sessions.find((item) => item.id === id);
            let pid = x.paperId;
            const original = data.papers.find((item) => item.id === pid);
            if (original.deletedAt) throw Error('原卷已删除，请先在「试卷管理」的回收站恢复。');
            if (original.public) {
              if (!confirm('原卷已公开，生成同规格保密新卷后复用场次规则？新卷将独立排名。')) return;
              pid = (await api('paper', { parentId: pid })).paper.id;
              await refresh();
            }
            return sessionForm(pid, x);
          }
          case 'create':
            return sessionForm(id);
          case 'end':
            if (confirm('结束场次并交卷？将结算已受理的提交，未答题计零。')) return save(action, { sessionId: id });
            return;
          case 'report':
            return show(3, id);
          case 'review':
            configId = id;
            questionId = null;
            return show(5);
          case 'replay':
            return replay([id]);
          case 'best':
            return replay([completed(current())[0].id, current().bestId]);
          case 'dual':
            return replay([$('[name=a]').value, $('[name=b]').value]);
          case 'workbench': {
            const { workbench, attempt, title } = tracks[Number(id)];
            return play({
              ...workbench,
              resume: { sessionId, configId: active().configId, questionId: current().id },
              agentReplay: true,
              displayName: title,
              scenarioName: questionLabel(current()),
              mode: 'practice',
              controlMode: 'pro',
              createdAt: attempt.at,
              passed: attempt.result.passed,
              score: attempt.result.score,
              kernelVersion: attempt.kernelVersion,
              resultSnapshot: { ...attempt.result, ...attempt.result.resources },
            });
          }
        }
      });
    };

    guard(refresh);
  }

  window.PerigeeAgents = { open };
})();
