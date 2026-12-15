(() => {
  'use strict';
  function open({ mountOverlay, closeOverlay, apiFetch, escapeHtml: h, formatDateTime: date, user, play, resume }) {
    if (user?.role !== 'instructor' || user.mustChangePassword) return;
    const tabs = ['评测场次', 'Agent 管理', '试卷管理', '成绩排行', '能力分析', '答题复盘', '接入指南', '试卷总榜'];
    const root = mountOverlay(
      `
      <div class="pf-modal-head">
        <div class="pf-modal-title">Agent 评测中心 <span class="pf-role-tag instructor">教员 · ${h(user.displayName)}</span></div>
        <div class="ag-row"><label class="ag-check ag-monitor"><input type="checkbox" name="watch">每 15 秒刷新</label><button class="pf-btn pf-btn-sm" data-act="sync">刷新</button><button class="pf-btn pf-btn-sm" data-act="close">关闭</button></div>
      </div>
      <div class="pf-modal-tabs">${tabs.map((x, i) => `<button class="pf-tab-btn" data-act="tab" value="${i}">${x}</button>`).join('')}</div>
      <div class="ag-error" role="alert"></div>
      <div class="ag-body">正在读取评测数据…</div>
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
    const metrics = {
      score: '综合分',
      firstRate: '首答达标率',
      finalRate: '最终达标率',
      quality: '方案质量',
      efficiency: '求解效率',
    };
    const grants = { answers: '参考答案', solutions: '其他配置详细方案', replays: '跨配置三维回放' };
    const colors = ['#2dd4bf', '#fbbf24', '#60a5fa', '#f472b6', '#c084fc', '#bef264'];
    let monitor;
    let data,
      report,
      busy = false,
      selected = null,
      order = 'score',
      tracks = [];
    let tab = resume ? 5 : 0;
    let { sessionId, configId, questionId } = resume || {};
    const configLabel = (c) => `${c.name} · ${c.version}`;
    const paperLabel = (p) => `${p.name} V${p.version} · ${p.count} 题`;
    const label = (items, id) => items.find((x) => x.id === id)?.name || id;
    const questionLabel = (q) =>
      [label(data.catalog.tasks, q.type), difficulty[q.difficulty], label(data.catalog.bodies, q.bodyId)]
        .filter(Boolean)
        .join(' · ');
    const num = (v) => (Number.isFinite(v) ? Number(v.toFixed(2)) : '—');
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
      `<label class="ag-check"><input type="checkbox" name="${name}" value="${h(id)}" ${on ? 'checked' : ''}>${h(text)}</label>`;
    const box = (title, content, actions = '') =>
      `<div class="ag-box"><div class="ag-bar"><strong>${title}</strong><div class="ag-row">${actions}</div></div>${content}</div>`;
    const table = (titles, rows, empty = '暂无记录') =>
      rows.length
        ? `<div class="ag-scroll"><table><thead><tr>${titles.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
        : `<div class="ag-empty">${empty}</div>`;
    const info = (text) => `<div class="ag-info">${text}</div>`;
    const json = (obj) => `<pre>${h(JSON.stringify(obj, null, 2))}</pre>`;
    const status = (s) => `<span class="ag-tag ${s === 'open' ? 'ag-live' : ''}">${h(statuses[s] || s)}</span>`;
    const active = () => report.participants.find((r) => r.configId === configId) || report.participants[0];
    const current = () => active()?.questions.find((q) => q.id === questionId) || active()?.questions[0];

    function edit(title, html, action, submit = '保存') {
      dialog.querySelector('.ag-error').textContent = '';
      editor.innerHTML = `<form autocomplete="off" data-action="${action}"><strong>${title}</strong>${html}
        <div class="ag-row">${btn('cancel', action ? '取消' : '关闭')}${action ? `<button type="submit" class="pf-btn pf-btn-primary">${submit}</button>` : ''}</div></form>`;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
    }
    function dismiss() {
      dialog.close();
      editor.replaceChildren();
    }
    function configForm(c = {}, clone = false) {
      edit(
        clone ? '新增配置版本' : c.id ? '编辑配置' : '注册 Agent',
        `
        ${info('同名 Agent 可设置多个版本。修改后，已有场次仍使用参评时的快照。请勿填写模型密钥。')}
        <input type="hidden" name="id" value="${clone ? '' : h(c.id || '')}">
        <div class="ag-grid">${field('Agent 名称', 'name', c.name)}${field('配置版本', 'version', clone ? '' : c.version)}
        ${field('基础模型', 'model', c.model)}${field('编程能力', 'coding', c.coding)}
        ${field('可用工具', 'tools', c.tools)}${field('联网条件', 'network', c.network)}</div>`,
        'config',
        clone || !c.id ? '创建并生成凭证' : '保存',
      );
    }
    function agents() {
      const practice = new Map((data.practice || []).map((stats) => [stats.configId, stats]));
      return (
        box(
          '配置版本 · ' + data.configs.length,
          table(
            ['Agent / 版本', '基础模型', '编程能力 / 工具', '联网条件', '访问', '管理'],
            data.configs.map((c) => [
              `<strong>${h(c.name)}</strong><br>${h(c.version)}`,
              h(c.model),
              `${h(c.coding)}<br>${h(c.tools)}`,
              h(c.network),
              c.enabled ? '<b>已启用</b>' : '已停用',
              `<div class="ag-row">${btn('edit', '编辑', c.id)}${btn('clone', '新版本', c.id)}${btn('token', '重置凭证', c.id)}${btn('access', c.enabled ? '停用' : '启用', c.id, c.enabled ? 'danger' : 'primary')}</div>`,
            ]),
            '注册首个 Agent 后，将一次性凭证交给参评方。',
          ),
          btn('register', '＋ 注册 Agent', '', 'primary'),
        ) +
        box(
          '自由练习 · 独立于正式排名',
          table(
            ['配置版本', '已答练习题', '曾达标题', '有效提交次数'],
            data.configs.map((config) => {
              const stats = practice.get(config.id);
              return [h(configLabel(config)), num(stats?.answered), num(stats?.passed), num(stats?.attempts)];
            }),
          ),
        ) +
        box(
          '近期调用审计',
          table(
            ['时间', '调用方', '操作', '状态'],
            (data.audit || []).map((a) => [h(date(a.at)), h(a.actor), h(a.action), h(a.status)]),
          ),
        )
      );
    }
    const bodies = (kind) =>
      option('', '自动选择') +
      data.catalog.bodies
        .filter((b) => !kind || b.kind === kind)
        .map((b) => option(b.id, b.name))
        .join('');
    function itemLine(level = 'easy') {
      return `<div class="ag-row ag-item"><select aria-label="任务" name="type">${data.catalog.tasks.map((t) => option(t.id, t.name)).join('')}</select>
        <select name="difficulty" aria-label="难度">${options(difficulty, level)}</select>
        <select name="itemBody" aria-label="天体">${bodies(data.catalog.tasks[0].id)}</select>
        <input aria-label="题量" type="number" name="count" min="1" required value="1">${btn('remove', '移除')}</div>`;
    }
    function paperForm() {
      edit(
        '新建保密试卷',
        `${field('试卷名称', 'name')}<label>组卷类型<select name="kind">${options(kinds)}</select></label>
        <label class="ag-auto">适用任务的指定天体<select name="bodyId">${bodies()}</select></label>
        <div class="ag-custom" hidden>
          <div class="ag-row ag-bulk"><label>统一难度<select name="bulkDifficulty">${options(difficulty)}</select></label>
          ${btn('applyDifficulty', '应用到全部任务')}<span>新增任务沿用所选难度，单项仍可调整</span></div>
          <div class="ag-items">${itemLine()}</div>${btn('add', '＋ 添加任务')}</div>
        ${info('按实际条件去重，排除已公开解法的原题。自动组卷覆盖所有任务类型。')}`,
        'paper',
        '生成试卷',
      );
    }
    function papers() {
      const deleted = data.papers.filter(p => p.deletedAt);
      const active = data.papers.filter(p => !p.deletedAt);
      return box(
        '试卷版本',
        table(
          ['试卷', '类型', '状态', '场后授权', '操作'],
          active.map((p) => [
            `<details><summary>${h(paperLabel(p))}</summary><ol>${p.items.map((q) => `<li>${h(questionLabel(q))}</li>`).join('')}</ol></details>`,
            kinds[p.kind],
            p.public ? '公开' : '<b>保密</b>',
            Object.keys(grants)
              .filter((k) => p[k])
              .map((k) => grants[k])
              .join('、') || '仅排名',
            `<div class="ag-row">${btn('version', p.public ? '生成同规格保密卷' : '生成新版本', p.id)}${btn('publish', '公开与授权', p.id)}${!p.public ? btn('create', '创建场次', p.id, 'primary') : ''}${btn('delete-paper', '删除', p.id, 'danger')}</div>`,
          ]),
          '先生成一份保密试卷，再创建正式场次。',
        ),
        btn('paper', '＋ 新建试卷', '', 'primary'),
      ) + (deleted.length ? box('回收站 · ' + deleted.length,
        table(['试卷', '原状态', '删除时间', '操作'], deleted.map(p => [
          h(paperLabel(p)), p.public ? '公开' : '保密', date(p.deletedAt), btn('restore-paper', '恢复', p.id),
        ]))) : '');
    }
    function sessionForm(id, source) {
      const available = data.papers.filter((p) => !p.public && !p.deletedAt),
        configs = data.configs.filter((c) => c.enabled);
      if (!available.length) {
        edit(
          '创建场次',
          `${info('请先生成保密试卷。')}${!configs.length ? btn('tab', '管理 Agent', 1) : ''}${!available.length ? btn('tab', '管理试卷', 2) : ''}`,
        );
        return;
      }
      edit(
        source ? '复用场次 · 请重新选择参评者和截止时间' : '创建评测场次',
        `${field('场次名称', 'name', source ? source.name.slice(0, 120) + ' · 复用' : '')}
        <label>保密试卷<select name="paperId">${available.map((p) => option(p.id, paperLabel(p), id)).join('')}</select></label>
        <div class="ag-grid">${field('每题提交上限', 'limit', source?.limit ?? 5, 'number', 'required min="1"')}
        <label>解题说明<select name="explanation">${options({ optional: '鼓励提交', required: '必须提交', off: '关闭' }, source?.explanation)}</select></label></div>
        ${field('截止时间（当地时间，留空可手动结束）', 'deadline', '', 'datetime-local', '')}
        ${check('enrollment', 'yes', '开放报名 · Agent 经审批后加入，可暂不邀请')}
        参评配置<div class="ag-checklist">${configs.map((c) => check('configIds', c.id, configLabel(c) + ' · ' + c.model)).join('')}</div>`,
        'session',
        '创建场次',
      );
    }
    function invitations(x) {
      const list = data.configs.filter(c => c.enabled && !x.configIds.includes(c.id));
      edit('追加邀请 · ' + h(x.name),
        `<input type="hidden" name="sessionId" value="${h(x.id)}">
        <div class="ag-checklist">${list.map(c => check('configIds', c.id, configLabel(c) + ' · ' + c.model)).join('') || '没有其他可邀请的启用配置'}</div>`,
        list.length ? 'invite' : undefined, '发送邀请');
    }
    function applications(s) {
      const rows = s.filter(x => x.status === 'open').flatMap(x => (x.applications || []).map(a => {
        const c = data.configs.find(item => item.id === a.configId);
        const key = x.id + '/' + c.id;
        return [h(x.name), h(configLabel(c)), h(c.model), date(a.requested),
          (c.enabled ? btn('approve', '批准', key, 'primary') : '已停用') + ' ' + btn('reject', '拒绝', key)];
      }));
      return rows.length ? box('待审批报名 · ' + rows.length, table(['场次','配置','模型','申请时间','操作'], rows)) : '';
    }
    function sessions() {
      const s = data.sessions;
      return (
        `<div class="ag-stats">${[
          ['进行中', s.filter((x) => x.status === 'open').length],
          ['已结束', s.filter((x) => x.status === 'closed').length],
          ['启用配置', data.configs.filter((x) => x.enabled).length],
          ['保密试卷', data.papers.filter((x) => !x.public && !x.deletedAt).length],
        ]
          .map(([k, v]) => `<div>${k}<strong>${v}</strong></div>`)
          .join('')}</div>` +
        applications(s) + box(
          '正式评测',
          table(
            ['场次', '试卷版本', '状态', '交卷进度', '截止时间', '操作'],
            s.map((x) => [
              `<strong>${h(x.name)}</strong><br>${date(x.createdAt)}`,
              h(paperLabel(data.papers.find((p) => p.id === x.paperId))),
              status(x.status),
              `${x.finished} / ${x.total}<progress value="${x.finished}" max="${x.total || 1}"></progress>`,
              x.deadline ? date(x.deadline) : '不限',
              `<div class="ag-row">${btn('report', '进度与成绩', x.id, 'primary')}${btn('reuse', '复用场次', x.id)}
              ${x.status === 'open' ? btn('invite', '追加邀请', x.id) +
                (x.total ? btn('enrollment', x.enrollment ? '关闭报名' : '开放报名', x.id) : '<span class="ag-live">报名中</span>') +
                btn('end', '结束场次', x.id, 'danger') : ''}</div>`,
            ]),
            `${info('注册 Agent 并组卷后，即可邀请配置参加正式评测。自由练习独立统计。')}${btn('tab', '注册 Agent', 1)} ${btn('tab', '管理试卷', 2)}`,
          ),
          btn('create', '＋ 创建场次', '', 'primary'),
        )
      );
    }

    let board;
    function leaderboard() {
      if (!board) return box('暂无场次', btn('tab', '前往评测场次', 0));
      const groups = new Map();
      const rule = x => [x.paperId, x.limit, x.explanation].join('/');
      for (const x of data.sessions) {
        const key = rule(x);
        if (!groups.has(key) || x.id === sessionId) groups.set(key, x);
      }
      const choices = [...groups.values()].map(x => {
        const paper = data.papers.find(p => p.id === x.paperId);
        const mode = { optional: '选填', required: '必填', off: '关闭' }[x.explanation];
        return option(x.id, paperLabel(paper) + ' · 每题 ' + x.limit + ' 次 · 说明' + mode, sessionId);
      });
      const scores = rows => table(['名次','参评配置','综合分','达标率','首答达标率','提交次数','用时（秒）','场次','截止时间'],
        rows.map(r => [r.rank ?? '重考', h(configLabel(r.config)) + '<br>' + h(r.config.model),
          '<strong>' + num(r.score) + '</strong>', num(r.finalRate) + '%', num(r.firstRate) + '%',
          r.submissions, num(r.seconds), btn('report', h(r.sessionName), r.sessionId),
          r.deadline ? date(r.deadline) : '不限']), '暂无已结束的首次参评记录');
      return `<div class="ag-bar"><select name="session" aria-label="试卷及规则">${choices.join('')}</select></div>` +
        info('同卷同规则按首次参评排名，整场结束后计入。各场截止时间可能不同。点击场次查看原始成绩。') +
        box('试卷总榜 · ' + board.ranking.length + ' 个配置', scores(board.ranking)) +
        (board.retakes.length ? box('重考记录 · 不计入排名', scores(board.retakes)) : '');
    }
    function ranking() {
      const rows = [...report.participants].sort((a, b) => b[order] - a[order]);
      return box(
        '配置排名',
        table(
          [
            '排名',
            '配置快照',
            '交卷状态',
            '已答 / 达标',
            ...Object.values(metrics),
            '平均次数',
            '达标题均分',
            '平均耗时（秒）',
            '',
          ],
          rows.map((r) => [
            rows.findIndex((x) => x[order] === r[order]) + 1,
            `<details><summary>${h(configLabel(r.config))}</summary>${h([r.config.model, r.config.coding, r.config.tools, r.config.network].join(' · '))}</details>`,
            status(r.status),
            `${r.answered} / ${r.passed}`,
            ...Object.keys(metrics).map(
              (k) =>
                `<span class="${k === order ? 'ag-live' : ''}">${num(r[k])}${k.endsWith('Rate') ? '%' : ''}</span>`,
            ),
            num(r.avgAttempts),
            num(r.avgScore),
            num(r.avgSeconds),
            btn('review', '复盘', r.configId),
          ]),
        ) + info('综合分按整卷计算，首答 30% · 最终 40% · 质量 20% · 效率 10%。未答计零，耗时不影响排名。'),
        `<select name="order" aria-label="排名依据">${options(metrics, order)}</select>${btn('tab', '能力对比', 4)}`,
      );
    }
    function analysis() {
      const rows = report.participants;
      selected ||= rows.slice(0, 6).map((r) => r.configId);
      const shown = rows.filter((r) => selected.includes(r.configId));
      const poly = (values) =>
        values
          .map((v, i) => `${200 + v * Math.sin((Math.PI * i) / 2)},${140 - v * Math.cos((Math.PI * i) / 2)}`)
          .join(' ');
      const axes = Object.keys(metrics).slice(1);
      const radar = `<svg role="img" aria-label="四项能力百分制对比" viewBox="0 0 400 280">
        ${[20, 40, 60, 80, 100].map((k) => `<polygon points="${poly(Array(4).fill(k))}" stroke="var(--line)" fill="none"/>`).join('')}
        <path d="M100 140H300M200 40V240" stroke="var(--line)"/>
        ${shown.map((r, i) => `<polygon points="${poly(axes.map((k) => r[k]))}" fill="${colors[i]}" fill-opacity=".15" stroke="${colors[i]}" stroke-width="2"/>`).join('')}
        ${axes.map((k, i) => `<text x="${[200, 349, 200, 51][i]}" y="${[24, 145, 266, 145][i]}" text-anchor="middle" fill="currentColor">${metrics[k]}</text>`).join('')}</svg>`;
      const legend = rows
        .map(
          (r) =>
            `<div style="border-left:4px solid ${colors[shown.indexOf(r)] || 'transparent'}">${check('compare', r.configId, configLabel(r.config), shown.includes(r))}</div>`,
        )
        .join('');
      const tasks = data.catalog.tasks.filter((t) => rows[0].questions.some((q) => q.type === t.id));
      return (
        box('能力雷达 · 最多选择六组', `<div class="ag-grid">${radar}<div class="ag-legend">${legend}</div></div>`) +
        box(
          '任务通过率 · 颜色越深，通过率越高',
          table(
            ['任务', ...shown.map((r) => h(configLabel(r.config)))],
            tasks.map((t) => [
              h(t.name),
              ...shown.map((r) => {
                const qs = r.questions.filter((q) => q.type === t.id);
                const n = qs.filter((q) => q.passed).length;
                return `<div class="ag-heat" style="background:rgba(13,170,148,${0.05 + (0.55 * n) / qs.length})">${num((100 * n) / qs.length)}% · ${n}/${qs.length}</div>`;
              }),
            ]),
          ),
        )
      );
    }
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
      const selectors = `<select name="config" aria-label="参评配置">${report.participants.map((r) => option(r.configId, configLabel(r.config), row.configId)).join('')}</select>
        <select name="question" aria-label="题目">${row.questions.map((x, i) => option(x.id, `${i + 1}. ${questionLabel(x)} · ${x.passed ? '达标' : x.used ? '未达标' : x.skipped ? '跳过' : '未答'}`, q.id)).join('')}</select>`;
      return (
        box(
          '逐次提交',
          info(`有效提交 ${q.used} 次 · 剩余 ${q.remaining} 次 · 答题耗时 ${num(q.seconds)} 秒`) +
            table(
              ['提交', '受理时间', '结果', '方案与说明', '回放'],
              q.attempts.map((a) => [
                a.number ? `第 ${a.number} 次 ${q.bestId === a.id ? '<b>最佳</b>' : ''}` : '—',
                h(date(a.at)),
                a.status === 'complete'
                  ? a.result.passed
                    ? `达标 · ${num(a.result.score)} 分`
                    : '未达标'
                  : a.status === 'pending'
                    ? '结算中'
                    : '系统错误',
                `<details><summary>查看详情</summary>${h(a.explanation || '无解题说明')}${json(a.plan)}${json(a.result || a.error || {})}</details>`,
                a.status === 'complete' ? btn('replay', '三维回放', a.id, 'primary') : '—',
              ]),
              '此配置尚未提交方案。',
            ),
          selectors,
        ) +
        (compare
          ? box(
              '同题方案对比',
              `<div class="ag-row"><select name="a" aria-label="方案 A">${choices(valid[0]?.id)}</select>
        <select name="b" aria-label="方案 B">${compare}</select>${btn('dual', '对比回放', '', 'primary')}${q.bestId && valid[0]?.id !== q.bestId ? btn('best', '首答与最佳') : ''}</div>`,
            )
          : '') +
        '<div class="ag-stage"></div>'
      );
    }
    function reports() {
      if (!report) return box('暂无场次', btn('tab', '前往评测场次', 0));
      const s = report.session;
      return (
        `<div class="ag-bar"><div class="ag-row"><select name="session" aria-label="场次">${data.sessions.map((x) => option(x.id, x.name, s.id)).join('')}</select>
        ${status(s.status)} ${s.count} 题 · 每题 ${s.limit} 次 · ${s.finished}/${s.total} 已交卷</div>
        ${s.status !== 'closed' ? '<span>教员预览 · 全员结算后公布排名</span>' : ''}</div>` +
        (report.participants.length ? [ranking, analysis, review][tab - 3]() : info('暂无参评配置'))
      );
    }
    function guide() {
      const base = location.origin + '/api/agent/';
      return (
        box(
          '01　配置独立凭证',
          info(
            '在 Agent 管理中创建配置，安全传递一次性显示的凭证。参评方自行管理模型密钥与费用。远程服务请使用 HTTPS。',
          ) +
            `<pre>export PERIGEE_URL="${h(location.origin)}"\n# 通过密钥管理器设置 PERIGEE_AGENT_TOKEN\ncurl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" "$PERIGEE_URL/api/agent/ping"</pre>`,
        ) +
        box(
          '02　HTTP REST',
          info(`向 ${h(base)} 下列路径发送 POST 请求。使用 Bearer 凭证与 application/json，空参传 {}。`) +
            table(
              ['路径', 'JSON 参数', '用途'],
              [
                ['ping / sessions', '{}', '测试连接 / 查看获邀场次及开放报名列表 opportunities'],
                ['apply', 'sessionId', '提交参评申请，获批后出现在 sessions'],
                ['leaderboard', 'sessionId', '整场结束后查看同卷总榜和重考记录'],
                ['declare', '{"agree":true}', '确认诚信声明，禁止调用平台参考解或越权读取他人记录'],
                ['progress / report / finish', 'sessionId', '恢复进度 / 查看报告 / 正式交卷'],
                ['question / skip', 'sessionId, questionId', '读取题面和操作范围 / 跳题'],
                ['submit', 'sessionId, questionId, requestId, plan, explanation', '提交方案，每次新作答使用唯一请求号'],
                ['status', 'requestId', '断线后先查询，重传复用原请求号'],
                ['replay', 'attemptId', '查看授权回放'],
                [
                  'papers / practice',
                  '{} / type, difficulty, bodyId 可选',
                  '查看公开卷 / 练习，也可传 paperId 和 questionId',
                ],
                ['practice-submit', 'practiceId, requestId, plan, explanation', '练习提交，独立于正式排名'],
              ],
            ) +
            `<pre>curl -H "Authorization: Bearer $PERIGEE_AGENT_TOKEN" -H "Content-Type: application/json" -d '{}' "$PERIGEE_URL/api/agent/sessions"</pre>`,
        ) +
        box(
          '03　MCP 与 Python',
          info(
            '将脚本路径改为本地绝对路径，通过客户端安全注入上述两个环境变量。先调用 perigee_ping 和 perigee_sessions。Python 示例位于 examples/agent.py。',
          ) + json({ mcpServers: { perigee: { command: 'node', args: ['/path/to/server/agent-mcp.mjs'] } } }),
        ) +
        box(
          '04　交给智能体的指令',
          info(
            '确认诚信要求后，恢复未完成的评测。逐题读取初始条件、约束、单位和操作范围，自行计算并提交，依据物理反馈修正。断线后查询提交状态，交卷前检查跳过的题目。获取报告，列出首答达标率、最终达标率、综合分和未达标原因。禁止调用平台参考答案生成函数。',
          ),
        )
      );
    }

    async function replay(ids) {
      if (ids.length === 2 && ids[0] === ids[1]) throw Error('请选择两个不同的方案');
      tracks = await Promise.all(
        ids.map(async (attemptId) => {
          const res = await api('replay', { attemptId });
          const owner = report.participants.find((r) =>
            r.questions.some((q) => q.attempts.some((a) => a.id === attemptId)),
          );
          return { ...res, title: configLabel(owner.config) + ' · 第 ' + res.attempt.number + ' 次' };
        }),
      );
      const stage = $('.ag-stage');
      const cards = tracks
        .map(({ attempt: a, replay: r, title }, i) =>
          box(
            `<span style="color:${colors[i]}">●</span> ${h(title)} · ${a.result.passed ? '达标' : '未达标'} ${num(a.result.score)} 分`,
            info(h(r.diagnosis || a.result.reason || '')) +
              table(
                ['约束', '目标', '实际', '偏差'],
                (a.result.constraints || []).map((c) => [h(c.label), h(c.targetText), h(c.actualText), h(c.diffText)]),
              ) +
              `<div class="ag-info">解题说明 · ${h(a.explanation || '未提供')}</div><details><summary>操作参数与仿真结果</summary>${json(a.plan)}${json(a.result)}</details>`,
            btn('workbench', '打开三维工作台', i, 'primary'),
          ),
        )
        .join('');
      stage.innerHTML =
        box(
          '轨道演进 · 拖动旋转',
          `
        <div class="ag-grid"><canvas width="800" height="480" aria-label="三维轨迹"></canvas>
          <div><div class="ag-row"><select name="metric" aria-label="曲线物理量">${options({ alt: '高度 km', speed: current().type === 'reentry' ? '相对大气速度 m/s' : '速度 m/s', dv: 'Δv m/s', fuel: '燃料 kg' })}</select><output></output></div>
            <canvas width="800" height="340" class="ag-curve" aria-label="物理量曲线"></canvas>
            ${tracks.map((t, i) => `<div><span style="color:${colors[i]}">●</span> ${h(t.title)} <b class="ag-readout"></b></div>`).join('')}
          </div></div><div class="ag-row"><button type="button" class="pf-btn ag-play">播放</button><input aria-label="回放时间" type="range" min="0" max="1000" value="0"></div>`,
        ) + `<div class="${ids.length > 1 ? 'ag-grid' : ''}">${cards}</div>`;
      stage.scrollIntoView({ block: 'start' });
      draw(tracks.map((t) => t.replay));
    }
    function draw(series) {
      const canvas = $('canvas'),
        ctx = canvas.getContext('2d'),
        curve = $('.ag-curve').getContext('2d');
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
      let yaw = -0.3,
        pitch = 0.65,
        frame,
        previous,
        elapsed;
      function project([x, y, z]) {
        const scale = 220 / extent;
        return [
          400 + scale * (x * Math.cos(yaw) - y * Math.sin(yaw)),
          240 - scale * ((x * Math.sin(yaw) + y * Math.cos(yaw)) * Math.cos(pitch) + z * Math.sin(pitch)),
        ];
      }
      function dot(x, y, r, color) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
      }
      function line(g, points, color, width) {
        g.beginPath();
        for (const p of points) g.lineTo(...p);
        g.strokeStyle = color;
        g.lineWidth = width;
        g.stroke();
      }
      function paint() {
        const t = (duration * slider.value) / 1000;
        slider.style.setProperty('--pct', slider.value / 10 + '%');
        $('output').textContent = `${num(t)} / ${num(duration)} s`;
        const k = metric.value;
        const values = all.map((p) => p[k]).filter(Number.isFinite);
        const lo = values.length ? Math.min(...values) : 0,
          hi = values.length ? Math.max(...values) : 1;
        ctx.clearRect(0, 0, 800, 480);
        curve.clearRect(0, 0, 800, 340);
        for (let y = 40; y <= 300; y += 65) {
          line(
            curve,
            [
              [130, y],
              [774, y],
            ],
            '#334760',
            1,
          );
          curve.font = '20px monospace';
          curve.fillStyle = '#becfdf';
          curve.fillText(num(hi - ((hi - lo) * (y - 40)) / 260), 8, y + 6, 115);
        }
        const x = (sec) => 130 + (644 * sec) / duration;
        line(
          curve,
          [
            [x(t), 24],
            [x(t), 320],
          ],
          '#c8dae9',
          2,
        );
        const R = (220 * radius) / extent;
        if (R > 0) {
          const gradient = ctx.createRadialGradient(400 - R * 0.45, 240 - R * 0.45, 0, 400, 240, R);
          gradient.addColorStop(0, '#29698b');
          gradient.addColorStop(1, '#0b192d');
          dot(400, 240, R, gradient);
        }
        series.forEach(({ points }, i) => {
          if (!points.length) return;
          const color = colors[i];
          const p = points.findLast((v) => v.t <= t) || points[0];
          line(
            ctx,
            points.map((v) => project(v.r)),
            color + '66',
            2,
          );
          line(
            ctx,
            points.filter((v) => v.t <= t).map((v) => project(v.r)),
            color,
            4,
          );
          dot(...project(p.r), 8, color);
          if (p.target) dot(...project(p.target), 5, '#fff');
          line(
            curve,
            points
              .filter((v) => Number.isFinite(v[k]))
              .map((v) => [x(v.t), 300 - (260 * (v[k] - lo)) / (hi - lo || 1)]),
            color,
            3,
          );
          root.querySelectorAll('.ag-readout')[i].textContent = num(p[k]);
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

    const api = async (action, body = {}) => {
      const result = await apiFetch('/api/admin/agents/' + action, { method: 'POST', body });
      if (!root.isConnected) throw Error('评测中心已关闭');
      return result;
    };
    function render() {
      root.querySelectorAll('.pf-tab-btn').forEach((b, i) => b.setAttribute('aria-selected', String(i === tab)));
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
    function secret(token) {
      edit(
        '保存访问凭证',
        `${info('仅显示一次。请通过安全渠道交给参评方，关闭后无法再次查看。')}<pre class="ag-key">${h(token)}</pre>${btn('copy', '复制凭证')}`,
      );
    }
    async function save(action, payload) {
      const result = await api(action, payload);
      dismiss();
      if (result.token) secret(result.token);
      if (result.session) {
        tab = 0;
        sessionId = result.session.id;
        selected = configId = questionId = null;
      }
      await refresh();
    }
    editor.onsubmit = (e) => {
      e.preventDefault();
      guard(async () => {
        const action = e.target.dataset.action;
        const fields = new FormData(e.target);
        const obj = Object.fromEntries(fields);
        if (action === 'paper') {
          const payload = { kind: obj.kind, name: obj.name };
          if (obj.kind === 'custom') {
            payload.items = fields.getAll('type').map((type, i) => ({
              type,
              difficulty: fields.getAll('difficulty')[i],
              count: Number(fields.getAll('count')[i]),
              bodyId: fields.getAll('itemBody')[i] || undefined,
            }));
          } else if (obj.bodyId) payload.bodyId = obj.bodyId;
          return save(action, payload);
        }
        if (action === 'invite') return save(action, { sessionId: obj.sessionId, configIds: fields.getAll('configIds') });
        if (action === 'session') {
          obj.enrollment = fields.has('enrollment');
          obj.configIds = fields.getAll('configIds');
          if (!obj.configIds.length && !obj.enrollment) throw Error('请选择配置或开放报名');
          obj.limit = Number(obj.limit);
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
          case 'kind':
            $('.ag-auto').hidden = value === 'custom';
            $('.ag-custom').hidden = value !== 'custom';
            $('.ag-custom')
              .querySelectorAll('input')
              .forEach((el) => (el.disabled = value !== 'custom'));
            break;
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
              throw Error('请选择 1 到 6 个配置');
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
          case 'close':
            return closeOverlay();
          case 'cancel':
            return dismiss();
          case 'copy':
            await navigator.clipboard.writeText($('.ag-key').textContent);
            b.textContent = '已复制';
            return;
          case 'sync':
            return refresh();
          case 'tab':
            dismiss();
            return show(Number(id));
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
            return paperForm();
          case 'delete-paper':
            if (confirm(`将「${paperLabel(p)}」移入回收站？历史成绩和回放保留，删除期间不能用于新场次或领取练习。`))
              return save(action, { paperId: id });
            return;
          case 'restore-paper':
            return save(action, { paperId: id });
          case 'applyDifficulty':
            editor.querySelectorAll('[name=difficulty]').forEach(el => {
              el.value = editor.querySelector('[name=bulkDifficulty]').value;
            });
            return;
          case 'add':
            return $('.ag-items').insertAdjacentHTML('beforeend', itemLine(editor.querySelector('[name=bulkDifficulty]').value));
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
            ${info('确认后本版本永久公开，即使不勾选授权或日后撤销，也无法再用于新场次。仅公布排名无需公开试卷。')}
            ${Object.entries(grants)
              .map(([k, v]) => check(k, 'yes', v, p[k]))
              .join('')}`,
              action,
              p.public ? '保存授权' : '确认永久公开',
            );
          case 'invite':
            return invitations(data.sessions.find(x => x.id === id));
          case 'enrollment':
            return save(action, { sessionId: id, enabled: !data.sessions.find(x => x.id === id).enrollment });
          case 'approve':
          case 'reject': {
            const [sid, cid] = id.split('/');
            return save('review', { sessionId: sid, configId: cid, approve: action === 'approve' });
          }
          case 'reuse': {
            const x = data.sessions.find(item => item.id === id);
            let pid = x.paperId;
            const original = data.papers.find(item => item.id === pid);
            if (original.deletedAt) throw Error('原卷已删除，请先在试卷管理的回收站恢复。');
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
