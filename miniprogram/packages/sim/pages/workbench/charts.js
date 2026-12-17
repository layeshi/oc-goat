'use strict';

/**
 * 2D Canvas chart renderer for the Mini Program Workbench:
 * - Transfer / Lesson: Orbital Altitude Profile (with target band & time cursor)
 * - Debris: Separation Distance vs Time (with DCA/TCA & safety threshold)
 * - Reentry (Pro): Normalized Heat Flux & G-Load Curves after 120 km entry
 */
const { formatTimeMMSS, buildPrincipleScene } = require('../../../../core/physics.js');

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

function drawPrincipleDiagram(ctx, width, height, diagram) {
  if (!ctx || !diagram) return;
  const scene = buildPrincipleScene(diagram);
  const w = width || scene.width, h = height || scene.height;
  const scale = Math.min(w / scene.width, h / scene.height);
  const X = x => (w - scene.width * scale) / 2 + x * scale;
  const Y = y => (h - scene.height * scale) / 2 + y * scale;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0e0e11';
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.textBaseline = 'middle';
  for (const item of scene.items) {
    if (item.type === 'line') {
      ctx.strokeStyle = item.color;
      ctx.lineWidth = item.width * scale;
      ctx.setLineDash(item.dashed ? [4 * scale, 4 * scale] : []);
      ctx.beginPath();
      item.points.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(X(x), Y(y));
        else ctx.lineTo(X(x), Y(y));
      });
      ctx.stroke();
    } else if (item.type === 'dot') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(X(item.x), Y(item.y), item.r * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = item.color;
      ctx.textAlign = item.align === 'middle' ? 'center' : item.align;
      ctx.font = (item.size * scale) + 'px sans-serif';
      ctx.fillText(item.text, X(item.x), Y(item.y));
    }
  }
  ctx.setLineDash([]);
}

module.exports = {
  drawChart,
  drawPrincipleDiagram,
};
