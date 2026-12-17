/* ---------------- اسکوپ ---------------- */
const scopeCv = $('#scopeCv'), sg = scopeCv.getContext('2d');
const TDIVS = [[1e-6, '1 µs'], [2e-6, '2 µs'], [5e-6, '5 µs'], [10e-6, '10 µs'], [20e-6, '20 µs'], [50e-6, '50 µs'], [100e-6, '100 µs'], [200e-6, '200 µs'], [500e-6, '500 µs'], [1e-3, '1 ms'], [2e-3, '2 ms'], [5e-3, '5 ms'], [10e-3, '10 ms'], [20e-3, '20 ms'], [50e-3, '50 ms'], [.1, '100 ms'], [.2, '200 ms'], [.5, '500 ms'], [1, '1 s'], [2, '2 s']];
const VDIVS = [[1e-3, '1 mV'], [5e-3, '5 mV'], [20e-3, '20 mV'], [.1, '100 mV'], [.2, '200 mV'], [.5, '500 mV'], [1, '1 V'], [2, '2 V'], [5, '5 V'], [10, '10 V'], [20, '20 V'], [50, '50 V']];
$('#scT').append(...TDIVS.map(([v, l]) => h('option', { value: v, selected: v === 1e-3 }, l)));
$('#scV').append(h('option', { value: 'auto' }, 'خودکار'), ...VDIVS.map(([v, l]) => h('option', { value: v, selected: v === 2 }, l)));
$('#scV').value = '2';
$('#scHold').addEventListener('click', () => { ST.hold = !ST.hold; ST.holdT = ST.sim ? ST.sim.t : 0; $('#scHold').classList.toggle('on', ST.hold); });
$('#scClr').addEventListener('click', () => { if (ST.sim) ST.sim.clearScope(); });
$('#scT').addEventListener('change', () => { if (ST.sim) ST.sim.clearScope(); });
$('#scFft').addEventListener('click', e => { ST.scopeFft = !ST.scopeFft; e.currentTarget.classList.toggle('on', ST.scopeFft); e.currentTarget.setAttribute('aria-pressed', ST.scopeFft); });
$('#scCur').addEventListener('click', () => { ST.cur = []; });
$('#scCsv').addEventListener('click', () => {
  const sim = ST.sim; if (!sim || !ST.scopeMap) { toast('ابتدا شبیه‌سازی را اجرا کنید'); return; }
  const mp = ST.scopeMap, tot = Math.min(sim.count, CAP), rows = []; const names = sim.probes.map(p => p.c.name);
  for (let j = tot - 1; j >= 0; j--) { const i = (sim.head - 1 - j + CAP * 2) % CAP, t = sim.ts[i]; if (t >= mp.tStart && t <= mp.tStart + mp.win) rows.push([t].concat(sim.probes.map((_, k) => sim.vs[k][i])).join(',')); }
  navigator.clipboard.writeText('t_s,' + names.join(',') + '\n' + rows.join('\n')).then(() => toast(rows.length + ' نمونه (پنجره‌ی فعلی) کپی شد'), () => toast('کپی ممکن نشد'));
});
$('#scRef').addEventListener('click', e => {
  const sim = ST.sim; if (ST.ref) { ST.ref = null; e.currentTarget.classList.remove('on'); return; } if (!sim || !ST.scopeMap || !sim.probes.length) { toast('ابتدا شبیه‌سازی را اجرا کنید'); return; }
  const mp = ST.scopeMap, d = scopeData(sim, mp.tStart, mp.tStart + mp.win)[0] || []; const pts = []; for (let i = d.length - 2; i >= 0; i -= 2) pts.push([d[i] - mp.tStart, d[i + 1]]); ST.ref = pts; e.currentTarget.classList.add('on'); toast('منحنی مرجع ثبت شد (خاکستری)');
});
scopeCv.addEventListener('click', e => { if (!ST.sim || !ST.scopeMap || ST.scopeFft) return; const r = scopeCv.getBoundingClientRect(), t = ST.scopeMap.tStart + (e.clientX - r.left) / r.width * ST.scopeMap.win; if (!ST.hold) { ST.hold = true; ST.holdT = ST.scopeMap.tStart + ST.scopeMap.win; $('#scHold').classList.add('on'); } if (!ST.cur || ST.cur.length >= 2) ST.cur = [t]; else ST.cur.push(t); });
function scopeData(sim, tStart, tEnd) {
  const out = []; for (let k = 0; k < sim.probes.length; k++) { const pts = []; let n = Math.min(sim.count, CAP); for (let j = 0; j < n; j++) { const i = (sim.head - 1 - j + CAP * 2) % CAP, t = sim.ts[i]; if (t > tEnd) continue; if (t < tStart) break; pts.push(t, sim.vs[k][i]); } out.push(pts); }
  return out;
}
function drawScope() {
  const g = sg, r = scopeCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; const W = Math.max(10, r.width), H = Math.max(10, r.height);
  if (scopeCv.width !== Math.round(W * dpr) || scopeCv.height !== Math.round(H * dpr)) { scopeCv.width = Math.round(W * dpr); scopeCv.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.direction = 'ltr'; g.fillStyle = COL.scope; g.fillRect(0, 0, W, H);
  g.strokeStyle = COL.scopeGrid; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 10; i++) { g.moveTo(Math.round(i * W / 10) + .5, 0); g.lineTo(Math.round(i * W / 10) + .5, H); } for (let j = 0; j <= 8; j++) { g.moveTo(0, Math.round(j * H / 8) + .5); g.lineTo(W, Math.round(j * H / 8) + .5); } g.stroke();
  g.strokeStyle = '#2b5b8a'; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const sim = ST.sim;
  if (!sim || !sim.probes.length) { txt(g, sim ? 'پرابی در مدار نیست — «پراب اسکوپ» را روی یک سیم بگذارید' : 'برای مشاهده‌ی شکل موج، شبیه‌سازی را اجرا کنید', W / 2, H / 2 - 14, 13, '#7d96b2'); $('#scMeas').textContent = ''; return; }
  const tdiv = +$('#scT').value, win = tdiv * 10; let tEnd = ST.hold ? ST.holdT : sim.t;
  const trig = $('#scTrig').value; if (trig !== 'off' && !ST.hold) { const te = trigEnd(sim, win, trig); if (te !== null) tEnd = te; }
  const tStart = tEnd - win; ST.scopeMap = { tStart, win, W };
  const data = scopeData(sim, tStart, tEnd);
  if (ST.scopeFft) {
    g.fillStyle = COL.scope; g.fillRect(0, 0, W, H); ST.lastSpec = null;
    try {
      const fw = Math.min(win * 8, sim.t), pts = scopeData(sim, tEnd - fw, tEnd)[0] || [], ts = [], vs = []; for (let i = pts.length - 2; i >= 0; i -= 2) { ts.push(pts[i]); vs.push(pts[i + 1]); }
      const sp = spectrum(ts, vs, { N: 4096, t0: ts[0], t1: ts[ts.length - 1] }); ST.lastSpec = sp;
      const kmax = Math.min(sp.freq.length - 1, Math.max(20, Math.ceil(sp.f0 * 12 / sp.df))), xs = sp.freq.slice(1, kmax), db = sp.mag.slice(1, kmax).map(v => 20 * Math.log10(Math.max(v, 1e-9))), top = Math.max(...db);
      plotXY(g, 0, 0, W, H, [{ xs, ys: db, col: SCOPE_COLS[probeIndex(sim.probes[0].c) % 8] }], { title: 'FFT ' + sim.probes[0].c.name + ' — dBV   f0=' + fmtEng(sp.f0, 'Hz') + '  THD=' + sp.thdPct.toFixed(2) + '%', ymin: Math.max(-120, top - 90), ymax: top + 6, marks: sp.harmonics.slice(0, 6).map(hh => ({ x: hh.f, t: hh.h + 'f', col: '#ff9f43' })) });
    } catch (e) { txt(g, 'FFT: ' + e.message + (ST.hold ? ' — (داده‌ی بخش نگه‌داشته‌شده ممکن است از بافر خارج شده باشد؛ «نگه‌داشتن» را خاموش کنید)' : ''), W / 2, H / 2, 12, '#7d96b2'); }
    if (ST.tick % 6 === 0) updScopeMeas(sim, data); return;
  }
  let vdiv = $('#scV').value === 'auto' ? 0 : +$('#scV').value;
  if (!vdiv) { let mx = 1e-3; data.forEach(p => { for (let i = 1; i < p.length; i += 2) mx = Math.max(mx, Math.abs(p[i])); }); vdiv = (VDIVS.find(v => v[0] * 3.6 >= mx) || VDIVS[VDIVS.length - 1])[0]; }
  const py = v => H / 2 - v / vdiv * (H / 8), px = t => (t - tStart) / win * W;
  g.lineWidth = 1.8; g.lineJoin = 'round';
  data.forEach((pts, k) => { g.strokeStyle = SCOPE_COLS[probeIndex(sim.probes[k].c) % 8]; g.beginPath(); for (let i = pts.length - 2; i >= 0; i -= 2) { const x = px(pts[i]), y = clamp(py(pts[i + 1]), -20, H + 20); i === pts.length - 2 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); });
  if (ST.ref && ST.ref.length) { g.strokeStyle = 'rgba(200,210,225,.55)'; g.lineWidth = 1.4; g.setLineDash([6, 4]); g.beginPath(); ST.ref.forEach(([rt, rv], i) => { const x = rt / win * W, y = clamp(py(rv), -20, H + 20); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
  (ST.cur || []).forEach((tc, i) => { if (tc < tStart || tc > tEnd) return; const x = px(tc); g.strokeStyle = i ? '#ff9f43' : '#9be9c8'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.setLineDash([]); txt(g, i ? 'B' : 'A', x + 8, 24, 11, i ? '#ff9f43' : '#9be9c8', 'left', '700'); });
  txt(g, (vdiv >= 1 ? vdiv + ' V' : fmtEng(vdiv, 'V')) + '/div   ' + fmtEng(tdiv, 's') + '/div', 8, 12, 11, '#7d96b2', 'left', '', 'mono');
  if (ST.tick % 6 === 0) updScopeMeas(sim, data);
}
function trigEnd(sim, win, mode) {
  const d = scopeData(sim, sim.t - 3 * win, sim.t)[0]; if (!d || d.length < 8) return null; const ts = [], vs = []; for (let i = d.length - 2; i >= 0; i -= 2) { ts.push(d[i]); vs.push(d[i + 1]); }
  const lv = parseVal($('#scLvl').value, NaN); let mn = 1e9, mx = -1e9; vs.forEach(v => { mn = Math.min(mn, v); mx = Math.max(mx, v); }); if (mx - mn < 1e-6) return null; const L = isFinite(lv) ? lv : (mn + mx) / 2, limit = sim.t - .9 * win;
  for (let i = vs.length - 1; i > 0; i--) { const a = vs[i - 1], b = vs[i], hit = mode === 'rise' ? (a < L && b >= L) : (a > L && b <= L); if (!hit) continue; const tc = ts[i - 1] + (ts[i] - ts[i - 1]) * ((L - a) / (b - a || 1)); if (tc <= limit) return tc + .9 * win; }
  return null;
}
function valAt(pts, t) { let best = null, bd = 1e9; for (let i = 0; i < pts.length; i += 2) { const dd = Math.abs(pts[i] - t); if (dd < bd) { bd = dd; best = pts[i + 1]; } } return best; }
function probeIndex(c) { return S.comps.filter(x => x.type === 'PROBE').indexOf(c); }
function updScopeMeas(sim, data) {
  const box = $('#scMeas'); box.textContent = '';
  data.forEach((pts, k) => {
    const n = pts.length / 2; if (n < 2) return; let mn = 1e9, mx = -1e9, sum = 0, sq = 0; for (let i = 1; i < pts.length; i += 2) { const v = pts[i]; mn = Math.min(mn, v); mx = Math.max(mx, v); sum += v; sq += v * v; }
    const mid = (mn + mx) / 2, cr = []; let prev = null; for (let i = pts.length - 2; i >= 0; i -= 2) { const v = pts[i + 1]; if (prev !== null && prev < mid && v >= mid && mx - mn > 1e-6) cr.push(pts[i]); prev = v; }
    let f = ''; if (cr.length >= 2) f = '  f=' + fmtEng(1 / ((cr[cr.length - 1] - cr[0]) / (cr.length - 1)), 'Hz');
    let extra = ''; { const rs = [], fl = []; let pv = null; for (let i = pts.length - 2; i >= 0; i -= 2) { const v = pts[i + 1]; if (pv !== null) { if (pv < mid && v >= mid) rs.push(pts[i]); if (pv >= mid && v < mid) fl.push(pts[i]); } pv = v; }
      if (rs.length >= 2 && fl.length) { const per = rs[1] - rs[0], tf = fl.find(x => x > rs[0]); if (tf !== undefined && per > 0 && tf < rs[1]) extra += '  duty=' + ((tf - rs[0]) / per * 100).toFixed(0) + '%'; }
      const lo = mn + .1 * (mx - mn), hi = mn + .9 * (mx - mn); let tl = null; for (let i = pts.length - 2; i >= 0; i -= 2) { const v = pts[i + 1]; if (tl === null && v <= lo && i > 0 && pts[i - 1] > v) tl = pts[i]; else if (tl !== null && v >= hi) { extra += '  tr=' + fmtEng(pts[i] - tl, 's'); break; } else if (tl !== null && v < lo) tl = pts[i]; } }
    const pc = sim.probes[k].c; const d = h('div', { class: 'meas', style: '--c:' + SCOPE_COLS[probeIndex(pc) % 8] });
    d.append(h('b', null, pc.name), ' now ' + fmtEng(pts[1], 'V'), h('br'), 'Vpp ' + fmtEng(mx - mn, 'V') + f + extra, h('br'), 'avg ' + fmtEng(sum / n, 'V') + '  rms ' + fmtEng(Math.sqrt(sq / n), 'V')); box.append(d);
  });
  if (ST.scopeFft && ST.lastSpec) { const sp = ST.lastSpec, d = h('div', { class: 'meas', style: '--c:#ff9f43' }); d.append(h('b', null, 'FFT'), ' f0 ' + fmtEng(sp.f0, 'Hz') + '  A1 ' + fmtEng(sp.a1, 'V'), h('br'), 'THD ' + sp.thdPct.toFixed(3) + '% (' + sp.thdDb.toFixed(1) + ' dB)', h('br'), 'DC ' + fmtEng(sp.dc, 'V') + '  fs ' + fmtEng(sp.fs, 'Hz')); box.append(d); }
  const cu = ST.cur || [];
  if (cu.length && !ST.scopeFft) { const d = h('div', { class: 'meas', style: '--c:#9be9c8' }); d.append(h('b', null, 'نشانگرها'), ' A=' + fmtEng(cu[0], 's')); if (cu[1] !== undefined) d.append(' B=' + fmtEng(cu[1], 's'), h('br'), 'Δt=' + fmtEng(Math.abs(cu[1] - cu[0]), 's') + '  f=' + fmtEng(1 / Math.abs(cu[1] - cu[0] || 1e-12), 'Hz'));
    data.forEach((pts, k) => { const va = valAt(pts, cu[0]), vb = cu[1] !== undefined ? valAt(pts, cu[1]) : null; d.append(h('br'), sim.probes[k].c.name + ': A=' + (va === null ? '—' : fmtEng(va, 'V')) + (vb !== null ? ' B=' + fmtEng(vb, 'V') + ' Δ=' + fmtEng(vb - va, 'V') : '')); }); box.append(d); }
}
