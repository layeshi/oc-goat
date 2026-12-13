'use strict';

/**
 * WeChat Mini Program WebGL / Three.js r128 runtime adapter.
 *
 * Bridges a WeChat <canvas type="webgl"> node to Three.js r128:
 * - Scoped window / document / navigator / performance / RAF shims
 * - Offscreen 2D canvas -> THREE.DataTexture bridge (100% iOS/Android safe)
 * - Local Mini Program texture loading via canvas.createImage()
 * - WebAudio shim via wx.createWebAudioContext()
 * - Touch event dispatcher translating WeChat touch coords to DOM TouchEvent shape
 */
const createScopedThree = require('./three.min.js');

function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    dispatchEvent(evt) {
      const set = listeners.get(evt.type);
      if (!set) return;
      for (const fn of set) {
        try { fn(evt); } catch (e) { console.warn('[three-adapter] listener error:', e); }
      }
    },
  };
}

function createOffscreen2DCanvas(width, height) {
  if (typeof wx !== 'undefined' && typeof wx.createOffscreenCanvas === 'function') {
    const c = wx.createOffscreenCanvas({ type: '2d', width: width || 256, height: height || 256 });
    c._isOffscreen2D = true;
    return c;
  }
  // Fallback stub for headless Node.js unit tests
  const data = new Uint8ClampedArray((width || 64) * (height || 64) * 4);
  const c = {
    width: width || 64,
    height: height || 64,
    _isOffscreen2D: true,
    getContext() {
      return {
        canvas: c,
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        font: '12px sans-serif',
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect() {},
        strokeRect() {},
        fillText() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        fill() {},
        stroke() {},
        scale() {},
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        setLineDash() {},
      };
    },
  };
  return c;
}

function getSystemPixelRatio() {
  try {
    if (typeof wx !== 'undefined') {
      if (typeof wx.getWindowInfo === 'function') {
        return wx.getWindowInfo().pixelRatio || 2;
      }
      if (typeof wx.getSystemInfoSync === 'function') {
        return wx.getSystemInfoSync().pixelRatio || 2;
      }
    }
  } catch (e) {}
  return 2;
}

function createWeChatAudioContextClass() {
  if (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function') {
    return function WeChatAudioContext() {
      return wx.createWebAudioContext();
    };
  }
  return null;
}

function createThreeAdapter(glCanvas, viewportWidth, viewportHeight) {
  const pixelRatio = Math.min(getSystemPixelRatio(), 2);
  const canvasTarget = createEventTarget();
  const windowTarget = createEventTarget();

  // Ensure WebGL canvas has DOM-like properties expected by Three.js r128
  if (!glCanvas.style) glCanvas.style = {};
  glCanvas.clientWidth = viewportWidth;
  glCanvas.clientHeight = viewportHeight;
  glCanvas.addEventListener = canvasTarget.addEventListener;
  glCanvas.removeEventListener = canvasTarget.removeEventListener;
  glCanvas.setAttribute = function () {};
  glCanvas.getBoundingClientRect = function () {
    return { left: 0, top: 0, width: glCanvas.clientWidth, height: glCanvas.clientHeight };
  };

  // WeChat <canvas type="webgl"> only supports 'webgl' context; Three.js r128
  // probes 'webgl2' first, which logs an unnecessary error on WeChat unless intercepted.
  if (typeof glCanvas.getContext === 'function' && !glCanvas._patchedGetContext) {
    const origGetContext = glCanvas.getContext.bind(glCanvas);
    glCanvas.getContext = function patchedGetContext(type, attrs) {
      if (type === 'webgl2') return null;
      return origGetContext(type, attrs);
    };
    glCanvas._patchedGetContext = true;
  }

  const raf = (cb) => {
    if (typeof glCanvas.requestAnimationFrame === 'function') {
      return glCanvas.requestAnimationFrame((ts) => {
        cb(typeof ts === 'number' && ts > 0 ? ts : Date.now());
      });
    }
    return setTimeout(() => cb(Date.now()), 16);
  };

  const caf = (id) => {
    if (typeof glCanvas.cancelAnimationFrame === 'function') {
      return glCanvas.cancelAnimationFrame(id);
    }
    return clearTimeout(id);
  };

  const createImage = () => {
    if (typeof glCanvas.createImage === 'function') {
      return glCanvas.createImage();
    }
    const img = { width: 0, height: 0, naturalWidth: 0, naturalHeight: 0, onload: null, onerror: null };
    Object.defineProperty(img, 'src', {
      set(v) {
        img._src = v;
      },
      get() {
        return img._src || '';
      },
    });
    return img;
  };

  const DummyHTMLCanvasElement = function HTMLCanvasElement() {};
  const DummyHTMLImageElement = function HTMLImageElement() {};
  const DummyImageBitmap = function ImageBitmap() {};
  const DummyOffscreenCanvas = function OffscreenCanvas() {};

  const AudioCtxCtor = createWeChatAudioContextClass();

  const win = {
    innerWidth: viewportWidth,
    innerHeight: viewportHeight,
    devicePixelRatio: pixelRatio,
    performance: { now: () => Date.now() },
    requestAnimationFrame: raf,
    cancelAnimationFrame: caf,
    addEventListener: windowTarget.addEventListener,
    removeEventListener: windowTarget.removeEventListener,
    AudioContext: AudioCtxCtor,
    webkitAudioContext: AudioCtxCtor,
    matchMedia: () => ({ matches: false }),
    HTMLCanvasElement: DummyHTMLCanvasElement,
    HTMLImageElement: DummyHTMLImageElement,
    Image: createImage,
    navigator: { userAgent: 'WeChatMiniProgram' },
    document: null,
  };

  const doc = {
    createElement(tag) {
      const t = String(tag || '').toLowerCase();
      if (t === 'canvas') return createOffscreen2DCanvas(256, 256);
      if (t === 'img' || t === 'image') return createImage();
      return { style: {}, setAttribute() {}, addEventListener() {}, removeEventListener() {} };
    },
    createElementNS(ns, tag) {
      const t = String(tag || '').toLowerCase();
      if (t === 'canvas') return glCanvas;
      if (t === 'img') return createImage();
      return doc.createElement(t);
    },
    addEventListener: windowTarget.addEventListener,
    removeEventListener: windowTarget.removeEventListener,
  };
  win.document = doc;

  const THREE = createScopedThree({
    window: win,
    document: doc,
    navigator: win.navigator,
    HTMLCanvasElement: DummyHTMLCanvasElement,
    HTMLImageElement: DummyHTMLImageElement,
    ImageBitmap: DummyImageBitmap,
    OffscreenCanvas: DummyOffscreenCanvas,
    Image: createImage,
    performance: win.performance,
    requestAnimationFrame: raf,
    cancelAnimationFrame: caf,
    XMLHttpRequest: undefined,
    fetch: undefined,
  });

  // Patch CanvasTexture to convert Offscreen 2D Canvas pixels into a universal
  // THREE.DataTexture so texImage2D succeeds on 100% of WeChat iOS/Android GPUs.
  const OrigCanvasTexture = THREE.CanvasTexture;
  THREE.CanvasTexture = function WeChatCanvasTexture(canvas, mapping, wrapS, wrapT, magFilter, minFilter, format, type, anisotropy) {
    if (canvas && canvas._isOffscreen2D && typeof canvas.getContext === 'function') {
      try {
        const w = Math.max(1, canvas.width | 0);
        const h = Math.max(1, canvas.height | 0);
        const ctx = canvas.getContext('2d');
        const imgData = ctx.getImageData(0, 0, w, h);
        const pixels = new Uint8Array(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);
        const isPow2 = (v) => (v & (v - 1)) === 0;
        const pot = isPow2(w) && isPow2(h);
        const dt = new THREE.DataTexture(
          pixels, w, h,
          format || THREE.RGBAFormat,
          type || THREE.UnsignedByteType,
          mapping,
          pot ? (wrapS || THREE.ClampToEdgeWrapping) : THREE.ClampToEdgeWrapping,
          pot ? (wrapT || THREE.ClampToEdgeWrapping) : THREE.ClampToEdgeWrapping,
          magFilter || THREE.LinearFilter,
          pot ? (minFilter || THREE.LinearMipmapLinearFilter) : THREE.LinearFilter,
          anisotropy || 1
        );
        dt.flipY = true;
        dt.generateMipmaps = pot;
        dt.needsUpdate = true;
        return dt;
      } catch (e) {
        console.warn('[three-adapter] CanvasTexture->DataTexture fallback failed:', e);
      }
    }
    return new OrigCanvasTexture(canvas, mapping, wrapS, wrapT, magFilter, minFilter, format, type, anisotropy);
  };
  THREE.CanvasTexture.prototype = OrigCanvasTexture.prototype;

  // Patch TextureLoader to use glCanvas.createImage() directly for Mini Program local assets
  THREE.TextureLoader.prototype.load = function loadMiniProgramTexture(url, onLoad, onProgress, onError) {
    const texture = new THREE.Texture();
    const img = createImage();
    img.onload = () => {
      texture.image = img;
      texture.format = THREE.RGBFormat;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      if (typeof onLoad === 'function') onLoad(texture);
    };
    img.onerror = (err) => {
      console.warn('[three-adapter] Texture load error:', url, err);
      if (typeof onError === 'function') onError(err);
    };
    img.src = url;
    return texture;
  };

  function dispatchTouch(type, wxEvent) {
    const rawTouches = (wxEvent && (wxEvent.touches || wxEvent.changedTouches)) || [];
    const touches = [];
    for (let i = 0; i < rawTouches.length; i++) {
      const t = rawTouches[i];
      touches.push({
        identifier: t.identifier != null ? t.identifier : i,
        clientX: t.x != null ? t.x : (t.pageX || 0),
        clientY: t.y != null ? t.y : (t.pageY || 0),
      });
    }
    canvasTarget.dispatchEvent({
      type,
      touches,
      changedTouches: touches,
      preventDefault() {},
    });
  }

  function setSize(w, h, nextDpr) {
    const cw = Math.max(1, Math.round(w));
    const ch = Math.max(1, Math.round(h));
    const dpr = Math.min(Math.max(1, Number(nextDpr) || getSystemPixelRatio()), 2);
    glCanvas.clientWidth = cw;
    glCanvas.clientHeight = ch;
    win.innerWidth = cw;
    win.innerHeight = ch;
    win.devicePixelRatio = dpr;
    return { width: cw, height: ch, pixelRatio: dpr };
  }

  return {
    THREE,
    window: win,
    document: doc,
    Image: createImage,
    requestAnimationFrame: raf,
    cancelAnimationFrame: caf,
    dispatchTouch,
    setSize,
  };
}

module.exports = {
  createThreeAdapter,
  createOffscreen2DCanvas,
};
