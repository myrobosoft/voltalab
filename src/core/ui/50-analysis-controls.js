/* =====================================================================
   تب تحلیل AC / DC : نمودار بود و جاروب DC
   ===================================================================== */
const ANA = { mode: 'ac', res: null };
const anaCv = h('canvas', { id: 'anaCv' }), anaSum = h('div', { class: 'meas', style: '--c:var(--accent);white-space:normal;direction:rtl;text-align:right' }, 'نتیجه این‌جا نمایش داده می‌شود.');
const fModeSel = h('select', { onchange: e => { ANA.mode = e.target.value; ANA.res = null; anaBuildControls(); drawAna(); } }, h('option', { value: 'ac' }, 'AC — نمودار بود'), h('option', { value: 'dc' }, 'جاروب DC'), h('option', { value: 'noise' }, 'نویز (حرارتی و ساچمه‌ای)'), h('option', { value: 'fft' }, 'FFT و THD (گذرا)'), h('option', { value: 'ps' }, 'جاروب پارامتری / دما'), h('option', { value: 'mc' }, 'Monte Carlo — تلرانس'));
const anaBox = h('div', { id: 'anaCtl', style: 'display:flex;flex-direction:column;gap:7px' });
function anaOuts() {
  const o = []; S.comps.filter(c => c.type === 'PROBE').forEach(c => o.push([c.name, 'پراب ' + c.name]));
  for (const c of S.comps) { if (c.type === 'PROBE' || c.type === 'GND') continue; DEFS[c.type].pins.forEach((p, i) => { if ((MCU_TYPES.includes(c.type)) && p.kind !== 'io') return; o.push([c.name + '.' + p.n, c.name + '.' + p.n]); }); }
  return o.slice(0, 300);
}
function sel(id, opts, val) { const s = h('select', { id }, opts.map(o => h('option', { value: o[0] }, o[1]))); if (val !== undefined) s.value = val; return s; }
function rowOf(label, el) { return h('div', { class: 'row' }, h('label', null, label), el); }
function inp(id, v) { return h('input', { type: 'text', id, value: v, style: 'direction:ltr' }); }
function anaBuildControls() {
  anaBox.textContent = ''; const outs = anaOuts(), probes = S.comps.filter(c => c.type === 'PROBE');
  const defOut = probes.length ? probes[probes.length - 1].name : (outs[0] ? outs[0][0] : '');
  if (ANA.mode === 'ac') {
    anaBox.append(rowOf('فرکانس شروع', inp('aFs', '10')), rowOf('فرکانس پایان', inp('aFe', '1Meg')), rowOf('نقطه در دهه', inp('aPpd', '20')), rowOf('خروجی', sel('aOut', outs, defOut)), rowOf('ورودی (اختیاری)', sel('aIn', [['', 'منبع AC']].concat(outs), '')),
      h('button', { class: 'btn', onclick: runAc }, '▶ اجرای AC'));
  } else if (ANA.mode === 'noise') {
    anaBox.append(rowOf('خروجی', sel('nOut', outs, defOut)), rowOf('ورودی AC (اختیاری)', sel('nIn', [['', 'منبع AC (اگر هست)']].concat(outs), '')), rowOf('فرکانس شروع', inp('nFs', '10')), rowOf('فرکانس پایان', inp('nFe', '1Meg')), rowOf('نقطه در دهه', inp('nPpd', '20')),
      h('div', { class: 'muted', style: 'font-size:11px' }, 'نویز حرارتی مقاومت‌ها (4kTR) ، ساچمه‌ای دیود/ترانزیستور (2qI) و کانال ماسفت؛ دمای محیط از نوار بالا. نویز آپ‌امپ مدل نشده است.'), h('button', { class: 'btn', onclick: runNoise }, '▶ اجرای نویز'));
  } else if (ANA.mode === 'fft') {
    anaBox.append(rowOf('خروجی (پراب)', sel('fOut', outs.filter(o => probes.some(p => p.name === o[0])), defOut)), rowOf('مدت شبیه‌سازی', inp('fTime', '40m')), rowOf('نادیده‌گرفتن ابتدا %', inp('fSettle', '50')), rowOf('فرکانس پایه (اختیاری)', inp('fFund', '1k')), rowOf('تعداد هارمونیک', inp('fHarm', '10')),
      h('div', { class: 'muted', style: 'font-size:11px' }, 'مدار از ابتدا شبیه‌سازی می‌شود و از پنجره‌ی انتهایی طیف گرفته می‌شود (پنجره‌ی Hann). برای THD دقیق، چند پریود کامل را در پنجره بگذارید.'), h('button', { class: 'btn', onclick: runFft }, '▶ اجرای FFT'));
  } else if (ANA.mode === 'ps') {
    const params = [['temp', 'دمای محیط (°C)']]; for (const c of S.comps) { if (MCU_TYPES.includes(c.type)) continue; DEFS[c.type].props.filter(p => p.type === 'num' || p.type === 'range').forEach(p => params.push([c.name + '.' + p.key, c.name + ' — ' + p.label])); }
    const an = sel('pAn', [['ac', 'AC — خانواده‌ی منحنی‌های Bode'], ['tran', 'گذرا — خانواده‌ی شکل موج'], ['dc', 'DC — خروجی بر حسب پارامتر']], 'ac');
    anaBox.append(rowOf('پارامتر', sel('pPar', params, params[1] ? params[1][0] : 'temp')), rowOf('از', inp('pFrom', '1k')), rowOf('تا', inp('pTo', '10k')), rowOf('تعداد گام', inp('pSteps', '5')), rowOf('مقیاس', sel('pScale', [['lin', 'خطی'], ['log', 'لگاریتمی']], 'lin')), rowOf('یا فهرست مقدار', inp('pVals', '')),
      rowOf('تحلیل', an), rowOf('خروجی', sel('pOut', outs, defOut)), rowOf('ورودی AC', sel('pIn', [['', 'منبع AC']].concat(outs), '')), rowOf('f شروع / پایان', h('span', { style: 'display:flex;gap:4px' }, inp('pFs', '10'), inp('pFe', '1Meg'))), rowOf('مدت گذرا', inp('pTime', '5m')),
      h('div', { class: 'muted', style: 'font-size:11px' }, 'فهرست مقدار (با ویرگول) اولویت دارد؛ مثلاً: 470, 1k, 2.2k'), h('button', { class: 'btn', onclick: runPs }, '▶ اجرای جاروب پارامتری'));
  } else if (ANA.mode === 'mc') {
    const mSel = sel('mMet', [['dc', 'ولتاژ DC خروجی'], ['gain', 'بهره در یک فرکانس (dB)'], ['f3db', 'فرکانس −3dB'], ['peak', 'فرکانس قله'], ['tran', 'گذرا: میانگین پراب']], 'dc');
    anaBox.append(rowOf('معیار', mSel), rowOf('خروجی', sel('mOut', outs, defOut)), rowOf('ورودی AC', sel('mIn', [['', 'منبع AC']].concat(outs), '')), rowOf('فرکانس (بهره)', inp('mF', '1k')), rowOf('تعداد اجرا', inp('mRuns', '200')), rowOf('تلرانس پیش‌فرض %', inp('mTol', '5')), rowOf('توزیع', sel('mDist', [['gauss', 'گاوسی (±3σ)'], ['uniform', 'یکنواخت']], 'gauss')), rowOf('حد پایین مشخصات', inp('mMin', '')), rowOf('حد بالا مشخصات', inp('mMax', '')),
      h('div', { class: 'muted', style: 'font-size:11px' }, 'قطعاتی که فیلد «تلرانس» دارند از همان استفاده می‌کنند؛ بقیه‌ی R/C/L از مقدار پیش‌فرض.'), h('button', { class: 'btn', onclick: runMc }, '▶ اجرای Monte Carlo'));
  } else {
    const cs = S.comps.filter(c => DEFS[c.type].props.some(p => p.type === 'num' || p.type === 'range') && !MCU_TYPES.includes(c.type));
    const cSel = sel('dRef', cs.map(c => [c.name, c.name + ' (' + DEFS[c.type].label + ')']), cs[0] && cs[0].name), pSel = h('select', { id: 'dProp' });
    const fillP = () => { const c = S.comps.find(x => x.name === cSel.value); pSel.textContent = ''; if (c) DEFS[c.type].props.filter(p => p.type === 'num' || p.type === 'range').forEach(p => pSel.append(h('option', { value: p.key }, p.label))); };
    cSel.onchange = fillP; fillP();
    anaBox.append(rowOf('قطعه', cSel), rowOf('ویژگی', pSel), rowOf('از', inp('dFrom', '0')), rowOf('تا', inp('dTo', '5')), rowOf('نقطه', inp('dPts', '51')), rowOf('خروجی', sel('dOut', [['', 'همه‌ی پراب‌ها']].concat(outs), '')), rowOf('جریان (اختیاری)', sel('dCur', [['', '—']].concat(S.comps.filter(c => ['R', 'D', 'LED', 'V', 'L'].includes(c.type)).map(c => [c.name, c.name])), '')),
      h('button', { class: 'btn', onclick: runDc }, '▶ اجرای جاروب'));
  }
  anaBox.append(h('button', { class: 'btn sm', onclick: copyCsv }, 'کپی نتیجه (CSV)'), anaSum);
}
function anaRefresh() {
  const side = $('#anaSide'); if (!side) { const pane = $('#p-ana'); pane.append(h('div', { id: 'anaWrap' }, anaCv, h('div', { id: 'anaSide' }, rowOf('نوع تحلیل', fModeSel), anaBox))); }
  anaBuildControls(); requestAnimationFrame(drawAna);
}
function runAc() {
  try {
    const fs = parseVal($('#aFs').value, NaN), fe = parseVal($('#aFe').value, NaN), ppd = parseVal($('#aPpd').value, 20);
    if (!(fs > 0) || !(fe > fs)) throw new Error('بازه‌ی فرکانس نامعتبر است');
    const r = acSweep(S, { fstart: fs, fstop: fe, ppd, out: $('#aOut').value || null, inp: $('#aIn').value || null }); ANA.res = { type: 'ac', r };
    const l = ['بهره‌ی فرکانس پایین: ' + r.dcGainDb.toFixed(2) + ' dB'];
    if (r.f3db) l.push('فرکانس −3dB: ' + fmtEng(r.f3db, 'Hz')); l.push('قله: ' + r.peak.db.toFixed(2) + ' dB در ' + fmtEng(r.peak.f, 'Hz'));
    if (r.bandwidth) l.push('پهنای باند: ' + fmtEng(r.bandwidth.f1, 'Hz') + ' تا ' + fmtEng(r.bandwidth.f2, 'Hz') + ' ، Q ≈ ' + r.bandwidth.q.toFixed(2));
    anaSum.textContent = ''; l.forEach(x => anaSum.append(h('div', null, x)));
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function runDc() {
  try {
    const r = dcSweep(S, { ref: $('#dRef').value, prop: $('#dProp').value, from: parseVal($('#dFrom').value, 0), to: parseVal($('#dTo').value, 5), points: clamp(parseVal($('#dPts').value, 51) | 0, 2, 2000), out: $('#dOut').value || null, current: $('#dCur').value || null });
    ANA.res = { type: 'dc', r }; anaSum.textContent = ''; anaSum.append(h('div', null, r.x.length + ' نقطه — ' + r.ref + '.' + r.prop + ' از ' + fmtEng(r.x[0]) + ' تا ' + fmtEng(r.x[r.x.length - 1])));
    r.outs.forEach((o, k) => anaSum.append(h('div', null, o + ': ' + fmtEng(r.y[k][0], 'V') + ' → ' + fmtEng(r.y[k][r.y[k].length - 1], 'V'))));
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function runNoise() {
  try {
    const o = { out: $('#nOut').value, inp: $('#nIn').value || undefined, fstart: parseVal($('#nFs').value, 10), fstop: parseVal($('#nFe').value, 1e6), ppd: clamp(parseVal($('#nPpd').value, 20) | 0, 2, 100) };
    if (!(o.fstart > 0) || !(o.fstop > o.fstart)) throw new Error('بازه‌ی فرکانس نامعتبر است');
    const t0 = performance.now(), r = noiseSweep(S, o); ANA.res = { type: 'noise', r, o };
    anaSum.textContent = ''; const spot = (arr, f) => { let k = 0; for (let i = 0; i < r.f.length; i++) if (Math.abs(Math.log(r.f[i] / f)) < Math.abs(Math.log(r.f[k] / f))) k = i; return arr[k]; };
    [r.out + ' — ' + Math.round(performance.now() - t0) + ' ms  (T=' + r.temp + '°C)', 'نویز کل خروجی: ' + fmtEng(r.totalRms, 'V') + ' rms', 'چگالی در ۱kHz: ' + fmtEng(spot(r.density, 1000), 'V/√Hz')].concat(r.inputReferred ? ['ارجاع‌شده به ورودی (۱kHz): ' + fmtEng(spot(r.inputReferred, 1000), 'V/√Hz')] : []).concat(r.contributors.slice(0, 5).map(c => c.name + ' (' + c.kind + '): ' + fmtEng(c.rms, 'V') + ' — ' + (c.share * 100).toFixed(1) + '%')).forEach(x => anaSum.append(h('div', null, x)));
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function runFft() {
  try {
    const o = { out: $('#fOut').value, time: parseVal($('#fTime').value, .04), settle: clamp(parseVal($('#fSettle').value, 50) / 100, 0, .95), fund: parseVal($('#fFund').value, NaN), harmonics: clamp(parseVal($('#fHarm').value, 10) | 0, 2, 40), N: 16384 };
    if (!isFinite(o.fund)) o.fund = undefined; const t0 = performance.now(), sp = spectrumRun(S, o); ANA.res = { type: 'fft', r: sp, o };
    anaSum.textContent = ''; [sp.out + ' — ' + Math.round(performance.now() - t0) + ' ms', 'فرکانس پایه: ' + fmtEng(sp.f0, 'Hz') + '  دامنه: ' + fmtEng(sp.a1, 'V'), 'DC: ' + fmtEng(sp.dc, 'V'), 'THD: ' + sp.thdPct.toFixed(3) + ' %  (' + sp.thdDb.toFixed(1) + ' dB)'].concat(sp.harmonics.slice(0, 6).map(hh => 'هارمونیک ' + hh.h + ': ' + hh.dbc.toFixed(1) + ' dBc')).forEach(x => anaSum.append(h('div', null, x)));
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function psLabel(o, v) { if (typeof v !== 'number') return String(v); if (o.param === 'temp') return +v.toFixed(1) + ' °C'; const m = o.param.match(/^(.+?)\.(.+)$/), c = m && S.comps.find(x => x.name === m[1]), pd = c && DEFS[c.type].props.find(p => p.key === m[2]); return pd && pd.type === 'range' ? Math.round(v) + (pd.unit || '') : fmtEng(v, pd && pd.unit || ''); }
function runPs() {
  try {
    const vals = $('#pVals').value.split(',').map(x => x.trim()).filter(Boolean);
    const o = { param: $('#pPar').value, analysis: $('#pAn').value, out: $('#pOut').value, inp: $('#pIn').value || undefined, from: parseVal($('#pFrom').value, NaN), to: parseVal($('#pTo').value, NaN), steps: clamp(parseVal($('#pSteps').value, 5) | 0, 2, 16), scale: $('#pScale').value, fstart: parseVal($('#pFs').value, 10), fstop: parseVal($('#pFe').value, 1e6), ppd: 20, time: parseVal($('#pTime').value, .005) };
    if (vals.length) o.values = vals; else if (!isFinite(o.from) || !isFinite(o.to)) throw new Error('مقدار «از/تا» نامعتبر است');
    const t0 = performance.now(), r = paramSweep(S, o); ANA.res = { type: 'ps', r, o };
    anaSum.textContent = ''; anaSum.append(h('div', null, r.curves.length + ' منحنی در ' + Math.round(performance.now() - t0) + ' ms'));
    r.curves.forEach(c => { const lb = psLabel(o, c.value); anaSum.append(h('div', null, lb + ' → ' + (o.analysis === 'ac' ? (c.f3db ? 'f−3dB=' + fmtEng(c.f3db, 'Hz') : 'قله ' + c.peak.db.toFixed(1) + 'dB @' + fmtEng(c.peak.f, 'Hz')) : o.analysis === 'tran' ? (c.stats ? 'avg ' + fmtEng(c.stats.avg, 'V') + ' ، Vpp ' + fmtEng(c.stats.vpp, 'V') : '—') : c.outs.map((x, i) => x + '=' + fmtEng(c.y[i], 'V')).join(' ')))); });
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function runMc() {
  try {
    const sp = v => { v = $(v).value.trim(); return v === '' ? undefined : parseVal(v, undefined); };
    const o = { metric: $('#mMet').value, out: $('#mOut').value, inp: $('#mIn').value || undefined, f: parseVal($('#mF').value, 1000), runs: clamp(parseVal($('#mRuns').value, 200) | 0, 5, 2000), tol: parseVal($('#mTol').value, 5), dist: $('#mDist').value, specMin: sp('#mMin'), specMax: sp('#mMax'), fstart: 10, fstop: 1e6, ppd: 40 };
    const t0 = performance.now(), r = monteCarlo(S, o); ANA.res = { type: 'mc', r, o };
    const u = { dc: 'V', gain: 'dB', f3db: 'Hz', peak: 'Hz', tran: 'V' }[o.metric] || '';
    anaSum.textContent = ''; [r.runs + ' اجرا' + (r.failed ? ' (' + r.failed + ' ناموفق)' : '') + ' در ' + Math.round(performance.now() - t0) + ' ms', 'میانگین: ' + fmtEng(r.mean, u), 'σ: ' + fmtEng(r.std, u) + '  (' + (Math.abs(r.mean) > 0 ? (r.std / Math.abs(r.mean) * 100).toFixed(2) : '—') + '٪)', 'کمینه/بیشینه: ' + fmtEng(r.min, u) + ' / ' + fmtEng(r.max, u), '۵٪ تا ۹۵٪: ' + fmtEng(r.p05, u) + ' تا ' + fmtEng(r.p95, u)].concat(r.yield !== null ? ['Yield در مشخصات: ' + (r.yield * 100).toFixed(1) + '٪'] : []).forEach(x => anaSum.append(h('div', null, x)));
  } catch (e) { toast(e.message, 5000); anaSum.textContent = e.message; ANA.res = null; }
  drawAna();
}
function copyCsv() {
  const R = ANA.res; if (!R) { toast('ابتدا تحلیل را اجرا کنید'); return; } let t;
  if (R.type === 'noise') t = 'f_Hz,V_per_rtHz' + (R.r.inputReferred ? ',input_referred' : '') + '\n' + R.r.f.map((f, i) => [f, R.r.density[i]].concat(R.r.inputReferred ? [R.r.inputReferred[i]] : []).join(',')).join('\n'); else if (R.type === 'fft') t = 'freq_Hz,mag_V\n' + R.r.freq.map((f, i) => f + ',' + R.r.mag[i]).join('\n'); else if (R.type === 'ps') { const r = R.r; if (r.analysis === 'ac') t = 'f_Hz,' + r.curves.map(c => 'mag_dB@' + psLabel(R.o, c.value)).join(',') + '\n' + r.curves[0].f.map((f, i) => [f, ...r.curves.map(c => c.magDb[i])].join(',')).join('\n'); else if (r.analysis === 'dc') t = r.param + ',' + r.curves[0].outs.join(',') + '\n' + r.curves.map(c => [c.value, ...c.y].join(',')).join('\n'); else t = 'param,avg,vpp,freq\n' + r.curves.map(c => [c.value, c.stats && c.stats.avg, c.stats && c.stats.vpp, c.stats && c.stats.freq].join(',')).join('\n'); } else if (R.type === 'mc') t = 'value\n' + R.r.values.join('\n'); else if (R.type === 'ac') t = 'f_Hz,mag_dB,phase_deg\n' + R.r.f.map((f, i) => [f, R.r.magDb[i], R.r.phaseDeg[i]].join(',')).join('\n');
  else t = [R.r.prop + ',' + R.r.outs.join(',') + (R.r.current.length ? ',I' : '')].concat(R.r.x.map((x, i) => [x, ...R.r.y.map(y => y[i]), ...(R.r.current.length ? [R.r.current[i]] : [])].join(','))).join('\n');
  navigator.clipboard.writeText(t).then(() => toast('CSV کپی شد'), () => toast('کپی ممکن نشد'));
}
