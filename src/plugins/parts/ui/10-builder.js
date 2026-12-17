/* =====================================================================
   قطعه‌ساز: رسم نماد سفارشی ، کتابخانه‌ی ذخیره‌شده ، پنجره‌ی سازنده
   ===================================================================== */
const partExprCache = new Map();
function partExpr(part, src) {
  const k = part.type + '|' + src; let r = partExprCache.get(k);
  if (!r) { r = exprCompile(src, { vars: new Set(part.props.filter(p => p.type !== 'text').map(p => p.key)), pins: null }); partExprCache.set(k, r); } return r;
}
function partCtx(c, part, d) {
  const live = d && d.v, V = n => live ? (live[n] !== undefined ? live[n] : (live[normPin(n)] || 0)) : 0;
  return { P: (d && d.P) || partNumProps(c, part), S: (d && d.S) || {}, V, In: n => V(n) > 2.5 ? 1 : 0, Edge: () => 0, t: 0, dt: 0, temp: 27, vt: .02585, vdd: 5 };
}
function drawCustom(g, c, d) {
  const def = DEFS[c.type], part = def.part, sy = part.symbol, ctx = partCtx(c, part, d), bd = part.body.map(v => v * G), [bx, by, bx2, by2] = bd, bw = bx2 - bx, bh = by2 - by;
  const ev = src => { const r = partExpr(part, src); if (!r.ok) return 0; try { return r.fn(ctx); } catch (e) { return 0; } };
  const pick = (conds, dflt) => { if (conds) for (const cd of conds) if (ev(cd.if)) return cd.color; return dflt; };
  const tpl = s => String(s).replace(/\{(\w+)\}/g, (m, k) => c.props[k] !== undefined ? String(c.props[k]) : m);
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (sy.kind === 'package') { drawPackage(g, c, part, { ev, pick, tpl }); return; }
  const leads = () => {
    if (sy.leads === false) return; st(g, COL.ink, 2);
    for (const p of def.pins) {
      if (p.hidden) continue; const x = p.x * G, y = p.y * G; let tx = x, ty = y;
      if (sy.kind === 'shapes') { if (p.side === 'L') tx = x + G; else if (p.side === 'R') tx = x - G; else if (p.side === 'T') ty = y + G; else if (p.side === 'B') ty = y - G; else if (Math.abs(x) >= Math.abs(y)) tx = x - Math.sign(x) * G; else ty = y - Math.sign(y) * G; }
      else if (p.side === 'L') tx = bx; else if (p.side === 'R') tx = bx2; else if (p.side === 'T') ty = by; else ty = by2;
      ln(g, x, y, tx, ty);
    }
  };
  if (sy.kind === 'box' || sy.kind === 'triangle') {
    leads(); g.fillStyle = sy.color || '#2b3a55'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; g.beginPath();
    if (sy.kind === 'box') g.roundRect(bx, by, bw, bh, 6); else { const cy = (by + by2) / 2; g.moveTo(bx, by); g.lineTo(bx, by2); g.lineTo(bx2, cy); g.closePath(); }
    g.fill(); g.stroke();
    const cx = sy.kind === 'box' ? 0 : bx + bw * .38, cy2 = (by + by2) / 2;
    txt(g, tpl(sy.title || part.type), cx, cy2, Math.min(14, Math.max(9, bw / Math.max(String(sy.title || part.type).length, 4) * 1.3)), '#f3f6fb', 'center', '700');
    if (sy.kind === 'box') for (const p of def.pins) { if (p.hidden) continue; const x = p.x * G, y = p.y * G, col = 'rgba(255,255,255,.8)'; if (p.side === 'L') txt(g, p.n, bx + 4, y, 8.5, col, 'left'); else if (p.side === 'R') txt(g, p.n, bx2 - 4, y, 8.5, col, 'right'); else if (p.side === 'T') txt(g, p.n, x, by + 7, 8, col, 'center'); else txt(g, p.n, x, by2 - 7, 8, col, 'center'); }
  } else {
    leads();
    for (const s of sy.shapes) {
      if (s.visible && !ev(s.visible)) continue; const stroke = pick(s.strokeIf, s.stroke || (s.fill || s.fillIf ? null : COL.ink)), fill = pick(s.fillIf, s.fill || null);
      g.lineWidth = s.lw || 2; g.beginPath();
      switch (s.t) {
        case 'line': g.moveTo(s.x1 * G, s.y1 * G); g.lineTo(s.x2 * G, s.y2 * G); break;
        case 'rect': if (s.r) g.roundRect(s.x * G, s.y * G, s.w * G, s.h * G, s.r * G); else g.rect(s.x * G, s.y * G, s.w * G, s.h * G); break;
        case 'circle': g.arc(s.x * G, s.y * G, s.r * G, 0, 7); break;
        case 'arc': g.arc(s.x * G, s.y * G, s.r * G, s.a0, s.a1); break;
        case 'poly': s.pts.forEach((q, i) => i ? g.lineTo(q[0] * G, q[1] * G) : g.moveTo(q[0] * G, q[1] * G)); if (s.closed) g.closePath(); break;
        case 'text': txt(g, tpl(s.s), s.x * G, s.y * G, s.size || 11, stroke || fill || COL.ink, s.align || 'center', s.weight || '600'); continue;
      }
      if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); }
    }
  }
}
/* ---- هوک ثبت ، کتابخانه ---- */
let PARTS_QUIET = false;
function partDocSync(type) {
  const p = PARTS.get(type); if (!p) { delete DOCS[type]; return; } const part = p.part, doc = part.doc || {};
  DOC(type, doc.summary || part.description || part.label, part.pins.filter(q => !q.hidden).map(q => ['پایه ' + q.n, (doc.pinout && doc.pinout[q.n]) || q.desc || (q.kind === 'gnd' ? 'زمین' : 'ورودی/خروجی')]), [].concat(doc.notes || [], ['قطعه‌ی سفارشی — مدل: ' + (Object.keys(part.model).join(' + ') || 'بدون مدل')]));
}
PARTS_HOOK = (type, removed) => {
  partExprCache.clear(); if (removed) delete DRAW[type]; else DRAW[type] = drawCustom; partDocSync(type);
  if (PARTS_QUIET) return; savePartLib(); if (typeof buildPalette === 'function') buildPalette($('#palSearch') ? $('#palSearch').value : '');
};
function savePartLib() { try { localStorage.setItem('voltalab.parts', JSON.stringify(Array.from(PARTS.values()).map(p => p.raw))); } catch (e) { } }
function loadPartLib() { let arr = []; try { arr = JSON.parse(localStorage.getItem('voltalab.parts') || '[]'); } catch (e) { } PARTS_QUIET = true; for (const p of arr) try { registerPart(p); } catch (e) { } PARTS_QUIET = false; }
function previewPart(raw, canvas) {
  const r = validatePart(raw); const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); if (!r.ok) return false;
  const clone = JSON.parse(JSON.stringify(r.raw)); clone.type = 'ZZ_PREVIEW'; clone.tests = []; PARTS_QUIET = true;
  try { if (!registerPart(clone).ok) return false; const c = { type: 'ZZ_PREVIEW', props: defaultProps('ZZ_PREVIEW'), rot: 0, name: 'U1' }, bb = DEFS.ZZ_PREVIEW.bb, w = (bb[2] - bb[0]) * G, hh = (bb[3] - bb[1]) * G, sc = Math.min(canvas.width / (w + 20), canvas.height / (hh + 20), 1.4);
    g.save(); g.translate(canvas.width / 2 - (bb[0] + bb[2]) / 2 * G * sc, canvas.height / 2 - (bb[1] + bb[3]) / 2 * G * sc); g.scale(sc, sc); drawCustom(g, c, {}); g.restore(); return true;
  } finally { unregisterPart('ZZ_PREVIEW'); PARTS_QUIET = false; }
}
/* ---- پنجره‌ی قطعه‌ساز ---- */
function showPartBuilder(initial) {
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); } catch (e) { const t = h('textarea'); t.value = txt; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } toast('کپی شد'); };
  const ta = h('textarea', { id: 'pbText', spellcheck: 'false', 'aria-label': 'JSON قطعه' }), status = h('div', { class: 'pbstat muted' }, ''), out = h('div', { class: 'pbout' }), list = h('div', { class: 'pblist' }), pv = h('canvas', { width: 220, height: 130, class: 'pbprev', 'aria-label': 'پیش‌نمایش نماد' });
  const sel = h('select', { class: 'btn', 'aria-label': 'الگو' }, h('option', { value: '' }, 'الگوها…'), PART_TEMPLATES.map(t => h('option', { value: t.id }, t.name)));
  let timer = null;
  const getText = () => ta.value, parse = () => { try { return { o: JSON.parse(ta.value) }; } catch (e) { return { err: 'JSON نامعتبر: ' + e.message }; } };
  const showIssues = (r) => { out.textContent = ''; const add = (cls, arr) => arr.forEach(e => out.append(h('div', { class: cls }, h('code', null, e.path), ' ', e.msg))); add('pberr', r.errors || []); add('pbwarn', r.warnings || []); };
  function validate() {
    const p = parse(); out.textContent = ''; if (p.err) { status.textContent = '✖ ' + p.err; status.className = 'pbstat bad'; pv.getContext('2d').clearRect(0, 0, 220, 130); return null; }
    const r = validatePart(p.o); showIssues(r);
    if (r.ok) { status.textContent = '✔ معتبر — نوع ' + r.part.type + ' • ' + r.part.pins.length + ' پایه • مدل: ' + (Object.keys(r.part.model).join(' + ') || 'ندارد') + (r.warnings.length ? ' • ' + r.warnings.length + ' هشدار' : ''); status.className = 'pbstat ok'; previewPart(p.o, pv); }
    else { status.textContent = '✖ ' + r.errors.length + ' خطا'; status.className = 'pbstat bad'; pv.getContext('2d').clearRect(0, 0, 220, 130); }
    return r;
  }
  function register() {
    const p = parse(); if (p.err) { toast(p.err, 4000); return; } const r = registerPart(p.o); showIssues(r);
    if (!r.ok) { status.textContent = '✖ ثبت نشد — ' + r.errors.length + ' خطا'; status.className = 'pbstat bad'; return; }
    toast((r.replaced ? 'قطعه به‌روز شد: ' : 'قطعه ثبت شد: ') + r.type + ' — در پالت، گروه «سفارشی»'); refreshList(); validate();
  }
  function test() {
    const p = parse(); if (p.err) { toast(p.err, 4000); return; } const r = testPart(p.o); out.textContent = '';
    if (!r.validation.ok) { showIssues(r.validation); return; } if (!r.tests.length) { out.append(h('div', { class: 'pbwarn' }, r.note || 'تستی تعریف نشده')); return; }
    for (const t of r.tests) { out.append(h('div', { class: t.pass ? 'pbok' : 'pberr' }, (t.pass ? '✔ ' : '✖ ') + t.name + (t.errors.length ? ' — ' + t.errors.join(' | ') : ''))); t.checks.forEach(c => out.append(h('div', { class: 'muted pbsub' }, 't=' + (+c.t).toFixed(4) + ' s → ' + (typeof c.got === 'number' ? (+c.got).toPrecision(5) : String(c.got)) + (c.pass ? ' ✔' : ' ✖')))); }
    status.textContent = r.ok ? '✔ همه‌ی تست‌ها پاس شد' : '✖ تست ناموفق'; status.className = 'pbstat ' + (r.ok ? 'ok' : 'bad'); refreshList();
  }
  function refreshList() {
    list.textContent = ''; const items = Array.from(PARTS.values());
    if (!items.length) list.append(h('div', { class: 'muted' }, 'هنوز قطعه‌ای ثبت نشده. یک الگو انتخاب کنید یا JSON بنویسید.'));
    items.forEach(p => { const used = S.comps.some(c => c.type === p.part.type);
      list.append(h('div', { class: 'pbitem' }, h('b', null, p.part.label), h('span', { class: 'muted' }, ' ' + p.part.type),
        h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: () => { ta.value = JSON.stringify(p.raw, null, 2); validate(); } }, 'ویرایش'), h('button', { class: 'btn sm', onclick: () => { $('#modal').classList.remove('on'); armType(p.part.type); } }, 'روی بوم'),
          h('button', { class: 'btn sm', title: used ? 'در مدار استفاده شده' : '', onclick: () => { if (used) { toast('این قطعه در مدار فعلی استفاده شده؛ اول آن را حذف کنید', 4000); return; } unregisterPart(p.part.type); refreshList(); } }, 'حذف')))); });
  }
  sel.addEventListener('change', () => { const t = PART_TEMPLATES.find(x => x.id === sel.value); if (t) { ta.value = JSON.stringify(t.part, null, 2); validate(); } sel.value = ''; });
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(validate, 350); });
  const fileIn = h('input', { type: 'file', accept: '.json,.cir,.sp,.lib,.txt,.net', style: 'display:none', onchange: async e => { const f = e.target.files[0]; if (!f) return; const txt = await f.text(); if (/^\s*\{/.test(txt)) { ta.value = txt; validate(); } else spiceDialog(txt); e.target.value = ''; } });
  function spiceDialog(text) {
    const area = h('textarea', { spellcheck: 'false', style: 'min-height:160px', placeholder: '.subckt NAME a b c …\\n…\\n.ends' }); area.value = text || '';
    const res = h('div', { class: 'pbout' });
    const run = () => { res.textContent = ''; const r = spiceImport(area.value, {}); if (!r.parts.length) { res.append(h('div', { class: 'pberr' }, 'هیچ .subckt یا .model قابل‌وارد یافت نشد')); } r.warnings.forEach(w => res.append(h('div', { class: 'pbwarn' }, w)));
      r.parts.forEach((p, i) => { const rr = r.results[i]; res.append(h('div', { class: 'pbitem' }, h('b', null, p.label), h('span', { class: rr.ok ? 'pbok' : 'pberr' }, rr.ok ? ' ✔ ' + p.type : ' ✖ ' + rr.errors.map(e => e.msg).join(' | ')),
        h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: () => { ta.value = JSON.stringify(p, null, 2); showPartBuilder(); setTimeout(() => { $('#pbText').value = JSON.stringify(p, null, 2); $('#pbText').dispatchEvent(new Event('input')); }, 30); } }, 'ویرایش'), h('button', { class: 'btn sm', onclick: () => { const q = registerPart(p); toast(q.ok ? 'ثبت شد: ' + p.type : 'ثبت نشد', 3000); } }, 'ثبت در پالت')))); }); };
    modal('واردکردن مدل SPICE', [h('p', { class: 'muted' }, 'متن .subckt / .model را بچسبانید (R C L V I D Q M E G B X پشتیبانی می‌شود). هر زیرمدار یک قطعه می‌شود.'), area, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: run }, 'تبدیل'), h('button', { class: 'btn', onclick: () => showPartBuilder() }, '← بازگشت به قطعه‌ساز')), res]);
    if (area.value) run();
  }
  const docBtn = h('button', { class: 'btn sm', onclick: () => modal('مستند فرمت قطعه (voltalab-part v1)', [h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: () => copy(PART_DOC) }, 'کپی مستند'), h('button', { class: 'btn sm', onclick: () => showPartBuilder() }, '← بازگشت')), h('pre', { class: 'pbdoc' }, PART_DOC)]) }, 'مستند');
  const patch = fn => { const p = parse(); if (p.err) { toast(p.err, 4000); return; } fn(p.o); ta.value = JSON.stringify(p.o, null, 2); validate(); };
  const PKGS = ['DIP8', 'DIP14', 'DIP16', 'DIP20', 'DIP28', 'DIP40', 'SOIC8', 'SOIC14', 'SOIC16', 'TSSOP20', 'SOT23-3', 'SOT23-5', 'SOT23-6', 'TO92', 'TO220', 'SIP8', 'TQFP32', 'TQFP44', 'TQFP48', 'QFN32', 'QFN48', 'AXIAL', 'MODULE'];
  const pkgSel = h('select', { class: 'btn', 'aria-label': 'پکیج' }, h('option', { value: '' }, 'پکیج واقعی…'), PKGS.map(v => h('option', { value: v }, v)));
  pkgSel.addEventListener('change', () => { const v = pkgSel.value; pkgSel.value = ''; if (!v) return; patch(o => { o.symbol = Object.assign(o.symbol || {}, { kind: 'package', package: v }); if (v !== 'MODULE') (o.pins || []).forEach((p, i) => { if (!Number.isInteger(p.num)) p.num = i + 1; }); }); });
  function parsePinTable(text) {
    const pins = [], used = new Set();
    for (const raw of String(text).split('\n')) {
      const line = raw.trim(); if (!line || /^(pin|no|#)/i.test(line) && !/^\d/.test(line)) continue; const t = line.split(/\t|,|;|\s+/).filter(Boolean); let num = null, name = null, rest = [];
      if (/^\d+$/.test(t[0])) { num = +t[0]; name = t[1]; rest = t.slice(2); } else if (/^\d+$/.test(t[1] || '')) { name = t[0]; num = +t[1]; rest = t.slice(2); } else continue; if (!name) continue;
      let n = name.replace(/['’]/g, '_').replace(/[\/\s‾¯~]/g, '_').replace(/[^A-Za-z0-9_+\-#]/g, '').slice(0, 12) || ('P' + num); let k = n, i = 2; while (used.has(k.toLowerCase())) k = n.slice(0, 11) + i++; used.add(k.toLowerCase()); n = k;
      const info = rest.join(' '), p = { num, n }; if (/gnd|ground|vss/i.test(name + ' ' + info)) { p.kind = 'gnd'; p.type = 'power'; } else if (/^(n\.?c\.?|nc|no connect)/i.test(info) || /^nc$/i.test(name)) { p.kind = 'nc'; p.type = 'nc'; } else if (/vcc|vdd|power|supply|avcc/i.test(name + ' ' + info)) { p.kind = 'pwr'; p.type = 'power'; } else if (/analog/i.test(info)) p.type = 'analog'; else if (/i\/o|io|bidir/i.test(info)) p.type = 'bidir'; else if (/\bout/i.test(info)) p.type = 'output'; else if (/\bin/i.test(info)) p.type = 'input';
      if (info) p.desc = info; pins.push(p);
    } return pins.sort((a, b) => a.num - b.num);
  }
  function pinTableDialog() {
    const area = h('textarea', { spellcheck: 'false', style: 'min-height:200px;direction:ltr;text-align:left', placeholder: '1  GND   Ground\n2  TRIG  Input  Trigger\n3  OUT   Output\n…   (شماره ، نام ، نوع/توضیح — با Tab یا کاما یا فاصله)' });
    const apply = () => { const pins = parsePinTable(area.value); if (!pins.length) { toast('هیچ ردیف معتبری پیدا نشد', 4000); return; } showPartBuilder(); setTimeout(() => { const ta2 = $('#pbText'); let o; try { o = JSON.parse(ta2.value); } catch (e) { o = { format: 'voltalab-part', version: 1, type: 'MY_PART', label: 'قطعه‌ی من', prefix: 'U' }; } o.pins = pins; o.symbol = Object.assign(o.symbol || {}, { kind: 'package', package: o.symbol && o.symbol.package ? o.symbol.package : (pins.length % 2 === 0 && pins.length <= 40 ? 'DIP' + pins.length : 'MODULE') }); if (o.symbol.package === 'MODULE') pins.forEach(p => { p.side = p.side || 'L'; delete p.num; }); ta2.value = JSON.stringify(o, null, 2); ta2.dispatchEvent(new Event('input')); toast(pins.length + ' پایه وارد شد', 3000); }, 40); };
    modal('وارد کردن جدول پایه‌ها (از دیتاشیت)', [h('p', { class: 'muted' }, 'جدول «Pin functions» دیتاشیت را بچسبانید. هر ردیف: شماره، نام پایه، (نوع/توضیح). نام‌ها خودکار به قالب مجاز تبدیل می‌شوند و GND/VCC/NC شناسایی می‌شوند.'), area, h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: apply }, 'ساخت پایه‌ها'), h('button', { class: 'btn', onclick: () => showPartBuilder() }, '← بازگشت'))]);
  }
  const body = h('div', { class: 'pb' },
    h('div', { class: 'pbside' }, h('b', null, 'قطعه‌های من'), list, h('div', { class: 'actions' }, sel, h('button', { class: 'btn sm', onclick: () => { ta.value = JSON.stringify({ format: 'voltalab-part', version: 1, type: 'MY_PART', label: 'قطعه‌ی من', prefix: 'U', pins: [{ n: 'IN', side: 'L' }, { n: 'OUT', side: 'R' }, { n: 'GND', side: 'B', kind: 'gnd' }], props: [], model: {} }, null, 2); validate(); } }, 'جدید')), h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: () => fileIn.click() }, 'باز کردن فایل'), h('button', { class: 'btn sm', onclick: () => spiceDialog('') }, 'واردکردن SPICE')), fileIn, h('div', { class: 'actions' }, pkgSel, h('button', { class: 'btn sm', title: 'ساخت پایه‌ها از جدول دیتاشیت', onclick: pinTableDialog }, 'جدول پایه‌ها')), h('div', { class: 'actions' }, docBtn, h('button', { class: 'btn sm', title: 'مستند + راهنمای دیتاشیت→قطعه + طرح JSON + فهرست انواع داخلی — برای دادن به هوش مصنوعی', onclick: () => copy(PART_DOC + '\n\n---\n' + PART_AI_GUIDE + '\n\n## JSON Schema\n```json\n' + JSON.stringify(PART_SCHEMA, null, 1) + '\n```\n\n## Built-in types for subckt children\n```json\n' + JSON.stringify(Object.fromEntries(Object.entries(catalog()).filter(([k, v]) => !v.custom && !MCU_TYPES.includes(k) && k !== 'PROBE').map(([k, v]) => [k, { pins: v.pins, props: v.props.map(p => p.key) }])), null, 0) + '\n```') }, 'کپی راهنما برای AI')), pv),
    h('div', { class: 'pbmain' }, ta, status, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => validate() }, 'اعتبارسنجی'), h('button', { class: 'btn', onclick: test }, '▶ اجرای تست‌ها'), h('button', { class: 'btn primary', onclick: register }, 'ثبت در پالت'),
      h('button', { class: 'btn', onclick: () => copy(ta.value) }, 'کپی JSON'), h('button', { class: 'btn', onclick: () => { const p = parse(); const blob = new Blob([ta.value], { type: 'application/json' }), a = h('a', { href: URL.createObjectURL(blob), download: ((p.o && p.o.type) || 'part') + '.json' }); document.body.append(a); a.click(); a.remove(); } }, 'دانلود')), out));
  modal('قطعه‌ساز — سازنده‌ی قطعه‌ی سفارشی (JSON)', body); refreshList();
  if (initial) { ta.value = typeof initial === 'string' ? initial : JSON.stringify(initial, null, 2); validate(); } else if (!ta.value) { ta.value = JSON.stringify(PART_TEMPLATES[0].part, null, 2); validate(); }
}
