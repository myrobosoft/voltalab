/* ===================== CLI ===================== */
const fs = require('fs');
function usage() {
  console.log(`VoltaLab CLI — headless circuit simulator (Arduino / ESP32 / analog / digital)

Usage:
  node voltalab-cli.js <project.json> [--run <s>] [--test] [--route] [--ac f1,f2,ppd,out[,in]] [--dc ref,prop,from,to,points,out] [--spice]
  node voltalab-cli.js --example <id> [...same options] [--export]
  node voltalab-cli.js --list-examples | --catalog | --format | --ai-guide   (add --compat to print the code-vs-real-board compatibility report)

  --run <s>     transient simulation, JSON report (nodes, pins, probes, leds, serial, lcds, servos, motors, warnings)
  --test        run the project's "tests"; exit code 1 if any fails
  --route       auto place/route links & nets into wires; prints project JSON
  --ac          small-signal AC sweep (Bode): e.g. --ac 10,1e6,20,P2
  --dc          DC sweep: e.g. --dc V1,value,0,5,51,P1
  --spice       print an ngspice/LTspice netlist
  --mc          Monte Carlo on component tolerances: --mc metric,out,runs[,tol%[,f]]  (metric: dc|gain|f3db|peak|tran)
  --noise       thermal/shot noise analysis: --noise out,fstart,fstop[,in]  (density, input-referred, total rms, top contributors)
  --fft         FFT/THD of a probe from a transient run: --fft out,time,fund[,settle]   (add --fft-full for the full spectrum arrays)
  --ps          parametric / temperature sweep: --ps param,from,to,steps,analysis,out[,lin|log]   (param: temp | REF.prop ; analysis: ac|tran|dc)
  --psv         same with explicit values: --psv R1.value,470|1k|2.2k,ac,P2
  --dt <s> --trap   fixed step / trapezoidal integration     --out file.json   write output to file
`);
  const ex = Object.values(CLI_FLAGS).filter(f => f.help); if (ex.length) console.log('Plugin options:\n' + ex.map(f => '  ' + f.help).join('\n'));
}
function main(argv) {
  const opt = { run: null, test: false, route: false, dt: undefined, trap: false, file: null, example: null, exp: false, ac: null, dc: null, spice: false, mc: null, ps: null, psv: null, fft: null, fftFull: false, noise: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--run') opt.run = parseFloat(argv[++i]); else if (a === '--test') opt.test = true; else if (a === '--route') opt.route = true;
    else if (a === '--dt') opt.dt = parseFloat(argv[++i]); else if (a === '--trap') opt.trap = true; else if (a === '--example') opt.example = argv[++i];
    else if (a === '--export') opt.exp = true; else if (a === '--out') opt.out = argv[++i]; else if (a === '--ac') opt.ac = argv[++i]; else if (a === '--dc') opt.dc = argv[++i]; else if (a === '--spice') opt.spice = true; else if (a === '--compat') opt.compat = true; else if (a === '--mc') opt.mc = argv[++i]; else if (a === '--noise') opt.noise = argv[++i]; else if (a === '--fft') opt.fft = argv[++i]; else if (a === '--fft-full') opt.fftFull = true; else if (a === '--ps') opt.ps = argv[++i]; else if (a === '--psv') opt.psv = argv[++i];
    else if (a === '--ai-guide') { console.log(aiGuide(null)); return 0; } else if (CLI_FLAGS[a]) { const f = CLI_FLAGS[a], v = f.arg ? argv[++i] : undefined, rc = f.run(opt, v); if (rc !== undefined) return rc; }
    else if (a === '--list-examples') { console.log(JSON.stringify(EXAMPLES.map(e => { const m = exampleProject(e).meta; return { id: e.id, name: e.name, speed: m.sim.speed, scope: m.scope, tab: m.ui.tab }; }), null, 1)); return 0; }
    else if (a === '--catalog') { console.log(JSON.stringify(catalog(), null, 1)); return 0; }
    else if (a === '--format') { console.log(FORMAT_DOC); return 0; }
    else if (a === '-h' || a === '--help') { usage(); return 0; } else if (a.startsWith('--')) { console.error('unknown option: ' + a + (PLUGINS.length ? '' : ' (no plugins loaded)')); usage(); return 2; } else opt.file = a;
  }
  for (const f of HOOKS['cli.after'] || []) { const rc = f(opt); if (rc !== undefined) return rc; }
  let S;
  try {
    if (opt.example) { const ex = EXAMPLES.find(e => e.id === opt.example); if (!ex) { console.error('unknown example: ' + opt.example); return 2; } const b = exampleProject(ex); S = normalizeProject(exportProject(b)); S.meta = b.meta; }
    else if (opt.file) S = normalizeProject(fs.readFileSync(opt.file, 'utf8'));
    else { usage(); return 2; }
  } catch (e) { console.error('load error: ' + e.message); return 2; }
  let outObj = null, code = 0;
  try {
    if (opt.route || S.links.length) { const r = autoRoute(S); if (opt.route) outObj = Object.assign(exportProject(S), { _route: r }); }
    if (opt.exp) outObj = exportProject(S);
    const extra = {}; if (opt.dt) extra.dt = opt.dt; if (opt.trap) extra.integrator = 'trap';
    if (opt.run !== null) outObj = runProject(S, Object.assign({ time: opt.run }, extra));
    if (opt.ac) { const p = opt.ac.split(','); outObj = acSweep(S, { fstart: parseVal(p[0]), fstop: parseVal(p[1]), ppd: parseVal(p[2], 20), out: p[3] || null, inp: p[4] || null }); }
    if (opt.dc) { const p = opt.dc.split(','); outObj = dcSweep(S, { ref: p[0], prop: p[1] || undefined, from: parseVal(p[2]), to: parseVal(p[3]), points: parseInt(p[4] || '51'), out: p[5] || null }); }
    if (opt.mc) { const p = opt.mc.split(','); const r = monteCarlo(S, { metric: p[0], out: p[1], runs: parseInt(p[2] || '200'), tol: parseFloat(p[3] || '5'), f: p[4] ? parseVal(p[4]) : undefined, fstart: 10, fstop: 1e6, ppd: 40 }); delete r.values; outObj = r; }
    if (opt.ps) { const p = opt.ps.split(','); outObj = paramSweep(S, { param: p[0], from: parseVal(p[1]), to: parseVal(p[2]), steps: parseInt(p[3] || '5'), analysis: p[4] || 'ac', out: p[5] || null, scale: p[6] || 'lin', fstart: 10, fstop: 1e6, ppd: 20 }); }
    if (opt.psv) { const p = opt.psv.split(','); outObj = paramSweep(S, { param: p[0], values: p[1].split('|'), analysis: p[2] || 'ac', out: p[3] || null, fstart: 10, fstop: 1e6, ppd: 20 }); }
    if (opt.fft) { const p = opt.fft.split(','); const r = spectrumRun(S, { out: p[0] || null, time: p[1] ? parseVal(p[1]) : .04, fund: p[2] ? parseVal(p[2]) : undefined, settle: p[3] ? parseFloat(p[3]) : .5 }); if (!opt.fftFull) { delete r.freq; delete r.mag; } outObj = r; }
    if (opt.noise) { const p = opt.noise.split(','); const r = noiseSweep(S, { out: p[0] || null, fstart: p[1] ? parseVal(p[1]) : 10, fstop: p[2] ? parseVal(p[2]) : 1e6, ppd: 20, inp: p[3] || null }); outObj = r; }
    if (opt.test) { const r = runTests(S, extra); outObj = { tests: r, passed: r.filter(t => t.pass).length, total: r.length }; if (r.some(t => !t.pass)) code = 1; }
  } catch (e) { console.error('error: ' + e.message); return 2; }
  if (opt.compat) { console.log(JSON.stringify(compatReport(S), null, 1)); return 0; }
  if (opt.spice) { const t = exportSpice(S); if (opt.out) fs.writeFileSync(opt.out, t); else console.log(t); return code; }
  if (outObj) { const txt = JSON.stringify(outObj, (k, v) => typeof v === 'number' ? +v.toPrecision(7) : v, 1); if (opt.out) fs.writeFileSync(opt.out, txt); else console.log(txt); }
  return code;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { analyzeCompat, compatReport, aiGuide, parseVal, fmtEng, buildModel, Sim, normalizeProject, exportProject, autoRoute, autoPlace, runProject, runTests, acSweep, dcSweep, noiseSweep, spectrum, spectrumRun, paramSweep, monteCarlo, exportSpice, catalog, EXAMPLES, DEFS, FORMAT_DOC, SK, makeBuilder, PLUGIN_API, listPlugins, HOOKS, ELEMENTS };
