/* ---------------- بازرس ---------------- */
function joyMove(c, w) { const l = rotXY(w.x - c.x * G, w.y - c.y * G, (4 - c.rot) & 3); c.props.x = clamp(Math.round(((l[0] - JOY_PAD.cx) / (JOY_PAD.r - 10) + 1) * 50), 0, 100); c.props.y = clamp(Math.round(((l[1] - JOY_PAD.cy) / (JOY_PAD.r - 10) + 1) * 50), 0, 100); ST.dirty = true; }
function renderInspector() {
  const el = $('#inspector'); el.textContent = ''; el.append(mkSheetBar('ویژگی‌ها')); const c = selComp(); if (typeof updSelbar === 'function') updSelbar();
  if (!c) {
    if (ST.sel && ST.sel.kind === 'w') { el.append(h('h3', null, 'سیم'), h('div', { class: 'sub' }, 'اتصال الکتریکی بین نقاط شبکه'), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: deleteSel }, 'حذف سیم'))); return; }
    el.append(h('h3', null, 'ولتالب'), h('div', { class: 'sub' }, 'شبیه‌ساز مدار الکترونیک زمان‌واقعی'),
      h('div', { id: 'live' }),
      h('div', { class: 'tipbox' }, h('div', null, 'قطعه‌ای را از فهرست راست انتخاب و روی بوم کلیک کنید.'),
        h('div', null, 'از روی پایه‌ی هر قطعه بکشید تا سیم ایجاد شود.'),
        h('div', null, 'پراب را روی سیم بگذارید تا در اسکوپ دیده شود.'),
        h('div', null, h('kbd', null, 'Space'), ' اجرا/مکث • ', h('kbd', null, 'R'), ' چرخش • ', h('kbd', null, 'Ctrl+Z'), ' بازگشت'),
        h('div', null, 'کلید (S) را با کلیک و شاسی (SB) را با نگه‌داشتن ماوس حین اجرا فعال کنید.')));
    return;
  }
  const def = DEFS[c.type];
  el.append(h('h3', null, def.label), h('div', { class: 'sub' }, c.type));
  const nameIn = h('input', { type: 'text', value: c.name, style: 'direction:rtl', onchange: e => { const nn = e.target.value.trim(); if (nn && nn !== c.name && !S.comps.some(x => x.name === nn)) { const old = c.name; S.links = S.links.map(l => [l[0].startsWith(old + '.') ? nn + l[0].slice(old.length) : l[0], l[1].startsWith(old + '.') ? nn + l[1].slice(old.length) : l[1]]); c.name = nn; } else if (nn !== c.name) toast('نام تکراری یا خالی است'); e.target.value = c.name; edited(false); ST.dirty = true; } });
  el.append(h('div', { class: 'fld' }, h('label', null, 'نام'), h('div', { class: 'in' }, nameIn)));
  for (const p of def.props) {
    if (p.type === 'code') {
      const LN = { cpp: 'C / C++ (Arduino)', py: 'MicroPython', js: 'JavaScript' }, langs = ((DEFS[c.type].board && DEFS[c.type].board.langs) || ['cpp', 'py', 'js']).map(k => [k, LN[k]]);
      el.append(h('div', { class: 'fld' }, h('label', null, 'زبان'), h('div', { class: 'in' }, h('select', { onchange: e => { c.props.lang = e.target.value; edited(false); refreshMcuList(); } }, langs.map(o => h('option', { value: o[0], selected: (c.props.lang || 'cpp') === o[0] }, o[1]))))));
      el.append(h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { ST.codeId = c.id; refreshMcuList(); showTab('code'); } }, 'ویرایش کد برنامه'))); continue;
    }
    let inp;
    const unit = h('span', { class: 'u' }, p.unit || '');
    if (p.type === 'num') {
      inp = h('input', { type: 'text', value: String(c.props[p.key]), inputmode: 'decimal', onchange: e => { const v = parseVal(e.target.value, NaN); if (isNaN(v)) { e.target.classList.add('bad'); toast('مقدار نامعتبر — مثال: 4.7k یا 100n'); return; } e.target.classList.remove('bad'); c.props[p.key] = e.target.value.trim(); edited(false); ST.dirty = true; } });
    } else if (p.type === 'sel') {
      inp = h('select', { onchange: e => { c.props[p.key] = e.target.value; edited(false); ST.dirty = true; } }, p.opts.map(o => h('option', { value: o[0], selected: c.props[p.key] === o[0] }, o[1])));
    } else if (p.type === 'range') {
      const val = h('span', { class: 'u' }, Math.round(c.props[p.key]) + (p.unit || ''));
      inp = h('input', { type: 'range', min: p.min, max: p.max, value: c.props[p.key], oninput: e => { c.props[p.key] = +e.target.value; val.textContent = Math.round(+e.target.value) + (p.unit || ''); ST.dirty = true; }, onchange: () => edited(false) });
      el.append(h('div', { class: 'fld' }, h('label', null, p.label), h('div', { class: 'in' }, inp, val))); continue;
    } else if (p.type === 'text') {
      inp = h('input', { type: 'text', value: String(c.props[p.key]), onchange: e => { c.props[p.key] = e.target.value; edited(false); ST.dirty = true; } });
    } else if (p.type === 'bool') {
      inp = h('input', { type: 'checkbox', checked: !!c.props[p.key], onchange: e => { c.props[p.key] = e.target.checked; edited(false); ST.dirty = true; renderInspector(); } });
      inp.style.width = 'auto';
    }
    el.append(h('div', { class: 'fld' }, h('label', null, p.label), h('div', { class: 'in' }, inp, unit)));
  }
  el.append(h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: () => showDatasheet(c.type) }, '📄 دیتاشیت'), h('button', { class: 'btn sm', onclick: rotateSel }, 'چرخش (R)'), h('button', { class: 'btn sm', onclick: dupSel }, 'تکثیر'), h('button', { class: 'btn sm', onclick: deleteSel }, 'حذف')));
  el.append(h('div', { id: 'live' }));
}
function updLive() {
  const box = $('#live'); if (!box) return; const c = selComp(), sim = ST.sim;
  if (!sim) { box.textContent = ''; return; }
  const lines = [];
  if (c) {
    const el = ST.elOf.get(c.id), df = DEFS[c.type];
    if (df && df.live) { const e2 = sim.els.find(x => x.c === c && x.a === undefined && x.k !== 'PIN'); if (e2) lines.push(...df.live(e2)); }
    else if (el && el.a !== undefined && el.b !== undefined && el.k !== 'PIN' && el.k !== 'MOT') {
      const v = sim.V(el.a) - sim.V(el.b), i = sim.elemI(el); lines.push('V = ' + fmtEng(v, 'V'), 'I = ' + fmtEng(i, 'A'), 'P = ' + fmtEng(v * i, 'W'));
      if (el.led) lines.push('روشنایی ≈ ' + Math.round(clamp(el.iAvg / el.rated, 0, 1) * 100) + '%');
    } else if (el && el.k === 'Q') lines.push('Ic = ' + fmtEng(el.icN, 'A'), 'Ib = ' + fmtEng(el.ibN, 'A'), 'Vbe = ' + fmtEng(sim.V(el.nb) - sim.V(el.ne), 'V'), 'Vce = ' + fmtEng(sim.V(el.nc) - sim.V(el.ne), 'V'));
    else if (el && el.k === 'M') lines.push('Id = ' + fmtEng(el.idN, 'A'), 'Vgs = ' + fmtEng(sim.V(el.ng) - sim.V(el.nsr), 'V'), 'Vds = ' + fmtEng(sim.V(el.nd) - sim.V(el.nsr), 'V'));
    else if (el && el.k === 'OA') lines.push('V+ = ' + fmtEng(sim.V(el.np), 'V'), 'V− = ' + fmtEng(sim.V(el.nn), 'V'), 'Vout = ' + fmtEng(sim.V(el.no), 'V'));
    else if (el && el.k === 'MOT') lines.push('V = ' + fmtEng(sim.V(el.a) - sim.V(el.b), 'V'), 'I = ' + fmtEng(el.i, 'A'), 'سرعت = ' + Math.round(el.w * 60 / (2 * Math.PI)) + ' rpm');
    else if (el && el.k === 'STP') lines.push('Ia = ' + fmtEng(el.i1, 'A'), 'Ib = ' + fmtEng(el.i2, 'A'), 'گام‌ها: ' + el.steps + '  (' + (el.steps * 360 / el.spr).toFixed(1) + '°)', el.stall ? '⚠ از دست رفتن گام (stall)' : 'هم‌گام');
    else if (el && el.k === 'HBR') lines.push('OUT: ' + el.tgt.map((v, i) => el.hz[i] ? 'Z' : v.toFixed(1) + 'V').join('  '));
    else if (el && el.k === 'RLY') lines.push('جریان کویل = ' + fmtEng(el.ic || 0, 'A'), 'وضعیت: ' + (el.eng ? 'وصل' : 'قطع'));
    else if (el && el.k === 'GATE') lines.push('خروجی = ' + (el.q ? 'HIGH' : 'LOW'));
    else if (el && el.k === 'T555') lines.push('خروجی = ' + (el.q ? 'HIGH' : 'LOW'), 'Vcc = ' + fmtEng(sim.V(el.vcc), 'V'));
    else if (el && el.k === 'VREG') lines.push('Vin = ' + fmtEng(sim.V(el.in), 'V'), 'Vout = ' + fmtEng(sim.V(el.out), 'V'), 'Iout = ' + fmtEng(el.iout, 'A'));
    else if (el && el.k === 'PER') { lines.push('تغذیه: ' + (el.pw ? 'وصل' : 'قطع')); if (el.kind === 'SERVO') lines.push('زاویه = ' + el.st.ang.toFixed(1) + '°', 'هدف = ' + el.st.target.toFixed(1) + '°'); if (el.kind === 'LCD' || el.kind === 'LCDI2C') lines.push('|' + el.st.text(0) + '|', '|' + el.st.text(1) + '|'); const bd = Object.keys(el.bound); lines.push('اتصال به برد: ' + (bd.length ? bd.map(k => k + '→' + (el.bound[k].m.c.name) + '.' + el.bound[k].num).join(' ') : '—')); }
    else if (el && el.k === 'POT') lines.push('Vwiper = ' + fmtEng(sim.V(el.w), 'V'));
    else if (c.type === 'PROBE') { const pr = sim.probes.find(p => p.c === c); if (pr) lines.push('V = ' + fmtEng(sim.V(pr.n), 'V')); }
    else if (MCU_TYPES.includes(c.type)) {
      const m = sim.mcus.find(x => x.c === c); if (m) { const rows = []; for (const [n, p] of m.pins) if (p.mode !== 'in' || true) { const v = m.V(n); rows.push((DEFS[c.type].pins.find(pp => pp.num === n) || { n: 'GPIO' + n }).n + ' ' + ({ out: 'OUT', pwm: 'PWM ' + Math.round(p.duty * 100) + '%', in: 'IN', pullup: 'IN↑', pulldown: 'IN↓', dac: 'DAC' }[p.mode]) + ' ' + fmtEng(v, 'V')); } lines.push(...rows.slice(0, 16)); if (m.err) lines.push('خطا: ' + m.err); }
    }
  } else {
    lines.push('گره‌ها: ' + sim.N, 'قطعات: ' + S.comps.length, 'گام: ' + fmtEng(sim.dt, 's'));
  }
  box.textContent = ''; lines.forEach(l => box.append(h('div', null, l)));
}

/* ---------------- تب‌ها ---------------- */
function showTab(p) {
  $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.p === p)); $$('.pane').forEach(x => x.classList.toggle('on', x.id === 'p-' + p));
  ST.tab = p; if (typeof layoutOnTab === 'function') layoutOnTab(p); if (p === 'code') loadCode(); if (p === 'meas') updMeasure(); if (p === 'ana') anaRefresh(); if (p === 'net' && typeof netRefresh === 'function') netRefresh(); if (p === 'serial') { const s = $('#serial'); s.scrollTop = s.scrollHeight; } ST.dirty = true;
}
$$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.p)));
(() => {
  const split = $('#split'); let drag = null;
  split.addEventListener('pointerdown', e => { split.setPointerCapture(e.pointerId); drag = { y: e.clientY, h: $('#dock').offsetHeight }; });
  split.addEventListener('pointermove', e => { if (!drag) return; const nh = clamp(drag.h + (drag.y - e.clientY), 100, window.innerHeight - 260); document.documentElement.style.setProperty('--dock-h', nh + 'px'); });
  split.addEventListener('pointerup', () => { drag = null; });
})();
function placeInspector() { }
