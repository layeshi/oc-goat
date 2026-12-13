'use strict';

const store = require('./core/store.js');

App({
  globalData: {
    store,
  },
  onLaunch() {
    store.hydrate();
  },
});
