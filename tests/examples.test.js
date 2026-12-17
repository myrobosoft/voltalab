// Regression: builds every example, round-trips it through JSON, runs it and executes its embedded tests.
const V = require('./lib.js'); let fails = 0, pass = 0, bad = 0;
for (const ex of V.EXAMPLES) {
  let S, S2, rep;
  try { S = ex.build(); S2 = V.normalizeProject(JSON.stringify(V.exportProject(S))); rep = V.runProject(S2, { time: 1 }); } catch (e) { console.log('ERR ', ex.id, e.message); bad++; continue; }
  if (!rep.ok) { console.log('FAIL', ex.id, 'run errors', JSON.stringify(rep.errors)); bad++; continue; }
  for (const t of (S.meta.tests && S.meta.tests.length ? V.runTests(S2) : [])) { if (t.pass) pass++; else { fails++; console.log('FAIL', ex.id, t.name, JSON.stringify(t.checks.filter(c => !c.pass)).slice(0, 200)); } }
}
console.log('examples:', V.EXAMPLES.length, ' tests passed:', pass, ' failed:', fails, ' broken examples:', bad);
process.exitCode = fails || bad ? 1 : 0;
