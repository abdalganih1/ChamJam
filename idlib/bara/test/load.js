const fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = function () {
  const src = ['core.js', 'levels.js', 'car.js', 'arm.js', 'labs.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
  const ctx = { console, Math, JSON, performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem() {} }, navigator: { userAgent: '' }, document: { createElement: () => ({ getContext: () => ({}) }), querySelector: () => null, querySelectorAll: () => [] }, window: {} };
  vm.createContext(ctx);
  vm.runInContext(src.replace(/^const /gm, 'var ').replace(/^class (\w+)/gm, 'var $1 = class $1') + '\nSound.ctx=null;', ctx);
  return ctx;
};
