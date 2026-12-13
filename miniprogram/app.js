'use strict';

const store = require('./core/store.js');
const viewport = require('./core/viewport.js');

App({
  globalData: {
    store,
    viewport: viewport.getCurrentViewport(),
  },
  onLaunch() {
    store.hydrate();
    this.globalData.viewport = viewport.getCurrentViewport();
    if (typeof wx !== 'undefined' && typeof wx.onWindowResize === 'function') {
      wx.onWindowResize((res) => {
        this.globalData.viewport = viewport.getCurrentViewport(res);
      });
    }
  },
});
