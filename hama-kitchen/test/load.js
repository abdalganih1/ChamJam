// loads the browser sources into one scope for node tests
const fs = require('fs'), path = require('path');
const src = ['data.js', 'engine.js', 'levels.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8').replace(/^if \(typeof module !== 'undefined'\).*$/mg, '')).join('\n');
module.exports = new Function(src + '\nreturn { FOOD, KE, CHAPTERS, LEVELS, LV, prepLevel };')();
