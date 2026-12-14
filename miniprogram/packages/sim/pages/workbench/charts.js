'use strict';

/**
 * 2D Canvas chart renderer for the Mini Program Workbench:
 * - Transfer / Lesson: Orbital Altitude Profile (with target band & time cursor)
 * - Debris: Separation Distance vs Time (with DCA/TCA & safety threshold)
 * - Reentry (Pro): Normalized Heat Flux & G-Load Curves after 120 km entry
 */
const { formatTimeMMSS } = require('../../../../core/physics.js');

function drawChart(ctx, width, height, chartType, state) {
  if (!ctx || !state || !state.scenario || !state.simResult) return;
  const sc = state.scenario;
  const res = state.simResult;
  const W = width;
  const H = height;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#070f1d';
  ctx.fillRect(0, 0, W, H);

  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const cw = Math.max(10, W - padL - padR);
  const ch = Math.max(10, H - padT - padB);

  // Subtle horizontal grid
  ctx.strokeStyle = 'rgba(72, 102, 138, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const gy = padT + (ch * i) / 3;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(W - padR, gy);
    ctx.stroke();
  }

  if (chartType === 'altitude') {
    const end = Math.max(1, sc.deadlineSec);
    const maxAlt = Math.max(650, Math.ceil((res.finalElements ? res.finalElements.ha : 650) / 50) * 50 + 60);
    const minAlt = Math.min(350, sc.initHp - 50, (res.finalElements ? res.finalElements.hp : 350) - 40);
    const span = Math.max(100, maxAlt - minAlt);
    const xOf = (t) => padL + (t / end) * cw;
    const yOf = (alt) => padT + ((maxAlt - alt) / span) * ch;

    // Target altitude tolerance band
    const bandTop = yOf(sc.targetAltKm + sc.tolKm);
    const bandBot = yOf(sc.targetAltKm - sc.tolKm);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fillRect(padL, Math.min(bandTop, bandBot), cw, Math.max(2, Math.abs(bandBot - bandTop)));
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, yOf(sc.targetAltKm));
    ctx.lineTo(W - padR, yOf(sc.targetAltKm));
    ctx.stroke();
    ctx.setLineDash([]);

    // Sample altitude curve
    const N = 110;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = (end * i) / N;
      const alt = res.stateAt(t).elements.alt;
      const x = xOf(t);
      const y = yOf(alt);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#61bcff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Area fill under curve
    ctx.lineTo(padL + cw, padT + ch);
    ctx.lineTo(padL, padT + ch);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, padT, 0, padT + ch);
    grad.addColorStop(0, 'rgba(97, 188, 255, 0.24)');
    grad.addColorStop(1, 'rgba(97, 188, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Current time cursor
    const curX = xOf(Math.min(end, state.simTime));
    const curAlt = res.stateAt(state.simTime).elements.alt;
    const curY = yOf(curAlt);
    ctx.strokeStyle = 'rgba(227, 246, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + ch);
    ctx.stroke();
    ctx.fillStyle = '#89d3ff';
    ctx.beginPath();
    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Axis labels
    ctx.fillStyle = '#8ba3be';
    ctx.font = '10px monospace';
    ctx.fillText(Math.round(maxAlt) + 'km', 2, padT + 8);
    ctx.fillText(Math.round(sc.targetAltKm) + 'km', 2, Math.max(padT + 18, Math.min(padT + ch - 4, yOf(sc.targetAltKm) + 3)));
    ctx.fillText(Math.round(minAlt) + 'km', 2, padT + ch);
    ctx.fillText('00:00', padL, H - 5);
    ctx.fillText(formatTimeMMSS(end), Math.max(padL + 44, W - padR - 36), H - 5);
  } else if (chartType === 'debris' && res.debrisProfile) {
    const prof = res.debrisProfile;
    const end = Math.max(1, sc.deadlineSec);
    const pts = prof.samples || [];
    const maxD = Math.max(sc.safeDistKm * 2.5, ...pts.map((p) => p.distKm), 25);
    const xOf = (t) => padL + (t / end) * cw;
    const yOf = (d) => padT + ((maxD - Math.min(maxD, d)) / maxD) * ch;

    // Safe threshold line
    const safeY = yOf(sc.safeDistKm);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, safeY);
    ctx.lineTo(W - padR, safeY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Distance curve
    if (pts.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = xOf(pts[i].t);
        const y = yOf(pts[i].distKm);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#56e5d2';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // DCA marker
    const dcaX = xOf(prof.tcaSec);
    const dcaY = yOf(prof.dcaKm);
    ctx.fillStyle = prof.dcaKm >= sc.safeDistKm ? '#34d399' : '#fb7185';
    ctx.beginPath();
    ctx.arc(dcaX, dcaY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Current time cursor
    const curX = xOf(Math.min(end, state.simTime));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + ch);
    ctx.stroke();

    ctx.fillStyle = '#8ba3be';
    ctx.font = '10px monospace';
    ctx.fillText(Math.round(maxD) + 'km', 2, padT + 8);
    ctx.fillText(sc.safeDistKm + 'km', 2, Math.min(padT + ch - 2, safeY + 3));
    ctx.fillText(`DCA ${prof.dcaKm.toFixed(1)} km @ ${formatTimeMMSS(prof.tcaSec)}`, padL, H - 5);
  } else if (chartType === 'return' && res.entryEvent) {
    const start = res.entryEvent.time;
    const end = Math.max(start + 1, res.endTime);
    const N = 120;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      pts.push(res.stateAt(start + ((end - start) * i) / N));
    }
    const xOf = (t) => padL + ((t - start) / (end - start)) * cw;

    // Heat curve (orange)
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = xOf(pts[i].t);
      const y = padT + ch - (pts[i].heat / Math.max(1e-8, res.peakHeat)) * ch;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#ff9c64';
    ctx.lineWidth = 2;
    ctx.stroke();

    // G-load curve (cyan)
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = xOf(pts[i].t);
      const y = padT + ch - (pts[i].loadG / Math.max(1e-8, res.peakG)) * ch;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#56e5d2';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cursor if inside entry window
    if (state.simTime >= start) {
      const curX = xOf(Math.min(end, state.simTime));
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(curX, padT);
      ctx.lineTo(curX, padT + ch);
      ctx.stroke();
    }

    ctx.fillStyle = '#56e5d2';
    ctx.font = '10px monospace';
    ctx.fillText(`过载 ${res.peakG.toFixed(2)}g`, padL, H - 5);
    ctx.fillStyle = '#ff9c64';
    ctx.fillText(`热峰 ${res.peakHeat.toFixed(3)}`, padL + 95, H - 5);
  }
}

function strokeEllipse(ctx, cx, cy, rx, ry, dashed = false) {
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = cx + rx * Math.cos(a);
    const y = cy + ry * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  if (dashed) ctx.setLineDash([]);
}

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawPrincipleDiagram(ctx, width, height, diagram) {
  if (!ctx || !diagram) return;
  const W = width || 300;
  const H = height || 108;
  const sx = W / 300;
  const sy = H / 108;
  const X = (v) => v * sx;
  const Y = (v) => v * sy;
  const k = diagram.kind;
  const v = diagram.variant;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#050d18';
  ctx.fillRect(0, 0, W, H);
  ctx.font = '10px monospace';

  if (k === 'hohmann') {
    const isDown = v === 'down';
    const isS1 = v === 'stage1';
    dot(ctx, X(100), Y(54), X(13), '#2563eb');
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    strokeEllipse(ctx, X(100), Y(54), X(isDown ? 40 : 22), Y(isDown ? 40 : 22), true);
    ctx.strokeStyle = '#34d399';
    strokeEllipse(ctx, X(100), Y(54), X(isDown ? 22 : 40), Y(isDown ? 22 : 40), true);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    strokeEllipse(ctx, X(isDown ? 91 : 109), Y(54), X(31), Y(27), false);
    dot(ctx, X(isDown ? 140 : 78), Y(54), 3.5, '#fbbf24');
    if (!isS1) dot(ctx, X(isDown ? 60 : 140), Y(54), 3.5, '#fbbf24');
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(isDown ? '初始高轨' : '初始低轨', X(172), Y(34));
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('转移椭圆', X(172), Y(54));
    ctx.fillStyle = '#34d399';
    ctx.fillText(isS1 ? '需二次圆化' : '目标圆轨', X(172), Y(74));
  } else if (k === 'plane') {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(X(34), Y(68));
    ctx.lineTo(X(156), Y(68));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(34), Y(68));
    ctx.lineTo(X(146), Y(30));
    ctx.stroke();
    dot(ctx, X(34), Y(68), 4, '#fbbf24');
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(180), Y(78));
    ctx.lineTo(X(250), Y(78));
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(180), Y(78));
    ctx.lineTo(X(236), Y(32));
    ctx.stroke();
    ctx.strokeStyle = '#a78bfa';
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(X(250), Y(78));
    ctx.lineTo(X(236), Y(32));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('交点 AN/DN', X(40), Y(84));
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('Δi', X(98), Y(44));
    ctx.fillStyle = '#a78bfa';
    ctx.fillText('ΔvN+ΔvT', X(242), Y(56));
  } else if (k === 'deorbit') {
    dot(ctx, X(110), Y(54), X(18), '#2563eb');
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.4;
    strokeEllipse(ctx, X(110), Y(54), X(24), Y(24), true);
    ctx.strokeStyle = '#64748b';
    strokeEllipse(ctx, X(110), Y(54), X(38), Y(38), true);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.7;
    strokeEllipse(ctx, X(101), Y(54), X(47), Y(27), false);
    dot(ctx, X(148), Y(54), 3.6, '#fbbf24');
    dot(ctx, X(56), Y(54), 3.4, '#fb7185');
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('初始高轨', X(172), Y(36));
    ctx.fillStyle = '#fb923c';
    ctx.fillText('120km 大气界', X(172), Y(56));
    ctx.fillStyle = '#fb7185';
    ctx.fillText('hp < 120km', X(172), Y(76));
  } else if (k === 'debris') {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(X(24), Y(68));
    ctx.lineTo(X(265), Y(44));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#56e5d2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(24), Y(68));
    ctx.lineTo(X(265), Y(24));
    ctx.stroke();
    ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(X(150), Y(18));
    ctx.lineTo(X(215), Y(90));
    ctx.stroke();
    strokeEllipse(ctx, X(182), Y(54), X(14), Y(14), true);
    dot(ctx, X(182), Y(54), 3.5, '#fb7185');
    dot(ctx, X(152), Y(34), 3.5, '#56e5d2');
    dot(ctx, X(32), Y(67), 3.5, '#fbbf24');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('提前 ±T', X(18), Y(88));
    ctx.fillStyle = '#56e5d2';
    ctx.fillText('错峰通过', X(122), Y(20));
    ctx.fillStyle = '#fb7185';
    ctx.fillText('DCA 净空', X(200), Y(74));
  } else if (k === 'docking') {
    ctx.strokeStyle = '#56e5d2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(22), Y(76));
    ctx.lineTo(X(110), Y(76));
    ctx.lineTo(X(166), Y(54));
    ctx.lineTo(X(254), Y(54));
    ctx.stroke();
    dot(ctx, X(166), Y(54), 3.5, '#fbbf24');
    dot(ctx, X(212), Y(54), 3.5, '#38bdf8');
    dot(ctx, X(238), Y(54), 3.5, '#34d399');
    ctx.fillStyle = 'rgba(56,189,248,0.28)';
    ctx.fillRect(X(256), Y(45), X(18), Y(18));
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('低轨快追', X(20), Y(94));
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('400m', X(150), Y(40));
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('30m', X(198), Y(40));
    ctx.fillStyle = '#34d399';
    ctx.fillText('5m', X(230), Y(40));
  } else if (k === 'reentry') {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(X(18), Y(84));
    ctx.lineTo(X(282), Y(84));
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(X(18), Y(48));
    ctx.lineTo(X(282), Y(48));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#56e5d2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(28), Y(24));
    ctx.lineTo(X(140), Y(54));
    ctx.lineTo(X(230), Y(84));
    ctx.stroke();
    dot(ctx, X(195), Y(76), 4, '#34d399');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('过浅弹跳', X(198), Y(22));
    ctx.fillStyle = '#fb7185';
    ctx.fillText('过陡过载', X(86), Y(94));
    ctx.fillStyle = '#34d399';
    ctx.fillText('开伞着陆', X(204), Y(70));
  } else if (k === 'lunar' || k === 'freeReturn') {
    const isFR = k === 'freeReturn';
    dot(ctx, X(52), Y(54), X(14), '#2563eb');
    dot(ctx, X(222), Y(54), X(8), '#94a3b8');
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(X(52), Y(36));
    ctx.lineTo(X(244), Y(42));
    ctx.lineTo(X(244), Y(66));
    ctx.lineTo(X(146), Y(66));
    ctx.stroke();
    if (isFR) {
      ctx.strokeStyle = '#34d399';
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.moveTo(X(146), Y(66));
      ctx.lineTo(X(52), Y(38));
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#34d399';
      strokeEllipse(ctx, X(222), Y(54), X(16), Y(16), false);
    }
    dot(ctx, X(52), Y(36), 3.4, '#fbbf24');
    dot(ctx, X(242), Y(54), 3.4, isFR ? '#fb923c' : '#56e5d2');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(isFR ? '单次注入' : 'B1 注入', X(24), Y(88));
    ctx.fillStyle = '#34d399';
    ctx.fillText(isFR ? '绕月自返 120km' : 'B2 近月捕获', X(172), Y(92));
  } else if (k === 'landing') {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(16), Y(88));
    ctx.lineTo(X(284), Y(88));
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(X(40), Y(16));
    ctx.lineTo(X(134), Y(56));
    ctx.lineTo(X(178), Y(88));
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(X(126), Y(56));
    ctx.lineTo(X(220), Y(56));
    ctx.stroke();
    ctx.setLineDash([]);
    dot(ctx, X(134), Y(56), 3.8, '#fbbf24');
    dot(ctx, X(178), Y(88), 3.8, '#34d399');
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('自由下落', X(24), Y(26));
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('点火高度', X(148), Y(52));
    ctx.fillStyle = '#34d399';
    ctx.fillText('目标落点', X(190), Y(82));
  } else if (k === 'capture') {
    const isRing = v === 'ring';
    const isAtm = v === 'atm';
    dot(ctx, X(116), Y(54), X(14), '#d97706');
    if (isRing) {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.8;
      strokeEllipse(ctx, X(116), Y(54), X(30), Y(9), true);
    }
    if (isAtm) {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      strokeEllipse(ctx, X(116), Y(54), X(21), Y(21), true);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(X(18), Y(22));
    ctx.lineTo(X(150), Y(54));
    ctx.lineTo(X(148), Y(78));
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    strokeEllipse(ctx, X(96), Y(54), X(54), Y(28), true);
    dot(ctx, X(48), Y(30), 3.5, '#fbbf24');
    dot(ctx, X(150), Y(54), 3.8, '#56e5d2');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('B1 调近心避险', X(166), Y(34));
    ctx.fillStyle = '#56e5d2';
    ctx.fillText('B2 近心捕获', X(166), Y(54));
    ctx.fillStyle = isRing || isAtm ? '#fb7185' : '#34d399';
    ctx.fillText(isRing ? '避开主环带' : isAtm ? '避开大气界' : '闭合捕获轨', X(166), Y(74));
  } else if (k === 'phasing') {
    const isEast = v === 'east';
    dot(ctx, X(104), Y(54), X(13), '#2563eb');
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    strokeEllipse(ctx, X(104), Y(54), X(28), Y(28), false);
    ctx.strokeStyle = '#fbbf24';
    strokeEllipse(ctx, X(isEast ? 94 : 114), Y(54), X(isEast ? 22 : 38), Y(isEast ? 23 : 33), true);
    dot(ctx, X(132), Y(54), 3.8, '#56e5d2');
    ctx.fillStyle = '#34d399';
    ctx.fillText('基准圆轨 (T0)', X(162), Y(36));
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(isEast ? '低轨快→东漂' : '高轨慢→西漂', X(162), Y(56));
    ctx.fillStyle = '#56e5d2';
    ctx.fillText('回切点圆化', X(162), Y(76));
  } else if (k === 'l1') {
    dot(ctx, X(38), Y(54), X(12), '#f59e0b');
    dot(ctx, X(242), Y(54), X(9), '#38bdf8');
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(X(56), Y(54));
    ctx.lineTo(X(226), Y(54));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    strokeEllipse(ctx, X(142), Y(54), X(22), Y(30), false);
    ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(X(142), Y(24));
    ctx.lineTo(X(224), Y(10));
    ctx.stroke();
    dot(ctx, X(142), Y(54), 3.5, '#fbbf24');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('Sun', X(26), Y(84));
    ctx.fillStyle = '#34d399';
    ctx.fillText('L1 周期轨', X(124), Y(96));
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Earth', X(228), Y(84));
  } else {
    dot(ctx, X(170), Y(70), X(12), '#64748b');
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.2;
    strokeEllipse(ctx, X(170), Y(70), X(24), Y(24), true);
    ctx.strokeStyle = '#56e5d2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X(26), Y(38));
    ctx.lineTo(X(78), Y(38));
    ctx.lineTo(X(266), Y(18));
    ctx.stroke();
    dot(ctx, X(78), Y(38), 3.5, '#fbbf24');
    dot(ctx, X(162), Y(29), 3.5, '#34d399');
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('+Y 横推', X(64), Y(56));
    ctx.fillStyle = '#34d399';
    ctx.fillText('新 TCA 拍摄', X(174), Y(26));
    ctx.fillStyle = '#fb7185';
    ctx.fillText('≥20km 净空', X(198), Y(88));
  }
}

module.exports = {
  drawChart,
  drawPrincipleDiagram,
};
