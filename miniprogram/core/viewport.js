'use strict';

/**
 * Viewport & Foldable Screen Layout Classifier for WeChat Mini Program.
 *
 * Adapts across all foldable form factors and dynamic fold/unfold transitions:
 * - Book-style foldables (Mate X, Galaxy Z Fold, Find N, X Fold, Magic V, MIX Fold):
 *   narrow outer cover screen -> square-ish unfolded dual-pane inner screen (hinge-aligned)
 * - Tri-fold devices (Mate XT):
 *   1-screen narrow -> 2-screen split -> 3-screen wide multi-column workstation
 * - Clamshell & wide foldables (Galaxy Z Flip, MIX Flip, Pocket 2, Pura X):
 *   compact/short outer cover screen -> tall/wide inner screen -> landscape split
 * - Split-screen, parallel view, floating windows, tablets, and desktop Mini Program
 */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getWindowMetrics(overrideSize) {
  let info = null;
  try {
    if (typeof wx !== 'undefined') {
      if (typeof wx.getWindowInfo === 'function') {
        info = wx.getWindowInfo();
      } else if (typeof wx.getSystemInfoSync === 'function') {
        info = wx.getSystemInfoSync();
      }
    }
  } catch (e) {}

  const src = overrideSize && overrideSize.size ? overrideSize.size : overrideSize;
  const width = Math.max(
    1,
    Number(
      (src && (src.windowWidth || src.width)) ||
      (info && info.windowWidth) ||
      375
    )
  );
  const height = Math.max(
    1,
    Number(
      (src && (src.windowHeight || src.height)) ||
      (info && info.windowHeight) ||
      667
    )
  );
  const pixelRatio = Number((info && info.pixelRatio) || 2) || 2;
  const screenWidth = Math.max(width, Math.round(Number((info && info.screenWidth) || width)));
  const screenHeight = Math.max(height, Math.round(Number((info && info.screenHeight) || height)));

  let safeBottom = 0;
  let safeLeft = 0;
  let safeRight = 0;
  if (info && info.safeArea && info.screenHeight && info.screenWidth) {
    // Only trust safeArea insets when screen dimensions align with current orientation
    const sameOrient = (info.screenWidth >= info.screenHeight) === (width >= height);
    if (sameOrient) {
      safeBottom = clamp(Math.round(info.screenHeight - info.safeArea.bottom), 0, 48);
      safeLeft = clamp(Math.round(info.safeArea.left), 0, 64);
      safeRight = clamp(Math.round(info.screenWidth - info.safeArea.right), 0, 64);
    }
  }

  return {
    width: Math.round(width),
    height: Math.round(height),
    screenWidth,
    screenHeight,
    pixelRatio,
    safeBottom,
    safeLeft,
    safeRight,
  };
}

function classifyViewport(metrics) {
  const m = metrics || {};
  const w = Math.max(1, Number(m.width || m.windowWidth) || 375);
  const h = Math.max(1, Number(m.height || m.windowHeight) || 667);
  const screenWidth = Math.max(w, Math.round(Number(m.screenWidth) || w));
  const screenHeight = Math.max(h, Math.round(Number(m.screenHeight) || h));
  const aspect = w / h;
  const pixelRatio = clamp(Number(m.pixelRatio) || 2, 1, 2);
  const safeBottom = clamp(Math.round(Number(m.safeBottom) || 0), 0, 48);
  const safeLeft = clamp(Math.round(Number(m.safeLeft) || 0), 0, 64);
  const safeRight = clamp(Math.round(Number(m.safeRight) || 0), 0, 64);

  // Covers unfolded large foldables (including high-DPI / large display scaling 520-599px square-ish inner screens),
  // tri-folds, landscape wide foldables, landscape phones, and tablets.
  const isSplit = w >= 600 || (w >= 520 && aspect >= 0.72);
  const isWideSplit = isSplit && w >= 880;
  const isShortSplit = isSplit && h <= 500;
  const isSquareFold = isSplit && !isWideSplit && aspect >= 0.72 && aspect <= 1.25;
  const isShort = !isSplit && h <= 500;
  const isCompact = !isSplit && !isShort && w < 360;
  const isNarrow = w < 360;
  const isMedium = !isSplit && !isShort && w >= 460;
  const isLandscape = aspect >= 1.1;
  const isWindowConstrained = screenWidth - w >= 120;

  const layoutMode = isSplit
    ? 'split'
    : isShort
    ? 'short'
    : isCompact
    ? 'compact'
    : 'portrait';

  const classes = [`vp-${layoutMode}`];
  if (isMedium) classes.push('vp-medium');
  if (isWideSplit) classes.push('vp-wide');
  if (isShortSplit) classes.push('vp-short-split');
  if (isSquareFold) classes.push('vp-square-fold');
  if (isNarrow) classes.push('vp-narrow');
  if (isLandscape) classes.push('vp-landscape');

  const homeCols = isWideSplit ? 3 : (isSplit || isMedium) ? 2 : 1;
  const guideCols = isSplit ? 2 : 1;
  const pickerCols = isSplit ? 3 : 2;
  const pageStyle = `--safe-bottom:${safeBottom}px;--safe-left:${safeLeft}px;--safe-right:${safeRight}px;`;

  return {
    width: w,
    height: h,
    screenWidth,
    screenHeight,
    aspect: Number(aspect.toFixed(3)),
    pixelRatio,
    layoutMode,
    layoutClass: classes.join(' '),
    isSplit,
    isWideSplit,
    isShortSplit,
    isSquareFold,
    isShort,
    isCompact,
    isMedium,
    isNarrow,
    isLandscape,
    isWindowConstrained,
    homeCols,
    guideCols,
    pickerCols,
    safeBottom,
    safeLeft,
    safeRight,
    pageStyle,
  };
}

function getCurrentViewport(overrideSize) {
  return classifyViewport(getWindowMetrics(overrideSize));
}

function bindWindowResize(handler) {
  if (typeof wx === 'undefined') {
    return () => {};
  }
  const resizeListener = (res) => {
    handler(getCurrentViewport(res));
  };
  const foldListener = () => {
    handler(getCurrentViewport());
  };
  if (typeof wx.onWindowResize === 'function') {
    wx.onWindowResize(resizeListener);
  }
  if (typeof wx.onFoldStateChange === 'function') {
    wx.onFoldStateChange(foldListener);
  }
  return () => {
    try {
      if (typeof wx.offWindowResize === 'function') {
        wx.offWindowResize(resizeListener);
      }
      if (typeof wx.offFoldStateChange === 'function') {
        wx.offFoldStateChange(foldListener);
      }
    } catch (e) {}
  };
}

module.exports = {
  getWindowMetrics,
  classifyViewport,
  getCurrentViewport,
  bindWindowResize,
};
