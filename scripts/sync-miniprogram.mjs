#!/usr/bin/env node
/**
 * Deterministic extractor that syncs the pure physics kernel, Three.js r128,
 * 3D scene engine (Sections 6, 6A, 6B), and optimized offline textures from
 * 3d.html into the WeChat Mini Program workspace (miniprogram/).
 *
 * Keeps 3d.html as the single source of truth so web and Mini Program share
 * bit-for-bit identical orbital mechanics, scenario generation, and evaluation.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HTML_PATH = path.join(ROOT, '3d.html');
const MP_ROOT = path.join(ROOT, 'miniprogram');

const html = fs.readFileSync(HTML_PATH, 'utf8');
const lines = html.split('\n');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// ---------------------------------------------------------------------------
// 1. Extract Pure Physics & Orbital Mechanics Kernel -> miniprogram/core/physics.js
// ---------------------------------------------------------------------------
function extractPhysics() {
  const startMarker = '      const MU =';
  const endMarker = '      const state = {';
  const clockStart = '      function formatTimeMMSS';
  const clockEnd = '      // 6. THREE';

  const i1 = html.indexOf(startMarker);
  const i2 = html.indexOf(endMarker);
  const c1 = html.indexOf(clockStart);
  const c2 = html.indexOf(clockEnd);
  if (i1 < 0 || i2 < 0 || c1 < 0 || c2 < 0) {
    throw new Error('Failed to locate physics kernel markers in 3d.html');
  }

  const physicsSrc = html.slice(i1, i2);
  const clockSrc = html.slice(c1, c2);

  // Collect all top-level function names and const names in physicsSrc for full export
  const exportedNames = new Set([
    'MU', 'RE', 'ATM_ALT_KM', 'TWO_PI', 'DEG2RAD', 'RAD2DEG', 'G0', 'SCENE_SCALE',
    'SCENARIO_META', 'SOLAR_BODY_LIST', 'SOLAR_BODIES', 'DEFAULT_BODY',
    'MOON_MU', 'MOON_R', 'MOON_D', 'MOON_RATE', 'EARTH_RATE', 'standardAir',
    'formatTimeMMSS', 'signedValue',
  ]);
  for (const m of physicsSrc.matchAll(/^      function\s+([A-Za-z0-9_]+)\s*\(/gm)) {
    exportedNames.add(m[1]);
  }
  for (const m of physicsSrc.matchAll(/^      const\s+([A-Za-z0-9_]+)\s*=/gm)) {
    exportedNames.add(m[1]);
  }

  const exportList = [...exportedNames].sort().join(',\n  ');

  const out = `// AUTO-GENERATED from 3d.html by scripts/sync-miniprogram.mjs — DO NOT EDIT MANUALLY.
'use strict';

${physicsSrc}
${clockSrc}

module.exports = {
  ${exportList}
};
`;

  const outPath = path.join(MP_ROOT, 'core', 'physics.js');
  ensureDir(path.dirname(outPath));
  fs.writeFileSync(outPath, out, 'utf8');
  console.log(`[sync] physics.js -> ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB (${exportedNames.size} exports)`);
  return exportedNames;
}

// ---------------------------------------------------------------------------
// 2. Extract Three.js r128 -> miniprogram/packages/sim/lib/three.min.js
//    Wrapped so WeChat Mini Program adapter can inject scoped DOM/WebGL shims.
// ---------------------------------------------------------------------------
function extractThree() {
  const threeLine = lines.find(l => l.length > 500000 && l.includes('.THREE='));
  if (!threeLine) {
    throw new Error('Failed to locate Three.js bundle in 3d.html');
  }

  // Wrap UMD factory in a scoped function receiving WeChat shims
  const wrapped = `// AUTO-GENERATED from 3d.html (Three.js r128) by scripts/sync-miniprogram.mjs
module.exports = function createScopedThree(env) {
  var window = env.window;
  var document = env.document;
  var self = env.window;
  var navigator = env.navigator;
  var HTMLCanvasElement = env.HTMLCanvasElement;
  var HTMLImageElement = env.HTMLImageElement;
  var ImageBitmap = env.ImageBitmap;
  var OffscreenCanvas = env.OffscreenCanvas;
  var Image = env.Image;
  var performance = env.performance;
  var requestAnimationFrame = env.requestAnimationFrame;
  var cancelAnimationFrame = env.cancelAnimationFrame;
  var XMLHttpRequest = env.XMLHttpRequest;
  var fetch = env.fetch;
  var exports = {};
  var module = { exports: exports };
  var define = undefined;
  (function() {
${threeLine}
  }).call(window);
  return module.exports;
};
`;

  const outPath = path.join(MP_ROOT, 'packages', 'sim', 'lib', 'three.min.js');
  ensureDir(path.dirname(outPath));
  fs.writeFileSync(outPath, wrapped, 'utf8');
  console.log(`[sync] three.min.js -> ${(Buffer.byteLength(wrapped) / 1024).toFixed(1)} KB`);
}

// ---------------------------------------------------------------------------
// 3. Extract & Optimize Offline Celestial Textures (Earth + 23 Solar Bodies)
//    Convert to universal JPEG so WeChat iOS/Android canvas.createImage()
//    loads every texture natively and subpackage stays well under 2 MB.
// ---------------------------------------------------------------------------
function extractTextures() {
  const texDir = path.join(MP_ROOT, 'packages', 'sim', 'assets', 'textures');
  ensureDir(texDir);
  const tmpDir = path.join(ROOT, '.sync-tmp-tex');
  ensureDir(tmpDir);

  const earthLine = lines.find(l => l.includes('const EARTH_DAY_TEXTURE_URL ='));
  const planetLine = lines.find(l => l.includes('const PLANET_TEXTURES ='));
  if (!earthLine || !planetLine) throw new Error('Failed to locate texture constants in 3d.html');

  const earthMatch = earthLine.match(/data:image\/(\w+);base64,([^"]+)/);
  if (!earthMatch) throw new Error('Failed to parse EARTH_DAY_TEXTURE_URL');

  const planetJson = planetLine.slice(planetLine.indexOf('{'), planetLine.lastIndexOf('}') + 1);
  const planetMap = JSON.parse(planetJson);

  const items = [['earth', earthMatch[1], earthMatch[2], 1024, 512, 6]];
  for (const [id, dataUrl] of Object.entries(planetMap)) {
    const m = dataUrl.match(/data:image\/(\w+);base64,(.+)/);
    if (!m) throw new Error(`Failed to parse texture for ${id}`);
    // Use exact power-of-two dimensions for WebGL1 hardware mipmaps & RepeatWrapping
    const isPlanet = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(id);
    items.push([id, m[1], m[2], 512, 256, isPlanet ? 5 : 7]);
  }

  let totalBytes = 0;
  for (const [id, ext, b64, w, h, qv] of items) {
    const rawPath = path.join(tmpDir, `${id}.${ext}`);
    const outPath = path.join(texDir, `${id}.jpg`);
    fs.writeFileSync(rawPath, Buffer.from(b64, 'base64'));
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-i', rawPath,
      '-vf', `scale=${w}:${h}:flags=lanczos`,
      '-q:v', String(qv),
      '-pix_fmt', 'yuvj420p',
      outPath,
    ]);
    totalBytes += fs.statSync(outPath).size;
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(`[sync] textures (${items.length} JPEG files) -> ${(totalBytes / 1024).toFixed(1)} KB total`);
}

// ---------------------------------------------------------------------------
// 4. Extract & Adapt Section 6 + 6A + 6B Three.js 3D Engine -> scene3d-core.js
// ---------------------------------------------------------------------------
function extractScene3D(extractedPhysicsNames) {
  // Section 6 starts right after EARTH_DAY_TEXTURE_URL & PLANET_TEXTURES (line 5478, 0-based 5477)
  // and ends right before "// 7. WORKBENCH STATE ACTIONS" (line 11915)
  const sec6Start = html.indexOf('      const SUN_DIR =');
  const sec6End = html.indexOf('      // =========================================================================\n      // 7. WORKBENCH STATE ACTIONS');
  if (sec6Start < 0 || sec6End < 0) {
    throw new Error('Failed to locate Section 6 boundaries in 3d.html');
  }

  let body = html.slice(sec6Start, sec6End);

  // Strip browser-only 2D fallback renderer (WeChat Mini Program uses native WebGL canvas)
  // Keep initThreeScene using the provided WebGL canvas directly!
  const initOld = `        let renderer;
        const canvas=document.createElement('canvas');
        try{
          const context=canvas.getContext('webgl2',{antialias:true})||canvas.getContext('webgl',{antialias:true});
          if(context)renderer=new THREE.WebGLRenderer({canvas,context,antialias:true});
        }catch(e){console.warn('3D context unavailable',e)}
        if(!renderer)renderer=createCanvasRenderer();
        else{
          renderer.shadowMap.enabled=true;
          renderer.shadowMap.type=THREE.PCFSoftShadowMap;
        }
        renderer.domElement.setAttribute('aria-label','轨道与卫星视图，拖动旋转，滚轮或双指缩放');
        canvas.addEventListener('webglcontextrestored',()=>threeCtx.dirty=true);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.setClearColor(0x02040a, 1);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        container.insertBefore(renderer.domElement, dom.labelsOverlay);`;

  const initNew = `        const canvas = glCanvas;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        renderer.setClearColor(0x02040a, 1);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;`;

  if (!body.includes(initOld)) {
    throw new Error('Failed to patch initThreeScene renderer initialization');
  }
  body = body.replace(initOld, initNew);

  // Also ensure resize3D passes updateStyle=false (WeChat canvas has no DOM style resize)
  body = body.replace(
    'threeCtx.renderer.setSize(w,h);',
    'threeCtx.renderer.setSize(w, h, false);'
  );

  // Optimize heavy procedural textures & star count for fast mobile startup (< 200ms)
  body = body
    .replace('const W = 1536, H = 768;', 'const W = 512, H = 256;')
    .replace('const c=document.createElement(\'canvas\'),w=c.width=1536,h=c.height=768;',
      'const c=document.createElement(\'canvas\'),w=c.width=512,h=c.height=256;')
    .replace('c.width = 1536; c.height = 768;', 'c.width = 512; c.height = 256;')
    .replace('g.scale(3,3);', 'g.scale(1,1);')
    .replace('const starCount = 19500;', 'const starCount = 6000;')
    .replace('const size=512, data=new Uint8Array(size*size*4),noise=makeNoise2D(361);',
      'const size=256, data=new Uint8Array(size*size*4),noise=makeNoise2D(361);')
    .replace('for(let i=0;i<5500;i++){', 'for(let i=0;i<1800;i++){')
    .replace('const W = 2048, H = 8;', 'const W = 1024, H = 4;')
    .replace('c.width=1024;c.height=320;', 'c.width=512;c.height=256;')
    .replace('for(let i=0;i<2600;i++){', 'for(let i=0;i<900;i++){');

  // Replace updateProjectedLabels HTML emission with structured label array emission for WXML overlay
  const oldLabelsEnd = `        let html = '';const used=[];
        for (const item of all) {
          if(item.marker&&!item.marker.visible)continue;
          const p = item.pos.clone().project(threeCtx.camera);
          if (p.z > 1) continue;
          let sx = (p.x * 0.5 + 0.5) * w, sy = (-p.y * 0.5 + 0.5) * h;
          if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;
          const burn=item.text.startsWith('B');
          const extent=item.dy?52:burn?18:item.minimal?9:Math.min(110,item.text.length*4+16);
          if(sx<0||sx>w||sy<0||sy>h||p.z< -1)continue;
          sx=Math.min(w-extent-4,Math.max(extent+4,sx));
          if(item.dy)sy+=item.dy;
          else if(burn)sy-=32;
          else if(item.text.includes('交点'))sy+=32;
          if(used.some(([x,y,r])=>Math.abs(x-sx)<r+extent&&Math.abs(y-sy)<26))sy+=58;
          if(sy<50||sy>h-50)continue;
          used.push([sx,sy,extent]);
          if (item.minimal) {
            html += \`<div class="label-3d font-mono-num font-bold text-xs" style="left:\${sx.toFixed(1)}px;top:\${sy.toFixed(1)}px;color:\${item.color};text-shadow:0 1px 4px #000">\${item.text}</div>\`;
          } else {
            html += \`<div class="label-3d \${burn?'fireLabel':''} font-mono-num font-semibold text-xs px-2 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-sm" style="left:\${sx.toFixed(1)}px;top:\${sy.toFixed(1)}px;color:\${item.color};border:1px solid \${item.border}">\${item.text}</div>\`;
          }
        }
        if(threeCtx.labelHTML!==html){dom.labelsOverlay.innerHTML=html;threeCtx.labelHTML=html}`;

  const newLabelsEnd = `        const outLabels = [];
        const used = [];
        for (const item of all) {
          if(item.marker&&!item.marker.visible)continue;
          const p = item.pos.clone().project(threeCtx.camera);
          if (p.z > 1) continue;
          let sx = (p.x * 0.5 + 0.5) * w, sy = (-p.y * 0.5 + 0.5) * h;
          if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) continue;
          const burn=item.text.startsWith('B');
          const extent=item.dy?52:burn?18:item.minimal?9:Math.min(110,item.text.length*4+16);
          if(sx<0||sx>w||sy<0||sy>h||p.z< -1)continue;
          sx=Math.min(w-extent-4,Math.max(extent+4,sx));
          if(item.dy)sy+=item.dy;
          else if(burn)sy-=28;
          else if(item.text.includes('交点'))sy+=28;
          if(used.some(([x,y,r])=>Math.abs(x-sx)<r+extent&&Math.abs(y-sy)<24))sy+=46;
          if(sy<36||sy>h-36)continue;
          used.push([sx,sy,extent]);
          outLabels.push({
            text: item.text,
            x: Math.round(sx),
            y: Math.round(sy),
            color: item.color || '#e2e8f0',
            border: item.border || 'rgba(148,163,184,0.4)',
            minimal: !!item.minimal,
            fire: !!burn
          });
        }
        const sig = outLabels.map(l => l.text + ':' + (l.x >> 1) + ',' + (l.y >> 1)).join('|');
        if (threeCtx.labelHTML !== sig) {
          threeCtx.labelHTML = sig;
          dom.labelsOverlay.childElementCount = outLabels.length;
          if (callbacks.onLabels) callbacks.onLabels(outLabels);
        }`;

  if (!body.includes(oldLabelsEnd)) {
    throw new Error('Failed to patch updateProjectedLabels');
  }
  body = body.replace(oldLabelsEnd, newLabelsEnd);

  // Also clear labels cleanly when labelsOverlay.innerHTML = '' is called
  body = body.replaceAll(
    "dom.labelsOverlay.innerHTML='';threeCtx.labelHTML=''",
    "dom.labelsOverlay.childElementCount=0;threeCtx.labelHTML='';if(callbacks.onLabels)callbacks.onLabels([])"
  );
  body = body.replaceAll(
    "dom.labelsOverlay.innerHTML = ''; threeCtx.labelHTML = '';",
    "dom.labelsOverlay.childElementCount=0;threeCtx.labelHTML='';if(callbacks.onLabels)callbacks.onLabels([]);"
  );

  // Replace getPlanetTextureUrl to resolve local Mini Program JPEG textures
  const oldTexUrl = `      function getPlanetTextureUrl(id) {
        return id === 'earth' ? EARTH_DAY_TEXTURE_URL : (PLANET_TEXTURES[id] || EARTH_DAY_TEXTURE_URL);
      }`;
  const newTexUrl = `      function getPlanetTextureUrl(id) {
        const key = id && PLANET_TEXTURES[id] ? id : 'earth';
        return PLANET_TEXTURES[key] || EARTH_DAY_TEXTURE_URL;
      }`;
  if (!body.includes(oldTexUrl)) {
    throw new Error('Failed to patch getPlanetTextureUrl');
  }
  body = body.replace(oldTexUrl, newTexUrl);

  // Auto-destructure all physics exports not locally declared inside Section 6
  const localDecls = new Set();
  for (const m of body.matchAll(/^      (?:const|let|var|function)\s+([A-Za-z0-9_]+)/gm)) {
    localDecls.add(m[1]);
  }
  const physicsExports = [...extractedPhysicsNames].filter(n => !localDecls.has(n)).sort();

  // Add a dispose() helper so leaving the Mini Program workbench page cleanly stops RAF and releases GPU memory
  const out = `// AUTO-GENERATED from 3d.html (Sections 6, 6A, 6B) by scripts/sync-miniprogram.mjs
'use strict';

module.exports = function createScene3D(deps) {
  const {
    THREE,
    glCanvas,
    window,
    document,
    Image,
    requestAnimationFrame,
    cancelAnimationFrame,
    physics,
    state,
    dom,
    $,
    callbacks,
    EARTH_DAY_TEXTURE_URL,
    PLANET_TEXTURES,
  } = deps;

  const {
    ${physicsExports.join(',\n    ')}
  } = physics;

  const {
    firstStep, stepReady,
    playbackAdvance, playbackEnd, pauseSimulation, finishSimulation,
    updateHUD, showToast,
  } = callbacks;

  const matchMedia = (window && window.matchMedia) || (() => ({ matches: false }));

${body}

  function zoomBy(factor) {
    takeControl();
    const minD = settlement.active ? 0.06 : zoomMin();
    const maxD = settlement.active ? Math.max(120, zoomLimit()) : zoomLimit();
    threeCtx.targetDist = Math.max(minD, Math.min(maxD, threeCtx.targetDist * factor));
    threeCtx.dirty = true;
  }

  function toggleAltitudeScale() {
    if (isPlanetary()) {
      state.planetCloseView = !state.planetCloseView;
      if (state.planetCloseView) state.cameraMode = '3d';
      rebuild3DOrbits();
      setCameraMode(state.cameraMode, true);
      threeCtx.dirty = true;
      return;
    }
    if (isLunar()) {
      state.moonView = !state.moonView;
      if (state.moonView) state.cameraMode = '3d';
      rebuild3DOrbits();
      setCameraMode(state.cameraMode, true);
      threeCtx.dirty = true;
      return;
    }
    threeCtx.altitudeScale = threeCtx.altitudeScale === 1 ? 3 : 1;
    rebuild3DOrbits();
    updateSatellite3D();
    setCameraMode(state.cameraMode, true);
    threeCtx.dirty = true;
  }

  function toggleSettleMute() {
    settlement.muted = !settlement.muted;
    return settlement.muted;
  }

  function dispose() {
    if (state.rafId !== null) {
      try { cancelAnimationFrame(state.rafId); } catch (e) {}
      state.rafId = null;
    }
    try { stopSettlement(false); } catch (e) {}
    if (threeCtx.renderer) {
      try { threeCtx.renderer.dispose(); } catch (e) {}
      threeCtx.renderer = null;
    }
  }

  return {
    threeCtx,
    settlement,
    initThreeScene,
    startMainRenderLoop,
    rebuild3DOrbits,
    updateSatellite3D,
    setCameraMode,
    resetScenarioCamera,
    takeControl,
    resize3D,
    startSettlement,
    stopSettlement,
    releaseSettlementCamera,
    toggleSettleMute,
    zoomBy,
    toggleAltitudeScale,
    autoCamera,
    currentShot,
    makeShotList,
    dispose,
  };
};
`;

  const outPath = path.join(MP_ROOT, 'packages', 'sim', 'engine', 'scene3d-core.js');
  ensureDir(path.dirname(outPath));
  fs.writeFileSync(outPath, out, 'utf8');
  console.log(`[sync] scene3d-core.js -> ${(Buffer.byteLength(out) / 1024).toFixed(1)} KB`);
}

// ---------------------------------------------------------------------------
// 5. Extract Brand Logo & App Icon SVG from 3d.html -> crisp PNG assets
// ---------------------------------------------------------------------------
function extractLogo() {
  const assetDir = path.join(MP_ROOT, 'assets');
  ensureDir(assetDir);
  const tmpDir = path.join(ROOT, '.sync-tmp-logo');
  ensureDir(tmpDir);

  const iconMatch = html.match(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,([^"]+)"/);
  const brandMatch = html.match(/<div class="brand">(<svg[\s\S]*?<\/svg>)/);
  if (!iconMatch || !brandMatch) {
    throw new Error('Failed to locate brand/favicon SVG in 3d.html');
  }

  const iconSvg = decodeURIComponent(iconMatch[1]);
  let brandSvg = brandMatch[1];
  if (!brandSvg.includes('xmlns=')) {
    brandSvg = brandSvg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  }

  const iconSvgPath = path.join(tmpDir, 'logo.svg');
  const brandSvgPath = path.join(tmpDir, 'brand-mark.svg');
  fs.writeFileSync(iconSvgPath, iconSvg, 'utf8');
  fs.writeFileSync(brandSvgPath, brandSvg, 'utf8');

  const logoPng = path.join(assetDir, 'logo.png');
  const brandPng = path.join(assetDir, 'brand-mark.png');
  execFileSync('rsvg-convert', ['-w', '256', '-h', '256', iconSvgPath, '-o', logoPng]);
  execFileSync('rsvg-convert', ['-w', '192', '-h', '192', brandSvgPath, '-o', brandPng]);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log(
    `[sync] logo.png (${(fs.statSync(logoPng).size / 1024).toFixed(1)} KB), ` +
    `brand-mark.png (${(fs.statSync(brandPng).size / 1024).toFixed(1)} KB)`
  );
}

const extractedPhysicsNames = extractPhysics();
// Guide and physics edits need no WebGL adaptation or asset regeneration.
if (!process.argv.includes('--physics-only')) {
  extractThree();
  extractTextures();
  extractScene3D(extractedPhysicsNames);
  extractLogo();
}
console.log('[sync] Done!');
