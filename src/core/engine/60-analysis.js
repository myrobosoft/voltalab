/* =====================================================================
   تحلیل‌ها: نقطه‌ی کار DC ، جاروب DC ، تحلیل AC (بود) ، خروجی SPICE
   ===================================================================== */
Sim.prototype.dcSolve = function () {
  this.dc = true; this.dt = 1e-3; const t0 = this.t;
  for (let i = 0; i < 8; i++) if (!this.step()) { this.dc = false; return false; }
  this.t = t0; return true;
};
function complexSolve(Ar, Ai, br, bi, M) {
  for (let k = 0; k < M; k++) {
    let p = k, mx = Ar[k * M + k] ** 2 + Ai[k * M + k] ** 2;
    for (let i = k + 1; i < M; i++) { const v = Ar[i * M + k] ** 2 + Ai[i * M + k] ** 2; if (v > mx) { mx = v; p = i; } }
    if (mx < 1e-60) return null;
    if (p !== k) { for (let j = 0; j < M; j++) { let t = Ar[k * M + j]; Ar[k * M + j] = Ar[p * M + j]; Ar[p * M + j] = t; t = Ai[k * M + j]; Ai[k * M + j] = Ai[p * M + j]; Ai[p * M + j] = t; } let t = br[k]; br[k] = br[p]; br[p] = t; t = bi[k]; bi[k] = bi[p]; bi[p] = t; }
    const dr = Ar[k * M + k], di = Ai[k * M + k], dd = dr * dr + di * di;
    for (let i = k + 1; i < M; i++) {
      const ar = Ar[i * M + k], ai = Ai[i * M + k]; if (ar === 0 && ai === 0) continue;
      const fr = (ar * dr + ai * di) / dd, fi = (ai * dr - ar * di) / dd;
      for (let j = k; j < M; j++) { const xr = Ar[k * M + j], xi = Ai[k * M + j]; Ar[i * M + j] -= fr * xr - fi * xi; Ai[i * M + j] -= fr * xi + fi * xr; }
      br[i] -= fr * br[k] - fi * bi[k]; bi[i] -= fr * bi[k] + fi * br[k];
    }
  }
  const xr = new Float64Array(M), xi = new Float64Array(M);
  for (let i = M - 1; i >= 0; i--) {
    let sr = br[i], si = bi[i]; for (let j = i + 1; j < M; j++) { sr -= Ar[i * M + j] * xr[j] - Ai[i * M + j] * xi[j]; si -= Ar[i * M + j] * xi[j] + Ai[i * M + j] * xr[j]; }
    const dr = Ar[i * M + i], di = Ai[i * M + i], dd = dr * dr + di * di; xr[i] = (sr * dr + si * di) / dd; xi[i] = (si * dr - sr * di) / dd;
  }
  return { xr, xi };
}
Sim.prototype.acMatrix = function (f) {
  const M = this.M, N = this.N, w = 2 * Math.PI * f, Ar = new Float64Array(M * M), Ai = new Float64Array(M * M), br = new Float64Array(M), bi = new Float64Array(M);
  const g = (a, c, gr, gi) => { if (a >= 0) { Ar[a * M + a] += gr; Ai[a * M + a] += gi; if (c >= 0) { Ar[a * M + c] -= gr; Ai[a * M + c] -= gi; } } if (c >= 0) { Ar[c * M + c] += gr; Ai[c * M + c] += gi; if (a >= 0) { Ar[c * M + a] -= gr; Ai[c * M + a] -= gi; } } };
  for (let i = 0; i < N; i++) Ar[i * M + i] += GMIN;
  this.Aw.fill(0); this.bw.fill(0); for (const e of this.nl) this.stampNL(e);
  for (let i = 0; i < M * M; i++) Ar[i] += this.Aw[i];
  for (const e of this.els) {
    switch (e.k) {
      case 'R': g(e.a, e.b, e.g, 0); break;
      case 'SW': g(e.a, e.b, e.on ? 100 : 1e-12, 0); break;
      case 'POT': g(e.a, e.w, e.ga, 0); g(e.w, e.b, e.gb, 0); break;
      case 'C': g(e.a, e.b, 0, w * e.cap); break;
      case 'XF': { const R1 = e.R1, R2 = e.R2, a = R1 * 1, z11r = R1, z11i = w * e.L1, z12i = w * e.M, z22r = R2, z22i = w * e.L2;
        const dr = z11r * z22r - z11i * z22i + z12i * z12i, di = z11r * z22i + z11i * z22r, dd = dr * dr + di * di, inv = (xr, xi) => [(xr * dr + xi * di) / dd, (xi * dr - xr * di) / dd];
        const Y11 = inv(z22r, z22i), Y12 = inv(-0, -z12i), Y12n = [Y12[0], Y12[1]], Y22 = inv(z11r, z11i);
        const ad = (r, c2, yr, yi) => { if (r >= 0 && c2 >= 0) { Ar[r * M + c2] += yr; Ai[r * M + c2] += yi; } }, blk = (ra, rb, ca, cb, y) => { ad(ra, ca, y[0], y[1]); ad(ra, cb, -y[0], -y[1]); ad(rb, ca, -y[0], -y[1]); ad(rb, cb, y[0], y[1]); };
        blk(e.a1, e.b1, e.a1, e.b1, Y11); blk(e.a1, e.b1, e.a2, e.b2, Y12n); blk(e.a2, e.b2, e.a1, e.b1, Y12n); blk(e.a2, e.b2, e.a2, e.b2, Y22); break; }
      case 'L': g(e.a, e.b, 0, -1 / (w * e.ind)); break;
      case 'MOT': { const zr = e.R, zi = w * e.L, d = zr * zr + zi * zi; g(e.a, e.b, zr / d, -zi / d); break; }
      case 'RLY': g(e.c1, e.c2, 1 / e.rc, 0); g(e.com, e.no, e.eng ? 100 : 1e-12, 0); g(e.com, e.nc, e.eng ? 1e-12 : 100, 0); break;
      case 'V': { if (e.skip) break; const r = e.r; if (e.a >= 0) { Ar[e.a * M + r] += 1; Ar[r * M + e.a] += 1; } if (e.b >= 0) { Ar[e.b * M + r] -= 1; Ar[r * M + e.b] -= 1; } br[r] = e.wave === 'dc' ? 0 : e.amp; break; }
      case 'PIN': if (e.n >= 0) Ar[e.n * M + e.n] += e.dg || 1e-9; break;
      case 'PWR': if (e.n >= 0) Ar[e.n * M + e.n] += 20; break;
      case 'GATE': if (e.o >= 0) Ar[e.o * M + e.o] += .02; break;
      case 'VREG': if (e.out >= 0) Ar[e.out * M + e.out] += 2; break;
      case 'T555': g(e.ctrl, e.vcc, 1 / 5000, 0); g(e.ctrl, -1, 1 / 10000, 0); if (e.out >= 0) Ar[e.out * M + e.out] += .02; break;
    }
  }
  return { Ar, Ai, br, bi, M };
};
Sim.prototype.acAt = function (f) { const m = this.acMatrix(f); return complexSolve(m.Ar, m.Ai, m.br, m.bi, m.M); };
function resolveOut(S, model, out) {
  const pr = model.probes.find(p => p.c.name === out); if (pr) return pr.n;
  const r = resolvePin(S, out); if (!r) throw new Error('خروجی نامعتبر: ' + out);
  const n = model.keyNode.get(pinKeyOf(r.c, r.i)); return (n === undefined || n === -3) ? -1 : n;
}
function prepAnalysis(S) {
  const model = buildModel(S); if (!model.hasGround) throw new Error('هیچ زمینی (GND) در مدار نیست');
  const sim = new Sim(model); if (!sim.dcSolve()) throw new Error(sim.error || 'نقطه‌ی کار DC پیدا نشد'); return { model, sim };
}
function acSweep(S, o) {
  o = Object.assign({ fstart: 10, fstop: 1e6, ppd: 20, out: null, inp: null }, o || {});
  const { model, sim } = prepAnalysis(S);
  const src = model.els.filter(e => e.k === 'V' && e.wave !== 'dc'); if (!src.length) throw new Error('برای تحلیل AC یک «ژنراتور سیگنال» لازم است');
  const out = o.out || (model.probes.length > 1 ? model.probes[model.probes.length - 1].c.name : model.probes.length ? model.probes[0].c.name : null); if (!out) throw new Error('یک پراب یا خروجی مشخص کنید');
  const on = resolveOut(S, model, out), inN = o.inp ? resolveOut(S, model, o.inp) : (src[0].a);
  const fs = [], mag = [], ph = [], re = [], im = []; const dec = Math.max(1, o.ppd), n = Math.max(1, Math.round(Math.log10(o.fstop / o.fstart) * dec)) + 1;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const f = o.fstart * Math.pow(10, i / dec); if (f > o.fstop * 1.0001) break;
    const x = sim.acAt(f); if (!x) throw new Error('ماتریس AC تکین است');
    const vr = on >= 0 ? x.xr[on] : 0, vi = on >= 0 ? x.xi[on] : 0, ur = inN >= 0 ? x.xr[inN] : 1, ui = inN >= 0 ? x.xi[inN] : 0, d = ur * ur + ui * ui || 1;
    const hr = (vr * ur + vi * ui) / d, hi = (vi * ur - vr * ui) / d, m = Math.hypot(hr, hi);
    let p = Math.atan2(hi, hr) * 180 / Math.PI; while (p - prev > 180) p -= 360; while (p - prev < -180) p += 360; prev = p;
    fs.push(f); mag.push(20 * Math.log10(Math.max(m, 1e-12))); ph.push(p); re.push(hr); im.push(hi);
  }
  let pk = 0; mag.forEach((m, i) => { if (m > mag[pk]) pk = i; });
  let f3 = null; const ref = mag[0]; for (let i = 1; i < mag.length; i++) if (mag[i] < ref - 3 && mag[pk] <= ref + 0.5) { const t = (ref - 3 - mag[i - 1]) / (mag[i] - mag[i - 1]); f3 = fs[i - 1] * Math.pow(fs[i] / fs[i - 1], t); break; }
  let bw = null; if (mag[pk] > ref + 3 || (pk > 0 && pk < mag.length - 1 && mag[pk] > mag[0] + 1 && mag[pk] > mag[mag.length - 1] + 1)) { const lim = mag[pk] - 3; let lo = null, hi = null; for (let i = pk; i > 0; i--) if (mag[i - 1] < lim) { lo = fs[i]; break; } for (let i = pk; i < mag.length - 1; i++) if (mag[i + 1] < lim) { hi = fs[i]; break; } if (lo && hi) bw = { f1: lo, f2: hi, q: fs[pk] / (hi - lo) }; }
  return { out, f: fs, magDb: mag, phaseDeg: ph, re, im, f3db: f3, peak: { f: fs[pk], db: mag[pk] }, dcGainDb: mag[0], bandwidth: bw };
}

function setSweepParam(P, param, v) {
  if (param === 'temp') { P.meta = P.meta || {}; P.meta.sim = Object.assign({}, P.meta.sim, { temp: v }); return; }
  const m = String(param).match(/^(.+?)\.([^.]+)$/), c = m && P.comps.find(x => x.name === m[1]); if (!c) throw new Error('پارامتر نامعتبر: ' + param);
  const pd = DEFS[c.type].props.find(p => p.key === m[2]); if (!pd) throw new Error('ویژگی نامعتبر: ' + param);
  c.props[pd.key] = pd.type === 'range' ? +v : pd.type === 'bool' ? !!v : (pd.type === 'sel' ? v : (typeof v === 'number' ? String(v) : v));
}
function sweepValues(o) {
  if (Array.isArray(o.values) && o.values.length) return o.values.map(v => typeof v === 'string' && isFinite(parseVal(v, NaN)) ? parseVal(v) : v);
  const n = Math.max(2, o.steps | 0 || 5), a = o.from, b = o.to; if (o.scale === 'log' && a > 0 && b > 0) return Array.from({ length: n }, (_, i) => a * Math.pow(b / a, i / (n - 1)));
  return Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
}

Sim.prototype.noiseSources = function () {
  const kT = 1.380649e-23 * (this.temp + 273.15), q = 1.602177e-19, src = [];
  for (const e of this.els) {
    switch (e.k) {
      case 'R': if (e.g > 0) src.push({ name: e.c.name, kind: 'حرارتی', a: e.a, b: e.b, psd: 4 * kT * e.g }); break;
      case 'POT': src.push({ name: e.c.name + ' (A–W)', kind: 'حرارتی', a: e.a, b: e.w, psd: 4 * kT * e.ga }, { name: e.c.name + ' (W–B)', kind: 'حرارتی', a: e.w, b: e.b, psd: 4 * kT * e.gb }); break;
      case 'D': { const i = Math.abs(e.iAvg || e.iNow || 0); if (i > 1e-15 && !e.bd) src.push({ name: e.c.name, kind: 'ساچمه‌ای', a: e.a, b: e.b, psd: 2 * q * i }); break; }
      case 'Q': if (Math.abs(e.icN) > 1e-15) { src.push({ name: e.c.name + ' (Ic)', kind: 'ساچمه‌ای', a: e.nc, b: e.ne, psd: 2 * q * Math.abs(e.icN) }); if (Math.abs(e.ibN) > 1e-15) src.push({ name: e.c.name + ' (Ib)', kind: 'ساچمه‌ای', a: e.nb, b: e.ne, psd: 2 * q * Math.abs(e.ibN) }); } break;
      case 'M': { const gm = Math.abs(e.G[2]); if (gm > 1e-12) src.push({ name: e.c.name, kind: 'کانال', a: e.ns[0], b: e.ns[1], psd: 4 * kT * (2 / 3) * gm }); break; }
    }
  } return src;
};
function noiseSweep(S, o) {
  o = Object.assign({ fstart: 10, fstop: 1e6, ppd: 20, out: null, inp: null }, o || {});
  const { model, sim } = prepAnalysis(S); const out = o.out || (model.probes.length ? model.probes[model.probes.length - 1].c.name : null); if (!out) throw new Error('یک پراب یا خروجی مشخص کنید');
  const on = resolveOut(S, model, out); if (on < 0) throw new Error('خروجی روی زمین است');
  const src = sim.noiseSources(), srcV = model.els.filter(e => e.k === 'V' && e.wave !== 'dc'), inN = o.inp ? resolveOut(S, model, o.inp) : (srcV.length ? srcV[0].a : null), M = sim.M;
  const fs = [], dens = [], inDens = [], gains = [], acc = src.map(() => 0); let total = 0, prevF = null, prevP = null, prevC = null;
  const dec = Math.max(1, o.ppd), n = Math.max(1, Math.round(Math.log10(o.fstop / o.fstart) * dec)) + 1;
  for (let i = 0; i < n; i++) {
    const f = o.fstart * Math.pow(10, i / dec); if (f > o.fstop * 1.0001) break;
    const mt = sim.acMatrix(f), Ar = new Float64Array(M * M), Ai = new Float64Array(M * M);
    for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) { Ar[c * M + r] = mt.Ar[r * M + c]; Ai[c * M + r] = mt.Ai[r * M + c]; }
    const er = new Float64Array(M), ei = new Float64Array(M); er[on] = 1; const y = complexSolve(Ar, Ai, er, ei, M); if (!y) throw new Error('ماتریس AC تکین است');
    let P = 0; const cs = src.map(sx => { const zr = (sx.a >= 0 ? y.xr[sx.a] : 0) - (sx.b >= 0 ? y.xr[sx.b] : 0), zi = (sx.a >= 0 ? y.xi[sx.a] : 0) - (sx.b >= 0 ? y.xi[sx.b] : 0), c = sx.psd * (zr * zr + zi * zi); P += c; return c; });
    fs.push(f); dens.push(Math.sqrt(P));
    if (inN !== null && srcV.length) { const x = sim.acAt(f); if (x) { const vr = x.xr[on], vi = x.xi[on], ur = inN >= 0 ? x.xr[inN] : 1, ui = inN >= 0 ? x.xi[inN] : 0, g = Math.hypot(vr, vi) / (Math.hypot(ur, ui) || 1); gains.push(g); inDens.push(g > 1e-12 ? Math.sqrt(P) / g : NaN); } }
    if (prevF !== null) { const df = f - prevF; total += (P + prevP) / 2 * df; cs.forEach((c, k) => { acc[k] += (c + prevC[k]) / 2 * df; }); } prevF = f; prevP = P; prevC = cs;
  }
  const contrib = src.map((sx, k) => ({ name: sx.name, kind: sx.kind, rms: Math.sqrt(acc[k]), share: total > 0 ? acc[k] / total : 0 })).sort((a, b) => b.rms - a.rms).slice(0, 12);
  return { out, f: fs, density: dens, inputReferred: inDens.length ? inDens : null, totalRms: Math.sqrt(total), temp: sim.temp, contributors: contrib };
}
function paramSweep(S, o) {
  o = Object.assign({ analysis: 'ac', steps: 5, scale: 'lin', fstart: 10, fstop: 1e6, ppd: 20, time: .05, wavePts: 500 }, o || {});
  if (!o.param) throw new Error('param لازم است (مثلاً "R1.value" یا "temp")');
  const vals = sweepValues(o), base = exportProject(S), curves = [];
  for (const v of vals) {
    const P = normalizeProject(base); P.meta = JSON.parse(JSON.stringify(S.meta || { sim: {} })); setSweepParam(P, o.param, v); const cv = { value: v };
    if (o.analysis === 'ac') { const a = acSweep(P, { fstart: o.fstart, fstop: o.fstop, ppd: o.ppd, out: o.out, inp: o.inp }); Object.assign(cv, { f: a.f, magDb: a.magDb, phaseDeg: a.phaseDeg, f3db: a.f3db, peak: a.peak, dcGainDb: a.dcGainDb }); }
    else if (o.analysis === 'dc') { const { model, sim } = prepAnalysis(P); const outs = [].concat(o.out || model.probes.map(p => p.c.name)); cv.y = outs.map(x => { const n = resolveOut(P, model, x); return n >= 0 ? sim.x[n] : 0; }); cv.outs = outs; }
    else if (o.analysis === 'tran') {
      const rep = runProject(P, { time: o.time, waves: o.wavePts }); if (!rep.ok) throw new Error(rep.errors.join(' | ')); const pr = rep.probes[o.out] || rep.probes[Object.keys(rep.probes)[0]];
      cv.stats = pr ? { avg: pr.avg, vpp: pr.vpp, rms: pr.rms, freq: pr.freq, min: pr.min, max: pr.max } : null; cv.wave = rep.waves && (rep.waves[o.out] || rep.waves[Object.keys(rep.waves)[0]]) || null;
    } else throw new Error('analysis نامعتبر: ' + o.analysis);
    curves.push(cv);
  }
  return { param: o.param, analysis: o.analysis, out: o.out || null, values: vals, curves };
}

function fftReal(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const a = i + j, b = i + j + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
function spectrum(ts, vs, o) {
  o = Object.assign({ N: 8192, harmonics: 10 }, o || {}); const n0 = ts.length; if (n0 < 16) throw new Error('نمونه‌ی کافی برای FFT نیست');
  const t0 = o.t0 !== undefined ? o.t0 : ts[0], t1 = o.t1 !== undefined ? o.t1 : ts[n0 - 1]; if (!(t1 > t0)) throw new Error('بازه‌ی زمانی نامعتبر است');
  let N = 256; while (N * 2 <= Math.min(o.N, 65536) && N * 2 <= n0 * 4) N *= 2;
  const x = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N); let p = 0, sum = 0;
  for (let i = 0; i < N; i++) { const t = t0 + (t1 - t0) * i / N; while (p + 1 < n0 - 1 && ts[p + 1] < t) p++; const ta = ts[p], tb = ts[Math.min(p + 1, n0 - 1)], f = tb > ta ? clamp((t - ta) / (tb - ta), 0, 1) : 0; x[i] = vs[p] + (vs[Math.min(p + 1, n0 - 1)] - vs[p]) * f; sum += x[i]; }
  const dc = sum / N; let wsum = 0;
  for (let i = 0; i < N; i++) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / N); re[i] = (x[i] - dc) * w; wsum += w; }
  fftReal(re, im); const fs = N / (t1 - t0), df = fs / N, half = N / 2, mag = new Float64Array(half);
  for (let k = 1; k < half; k++) mag[k] = 2 * Math.hypot(re[k], im[k]) / wsum;
  const near = (kc, r) => { let b = Math.max(1, Math.round(kc) - r), e = Math.min(half - 1, Math.round(kc) + r), pk = b, sq = 0; for (let k = b; k <= e; k++) { sq += mag[k] * mag[k]; if (mag[k] > mag[pk]) pk = k; } return { pk, sq }; };
  let k0;
  if (o.fund) { k0 = near(o.fund / df, Math.max(2, Math.round(.03 * o.fund / df))).pk; }
  else { k0 = 3; for (let k = 3; k < half; k++) if (mag[k] > mag[k0]) k0 = k; }
  const f0 = k0 * df, m1 = near(k0, 2), a1 = Math.sqrt(m1.sq / 1.5), harm = []; let hs = 0;
  for (let h = 2; h <= o.harmonics; h++) { const kh = h * k0; if (kh >= half - 3) break; const m = near(kh, 2), ah = Math.sqrt(m.sq / 1.5); hs += ah * ah; harm.push({ h, f: m.pk * df, amp: ah, dbc: 20 * Math.log10(Math.max(ah, 1e-15) / a1) }); }
  const thd = a1 > 0 ? Math.sqrt(hs) / a1 : 0;
  return { N, fs, df, dc, f0, a1, harmonics: harm, thdPct: thd * 100, thdDb: 20 * Math.log10(Math.max(thd, 1e-12)), freq: Array.from({ length: half }, (_, k) => k * df), mag: Array.from(mag) };
}
function spectrumRun(S, o) {
  o = Object.assign({ out: null, time: .05, settle: .5, fund: undefined, harmonics: 10, N: 8192 }, o || {});
  const dt = o.dt || (o.fund ? clamp(1 / (o.fund * 256), 2e-6, 5e-5) : 2e-5);
  const rep = runProject(S, { time: o.time, dt, waves: 20000 }); if (!rep.ok) throw new Error(rep.errors.join(' | ')); const names = Object.keys(rep.waves || {}); if (!names.length) throw new Error('پراب در مدار نیست');
  const out = o.out && rep.waves[o.out] ? o.out : names[names.length - 1], w = rep.waves[out], t0 = o.time * clamp(o.settle, 0, .95);
  const sp = spectrum(w.t, w.v, { t0, t1: o.time, fund: o.fund, harmonics: o.harmonics, N: o.N }); sp.out = out; sp.window = [t0, o.time]; return sp;
}
function spectrumFromSim(sim, k, t0, t1, o) {
  const tot = Math.min(sim.count, CAP), ts = [], vs = []; for (let j = tot - 1; j >= 0; j--) { const i = (sim.head - 1 - j + CAP * 2) % CAP; if (sim.ts[i] >= t0 && sim.ts[i] <= t1) { ts.push(sim.ts[i]); vs.push(sim.vs[k][i]); } }
  return spectrum(ts, vs, Object.assign({ t0: ts[0], t1: ts[ts.length - 1] }, o));
}
function dcSweep(S, o) {
  o = Object.assign({ points: 41 }, o || {});
  const c = S.comps.find(x => x.name === o.ref); if (!c) throw new Error('ref نامعتبر: ' + o.ref); const prop = o.prop || (DEFS[c.type].props.find(p => p.type === 'num' || p.type === 'range') || {}).key; if (!prop) throw new Error('ویژگی عددی ندارد');
  const model = buildModel(S); if (!model.hasGround) throw new Error('هیچ زمینی (GND) در مدار نیست');
  const sim = new Sim(model), outs = (o.out ? [].concat(o.out) : model.probes.map(p => p.c.name)); if (!outs.length) throw new Error('یک پراب یا خروجی مشخص کنید');
  const nodes = outs.map(x => resolveOut(S, model, x)), orig = c.props[prop], xs = [], ys = outs.map(() => []);
  const cur = o.current ? model.els.find(e => e.c && e.c.name === o.current) : null, ci = [];
  for (let i = 0; i < o.points; i++) {
    const v = o.from + (o.to - o.from) * i / Math.max(1, o.points - 1); c.props[prop] = DEFS[c.type].props.find(p => p.key === prop).type === 'range' ? v : String(v); sim.refresh();
    sim.dc = false; if (!sim.dcSolve()) break; xs.push(v); nodes.forEach((n, k) => ys[k].push(n >= 0 ? sim.x[n] : 0)); if (cur) ci.push(sim.elemI(cur));
  }
  c.props[prop] = orig; return { ref: o.ref, prop, outs, x: xs, y: ys, current: ci };
}
function exportSpice(S) {
  const model = buildModel(S), nm = n => n === -1 || n === undefined ? '0' : n < 0 ? 'nc' + (-n) : 'n' + (n + 1), L = [], M = [], num = x => String(+Number(x).toPrecision(6));
  L.push('* VoltaLab → SPICE netlist (ngspice / LTspice)  — ' + ((S.meta && S.meta.name) || 'project'));
  const pn = (c, i) => { const k = model.keyNode.get(pinKeyOf(c, i)); return k === undefined || k === -3 ? 'nc_' + c.name + '_' + i : nm(k); };
  const unsupported = [];
  for (const c of S.comps) {
    const P2 = DEFS[c.type].pins.length >= 2 ? [pn(c, 0), pn(c, 1)] : [], pr = c.props, t = c.type, name = c.name.replace(/[^\w]/g, '_');
    switch (t) {
      case 'R': L.push('R_' + name + ' ' + P2.join(' ') + ' ' + num(parseVal(pr.value, 1e3))); break;
      case 'C': L.push('C_' + name + ' ' + P2.join(' ') + ' ' + num(parseVal(pr.value, 1e-7))); break;
      case 'L': L.push('L_' + name + ' ' + P2.join(' ') + ' ' + num(parseVal(pr.value, 1e-2))); break;
      case 'V': L.push('V_' + name + ' ' + P2.join(' ') + ' DC ' + num(parseVal(pr.value, 5))); break;
      case 'ACV': { const a = parseVal(pr.amp, 5), f = parseVal(pr.freq, 1e3), o = parseVal(pr.offset, 0), d = clamp(parseVal(pr.duty, 50) / 100, .01, .99);
        L.push('V_' + name + ' ' + P2.join(' ') + ' DC ' + num(o) + ' AC ' + num(a) + ' ' + (pr.wave === 'square' ? 'PULSE(' + num(o - a) + ' ' + num(o + a) + ' 0 1n 1n ' + num(d / f) + ' ' + num(1 / f) + ')' : 'SIN(' + num(o) + ' ' + num(a) + ' ' + num(f) + ')')); break; }
      case 'I': L.push('I_' + name + ' ' + pn(c, 1) + ' ' + pn(c, 0) + ' DC ' + num(parseVal(pr.value, .01))); break;
      case 'D': L.push('D_' + name + ' ' + P2.join(' ') + ' DM_' + name); M.push('.model DM_' + name + ' D(IS=' + num(diodeIs(pr.model === 'schottky' ? .32 : .7, pr.model === 'schottky' ? 1.1 : 1.8)) + ' N=' + (pr.model === 'schottky' ? 1.1 : 1.8) + ')'); break;
      case 'LED': { const vf = (LEDC[pr.color] || LEDC.red).vf; L.push('D_' + name + ' ' + P2.join(' ') + ' DM_' + name); M.push('.model DM_' + name + ' D(IS=' + num(diodeIs(vf, 2)) + ' N=2)'); break; }
      case 'ZENER': L.push('D_' + name + ' ' + P2.join(' ') + ' DM_' + name); M.push('.model DM_' + name + ' D(IS=' + num(diodeIs(.7, 1.8)) + ' N=1.8 BV=' + num(parseVal(pr.vz, 5.1)) + ' IBV=5m)'); break;
      case 'NPN': case 'PNP': L.push('Q_' + name + ' ' + pn(c, 1) + ' ' + pn(c, 0) + ' ' + pn(c, 2) + ' QM_' + name); M.push('.model QM_' + name + ' ' + t + '(BF=' + num(parseVal(pr.beta, 100)) + ' IS=1e-14 BR=2)'); break;
      case 'NMOS': case 'PMOS': L.push('M_' + name + ' ' + pn(c, 1) + ' ' + pn(c, 0) + ' ' + pn(c, 2) + ' ' + pn(c, 2) + ' MM_' + name); M.push('.model MM_' + name + ' ' + t + '(LEVEL=1 VTO=' + (t === 'NMOS' ? '' : '-') + num(parseVal(pr.vth, 2)) + ' KP=' + num(2 * parseVal(pr.k, .5)) + ' LAMBDA=0.02)'); break;
      case 'OPAMP': { const mx = parseVal(pr.vmax, 12), mn = parseVal(pr.vmin, -12), mid = (mx + mn) / 2, half = (mx - mn) / 2; L.push('B_' + name + ' int_' + name + ' 0 V={' + num(mid) + '+' + num(half) + '*tanh(1e4*(V(' + pn(c, 0) + ')-V(' + pn(c, 1) + '))/' + num(half) + ')}'); L.push('R_' + name + '_o int_' + name + ' ' + pn(c, 2) + ' 75'); break; }
      case 'POT': { const rt = parseVal(pr.value, 1e4), p = clamp(pr.pos / 100, 0, 1); L.push('R_' + name + '_aw ' + pn(c, 0) + ' ' + pn(c, 2) + ' ' + num(Math.max(rt * p, .01))); L.push('R_' + name + '_wb ' + pn(c, 2) + ' ' + pn(c, 1) + ' ' + num(Math.max(rt * (1 - p), .01))); break; }
      case 'LDR': L.push('R_' + name + ' ' + P2.join(' ') + ' ' + num(1e6 * Math.pow(10, -3 * clamp(pr.light / 100, 0, 1)))); break;
      case 'NTC': L.push('R_' + name + ' ' + P2.join(' ') + ' ' + num(parseVal(pr.r25, 1e4) * Math.exp(parseVal(pr.beta, 3950) * (1 / (pr.temp + 273.15) - 1 / 298.15)))); break;
      case 'SW': L.push('R_' + name + ' ' + P2.join(' ') + ' ' + (pr.closed ? '0.01' : '1e9') + '  ; switch state at export time'); break;
      case 'BTN': L.push('R_' + name + ' ' + P2.join(' ') + ' 1e9  * push button (open)'); break;
      case 'BUZZER': L.push('R_' + name + ' ' + P2.join(' ') + ' 42'); break;
      case 'MOTOR': L.push('R_' + name + ' ' + P2[0] + ' mid_' + name + ' ' + num(parseVal(pr.r, 8))); L.push('L_' + name + ' mid_' + name + ' ' + P2[1] + ' ' + num(parseVal(pr.l, 2e-3)) + '  ; back-EMF not modelled'); break;
      case 'RGB': ['red', 'green', 'blue'].forEach((col, i) => { L.push('D_' + name + '_' + col[0] + ' ' + pn(c, i) + ' ' + pn(c, 3) + ' DM_' + name + col[0]); M.push('.model DM_' + name + col[0] + ' D(IS=' + num(diodeIs(LEDC[col].vf, 2)) + ' N=2)'); }); break;
      case 'RELAY': L.push('R_' + name + '_coil ' + pn(c, 0) + ' ' + pn(c, 1) + ' ' + num(parseVal(pr.rcoil, 70))); L.push('R_' + name + '_nc ' + pn(c, 3) + ' ' + pn(c, 2) + ' 0.01'); L.push('R_' + name + '_no ' + pn(c, 3) + ' ' + pn(c, 4) + ' 1e9  * contacts at rest'); break;
      case 'GND': case 'PROBE': break;
      default: unsupported.push(c.name + ' (' + t + ')');
    }
  }
  if (unsupported.length) L.push('* NOT exported (behavioral / firmware parts): ' + unsupported.join(', '));
  L.push(...M, '* suggested analyses:', '.op', '.tran 10u 20m', '* .ac dec 20 10 1Meg', '.end');
  return L.join('\n');
}


function monteCarlo(S, o) {
  o = Object.assign({ runs: 100, metric: 'dc', tol: 5, dist: 'gauss', seed: 1, applyDefault: true, field: 'avg', time: .1, bins: 20 }, o || {});
  let st = (o.seed >>> 0) || 1; const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-12))) * Math.cos(2 * Math.PI * rnd());
  const base = exportProject(S), values = []; let failed = 0, lastErr = null;
  for (let r = 0; r < Math.min(o.runs, 5000); r++) {
    const P = normalizeProject(base);
    for (const c of P.comps) {
      if (!['R', 'C', 'L'].includes(c.type) && !(o.vtol && c.type === 'V')) continue;
      const tol = (parseVal(c.props.tol, 0) || (o.applyDefault ? (c.type === 'V' ? o.vtol : o.tol) : 0)); if (!(tol > 0)) continue;
      const d = o.dist === 'uniform' ? (rnd() * 2 - 1) * tol / 100 : clamp(gauss() * tol / 300, -tol / 100, tol / 100);
      c.props.value = String(parseVal(c.props.value, 1) * (1 + d));
    }
    try {
      let v;
      if (o.metric === 'dc') { const { model, sim } = prepAnalysis(P); const n = resolveOut(P, model, o.out); v = n >= 0 ? sim.x[n] : 0; }
      else if (o.metric === 'gain') v = acSweep(P, { fstart: o.f, fstop: o.f, ppd: 1, out: o.out, inp: o.inp }).magDb[0];
      else if (o.metric === 'f3db') { const a = acSweep(P, { fstart: o.fstart || 10, fstop: o.fstop || 1e6, ppd: o.ppd || 40, out: o.out, inp: o.inp }); v = a.f3db; }
      else if (o.metric === 'peak') { const a = acSweep(P, { fstart: o.fstart || 10, fstop: o.fstop || 1e6, ppd: o.ppd || 60, out: o.out, inp: o.inp }); v = a.peak.f; }
      else if (o.metric === 'tran') { const rep = runProject(P, { time: o.time }); const pr = rep.probes[o.out]; v = pr ? pr[o.field] : (rep.pins[o.out] !== undefined ? rep.pins[o.out] : null); }
      else throw new Error('metric نامعتبر: ' + o.metric);
      if (v === null || v === undefined || !isFinite(v)) { failed++; continue; } values.push(v);
    } catch (e) { failed++; lastErr = e.message; if (failed === o.runs) throw e; }
  }
  const n = values.length; if (!n) throw new Error(lastErr || 'هیچ اجرایی موفق نبود');
  const mean = values.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1)), sorted = values.slice().sort((a, b) => a - b);
  const mn = sorted[0], mx = sorted[n - 1], q = p => sorted[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))];
  const nb = o.bins, edges = Array.from({ length: nb + 1 }, (_, i) => mn + (mx - mn || 1) * i / nb), counts = new Array(nb).fill(0);
  for (const v of values) counts[Math.min(nb - 1, Math.floor((v - mn) / ((mx - mn) || 1) * nb))]++;
  let yld = null; if (o.specMin !== undefined || o.specMax !== undefined) yld = values.filter(v => (o.specMin === undefined || v >= o.specMin) && (o.specMax === undefined || v <= o.specMax)).length / n;
  return { metric: o.metric, out: o.out, runs: n, failed, mean, std: sd, min: mn, max: mx, p05: q(.05), median: q(.5), p95: q(.95), yield: yld, hist: { edges, counts }, values };
}
