// loads the built CLI as a library. Build first: python3 build.py   (or VOLTALAB_DIST=/path/to/dist for another build)
const path = require('path');
module.exports = require(path.join(process.env.VOLTALAB_DIST || path.join(__dirname, '..', 'dist'), 'voltalab-cli.js'));
// tiny assertion helper shared by all test files
let n = 0, bad = 0;
module.exports.check = (name, cond, extra) => { n++; if (!cond) { bad++; console.log('  ✖', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
module.exports.summary = title => { console.log((bad ? '✖ ' : '✔ ') + title + ': ' + (n - bad) + '/' + n); process.exitCode = bad ? 1 : 0; };
