// Runs the core regression + every plugin's tests that belong to plugins present in the build.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const V = require('./lib.js'), have = new Set(V.listPlugins().map(p => p.id)); let fail = 0;
const run = f => { const r = spawnSync('node', [f], { stdio: 'inherit', env: process.env }); if (r.status) fail++; };
console.log('plugins in build:', [...have].join(', ') || 'none'); for (const f of fs.readdirSync(__dirname).filter(x => x.endsWith('.test.js')).sort()) run(path.join(__dirname, f));
const pdir = path.join(__dirname, '..', 'src', 'plugins');
for (const id of fs.existsSync(pdir) ? fs.readdirSync(pdir) : []) { const td = path.join(pdir, id, 'tests'); if (!have.has(id) || !fs.existsSync(td)) continue; for (const f of fs.readdirSync(td).filter(x => x.endsWith('.test.js')).sort()) run(path.join(td, f)); }
console.log(fail ? '\n✖ ' + fail + ' test file(s) failed' : '\n✔ all test files passed'); process.exitCode = fail ? 1 : 0;

// ---- تست مرورگر (اختیاری: نیاز به playwright در پایتون) ----
try {
  const cp = require('child_process'), ok = cp.spawnSync('python3', ['-c', 'import playwright'], { encoding: 'utf8' }).status === 0;
  if (ok && process.env.VOLTALAB_BROWSER !== '0') { const dist = process.env.VOLTALAB_DIST ? path.join(process.env.VOLTALAB_DIST, 'voltalab.html') : path.join(__dirname, '..', 'dist', 'voltalab.html'); if (fs.existsSync(dist)) { const b = cp.spawnSync('python3', [path.join(__dirname, 'browser', 'run.py'), dist], { encoding: 'utf8' }); const last = (b.stdout || '').trim().split('\n').pop(); console.log((b.status === 0 ? '✔ browser: ' : '✖ browser: ') + last); if (b.status !== 0) { console.log(b.stdout); process.exitCode = 1; } } }
  else console.log('ℹ browser tests skipped (pip install playwright && playwright install chromium; VOLTALAB_BROWSER=0 disables)');
} catch (e) { console.log('ℹ browser tests skipped:', e.message); }

