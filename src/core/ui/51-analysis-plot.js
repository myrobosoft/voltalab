function niceTicks(lo, hi, n = 5) { const span = hi - lo || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag; const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * span; v += step) out.push(+v.toPrecision(10)); return out; }
function plotXY(g, x0, y0, w, hh, series, o) {
  if (o.ylog) series = series.map(sr => Object.assign({}, sr, { ys: sr.ys.map(v => Math.log10(Math.max(v, 1e-15))) }));
  g.save(); g.beginPath(); g.rect(x0, y0, w, hh); g.clip();
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  series.forEach(s => { s.xs.forEach(v => { xmin = Math.min(xmin, v); xmax = Math.max(xmax, v); }); s.ys.forEach(v => { ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); }); });
  if (!isFinite(xmin)) { g.restore(); return; } if (ymax - ymin < 1e-9) { ymax += 1; ymin -= 1; } const pad = (ymax - ymin) * .08; ymin -= pad; ymax += pad;
  if (o.ymin !== undefined) ymin = o.ymin; if (o.ymax !== undefined) ymax = o.ymax;
  const lx = v => o.log ? Math.log10(v) : v, X0 = lx(xmin), X1 = lx(xmax) === X0 ? X0 + 1 : lx(xmax), px = v => x0 + (lx(v) - X0) / (X1 - X0) * w, py = v => y0 + hh - (v - ymin) / (ymax - ymin) * hh;
  g.strokeStyle = COL.scopeGrid; g.lineWidth = 1; g.fillStyle = '#7d96b2'; g.font = '10px JetBrains Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'top'; g.beginPath();
  if (o.log) { for (let d = Math.floor(X0); d <= Math.ceil(X1); d++) for (let m = 1; m < 10; m++) { const v = m * Math.pow(10, d), xx = px(v); if (v < xmin * .999 || v > xmax * 1.001) continue; g.moveTo(Math.round(xx) + .5, y0); g.lineTo(Math.round(xx) + .5, y0 + hh); } }
  else niceTicks(xmin, xmax, 6).forEach(v => { const xx = px(v); g.moveTo(Math.round(xx) + .5, y0); g.lineTo(Math.round(xx) + .5, y0 + hh); });
  const yt = o.ylog ? Array.from({ length: Math.max(0, Math.floor(ymax) - Math.ceil(ymin) + 1) }, (_, i) => Math.ceil(ymin) + i) : niceTicks(ymin, ymax, 5); yt.forEach(v => { g.moveTo(x0, Math.round(py(v)) + .5); g.lineTo(x0 + w, Math.round(py(v)) + .5); }); g.stroke();
  g.fillStyle = '#7d96b2';
  if (o.log) { for (let d = Math.floor(X0); d <= Math.ceil(X1); d++) { const v = Math.pow(10, d); if (v >= xmin * .999 && v <= xmax * 1.001) g.fillText(fmtEng(v, ''), px(v), y0 + hh - 13); } } else niceTicks(xmin, xmax, 6).forEach(v => g.fillText(String(+v.toPrecision(4)), px(v), y0 + hh - 13));
  g.textAlign = 'left'; g.textBaseline = 'middle'; yt.forEach(v => g.fillText(o.ylog ? fmtEng(Math.pow(10, v), o.yunit || '') : String(+v.toPrecision(4)), x0 + 4, py(v) - 6));
  (o.marks || []).forEach(m => { const xx = px(m.x); g.strokeStyle = m.col || '#ff9f43'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y0 + hh); g.stroke(); g.setLineDash([]); g.fillStyle = m.col || '#ff9f43'; g.textAlign = 'left'; g.fillText(m.t, xx + 4, y0 + 16); });
  series.forEach((s, k) => { g.strokeStyle = s.col || SCOPE_COLS[k % 8]; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); s.xs.forEach((v, i) => i ? g.lineTo(px(v), py(s.ys[i])) : g.moveTo(px(v), py(s.ys[i]))); g.stroke(); });
  g.restore(); g.strokeStyle = '#2b5b8a'; g.strokeRect(x0 + .5, y0 + .5, w - 1, hh - 1);
  g.fillStyle = '#9fb6d0'; g.font = '11px Vazirmatn, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(o.title || '', x0 + w - 6, y0 + 4);
}
function drawAna() {
  const c = anaCv, r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, W = Math.max(10, r.width), H = Math.max(10, r.height); if (!r.width) return;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.direction = 'ltr'; g.fillStyle = COL.scope; g.fillRect(0, 0, W, H);
  const R = ANA.res; if (!R) { txt(g, ANA.mode === 'ac' ? 'پراب خروجی را انتخاب و «اجرای AC» را بزنید (یک ژنراتور سیگنال لازم است)' : 'قطعه و بازه را انتخاب و «اجرای جاروب» را بزنید', W / 2, H / 2, 13, '#7d96b2'); return; }
  if (R.type === 'noise') {
    const r = R.r, ser = [{ xs: r.f, ys: r.density, col: '#ffd23f' }]; if (r.inputReferred) ser.push({ xs: r.f, ys: r.inputReferred.map(v => isFinite(v) ? v : 1e-15), col: '#4fd1c5' });
    plotXY(g, 0, 0, W, H, ser, { log: true, ylog: true, yunit: 'V/√Hz', title: 'چگالی نویز ' + r.out + (r.inputReferred ? ' (زرد: خروجی ، سبز: ارجاع به ورودی)' : '') + ' — کل ' + fmtEng(r.totalRms, 'V') });
    return;
  }
  if (R.type === 'fft') {
    const sp = R.r, kmax = Math.min(sp.freq.length - 1, Math.max(20, Math.ceil(sp.f0 * (R.o.harmonics + 2) / sp.df))), xs = sp.freq.slice(1, kmax), db = sp.mag.slice(1, kmax).map(v => 20 * Math.log10(Math.max(v, 1e-9))), top = Math.max(...db);
    plotXY(g, 0, 0, W, H, [{ xs, ys: db, col: '#ffd23f' }], { title: 'طیف ' + sp.out + ' (dBV)  —  THD ' + sp.thdPct.toFixed(3) + '%', ymin: Math.max(-130, top - 100), ymax: top + 6, marks: [{ x: sp.f0, t: 'f0 ' + fmtEng(sp.f0, 'Hz'), col: '#4fd1c5' }].concat(sp.harmonics.slice(0, 8).map(hh => ({ x: hh.f, t: hh.h + 'f', col: '#ff9f43' }))) });
    return;
  }
  if (R.type === 'ps') {
    const r = R.r, o = R.o, cols = r.curves.map((c, i) => SCOPE_COLS[i % 8]);
    if (r.analysis === 'ac') { const h1 = Math.floor(H * .62); plotXY(g, 0, 0, W, h1, r.curves.map((c, i) => ({ xs: c.f, ys: c.magDb, col: cols[i] })), { log: true, title: 'اندازه (dB) — ' + r.out }); plotXY(g, 0, h1, W, H - h1, r.curves.map((c, i) => ({ xs: c.f, ys: c.phaseDeg, col: cols[i] })), { log: true, title: 'فاز (درجه)' }); }
    else if (r.analysis === 'tran') plotXY(g, 0, 0, W, H, r.curves.filter(c => c.wave).map((c, i) => ({ xs: c.wave.t, ys: c.wave.v, col: cols[i] })), { title: 'شکل موج ' + r.out + ' (ثانیه / ولت)' });
    else { const outs = r.curves[0].outs; plotXY(g, 0, 0, W, H, outs.map((x, k) => ({ xs: r.values, ys: r.curves.map(c => c.y[k]), col: SCOPE_COLS[k % 8] })), { title: r.param + ' ← ' + outs.join(' ، ') }); }
    if (r.analysis !== 'dc') r.curves.forEach((c, i) => { g.fillStyle = cols[i]; g.fillRect(8, 8 + i * 14, 10, 3); txt(g, psLabel(o, c.value), 22, 10 + i * 14, 10, '#c7d8ec', 'left'); });
    else r.curves[0].outs.forEach((x, k) => { g.fillStyle = SCOPE_COLS[k % 8]; g.fillRect(8, 8 + k * 14, 10, 3); txt(g, x, 22, 10 + k * 14, 10, '#c7d8ec', 'left'); });
    return;
  }
  if (R.type === 'mc') {
    const r = R.r, hs = r.hist, nb = hs.counts.length, mx = Math.max(...hs.counts), padL = 40, padB = 26, pw = W - padL - 10, ph = H - padB - 22;
    g.strokeStyle = COL.scopeGrid; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 4; i++) { const y = 18 + ph - ph * i / 4; g.moveTo(padL, Math.round(y) + .5); g.lineTo(padL + pw, Math.round(y) + .5); } g.stroke();
    const bw = pw / nb, u = { dc: 'V', gain: 'dB', f3db: 'Hz', peak: 'Hz', tran: 'V' }[R.o.metric] || '';
    hs.counts.forEach((cn, i) => { const x = padL + i * bw, hh = mx ? cn / mx * ph : 0, mid = (hs.edges[i] + hs.edges[i + 1]) / 2, ok = (R.o.specMin === undefined || mid >= R.o.specMin) && (R.o.specMax === undefined || mid <= R.o.specMax); g.fillStyle = ok ? '#4fd1c5' : '#ff6b8b'; g.fillRect(x + 1, 18 + ph - hh, bw - 2, hh); });
    const X = v => padL + (v - hs.edges[0]) / ((hs.edges[nb] - hs.edges[0]) || 1) * pw; g.strokeStyle = '#ffd23f'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(r.mean), 14); g.lineTo(X(r.mean), 18 + ph); g.stroke(); g.setLineDash([]);
    txt(g, 'μ = ' + fmtEng(r.mean, u), X(r.mean) + 4, 12, 10, '#ffd23f', 'left'); txt(g, fmtEng(hs.edges[0], u), padL, H - 12, 10, '#7d96b2', 'left'); txt(g, fmtEng(hs.edges[nb], u), padL + pw, H - 12, 10, '#7d96b2', 'right'); txt(g, 'هیستوگرام ' + r.metric + ' — ' + r.out, W - 8, 10, 11, '#9fb6d0', 'right');
    return;
  }
  if (R.type === 'ac') {
    const a = R.r, h1 = Math.floor(H * .62), marks = [];
    if (a.f3db) marks.push({ x: a.f3db, t: '−3dB ' + fmtEng(a.f3db, 'Hz') }); if (a.bandwidth || !a.f3db) marks.push({ x: a.peak.f, t: 'قله ' + fmtEng(a.peak.f, 'Hz'), col: '#4fd1c5' });
    plotXY(g, 0, 0, W, h1, [{ xs: a.f, ys: a.magDb, col: '#ffd23f' }], { log: true, title: 'اندازه (dB) — ' + a.out, marks });
    plotXY(g, 0, h1, W, H - h1, [{ xs: a.f, ys: a.phaseDeg, col: '#4fd1c5' }], { log: true, title: 'فاز (درجه)', marks });
  } else {
    const d = R.r; plotXY(g, 0, 0, W, H, d.y.map((ys, k) => ({ xs: d.x, ys })), { title: d.ref + '.' + d.prop + ' ← ' + d.outs.join(' ، ') });
    d.outs.forEach((o, k) => { g.fillStyle = SCOPE_COLS[k % 8]; g.fillRect(8, 8 + k * 14, 10, 3); txt(g, o, 22, 10 + k * 14, 10, '#c7d8ec', 'left'); });
  }
}
window.addEventListener('resize', () => { if (ST.tab === 'ana') drawAna(); });
