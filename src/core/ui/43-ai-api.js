/* ---------------- JSON / هوش مصنوعی ---------------- */
function runAllTests() { return runTests(S); }
function showAI() {
  const ta = h('textarea', { 'aria-label': 'JSON پروژه', spellcheck: 'false' }); ta.value = JSON.stringify((syncSettings(), exportProject(S)), null, 2);
  const res = h('div', { class: 'muted' }, 'نتیجه‌ی تست‌ها این‌جا نمایش داده می‌شود.');
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); } catch (e) { const t = h('textarea'); t.value = txt; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } toast('کپی شد'); };
  modal('JSON ، API و تست برای هوش مصنوعی', [
    h('p', { class: 'muted' }, 'مدار به‌صورت JSON نسخه‌ی ۲ صادر می‌شود. هوش مصنوعی می‌تواند بدون مختصات فقط با «links» یا «nets» مدار بنویسد؛ چیدمان و مسیریابی خودکار انجام می‌شود. تست‌ها (tests) قابل اجرا هستند.'),
    ta,
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => copy(ta.value) }, 'کپی JSON'),
      h('button', { class: 'btn', onclick: () => { try { importText(ta.value); $('#modal').classList.remove('on'); } catch (e) { toast('JSON نامعتبر: ' + e.message, 5000); } } }, 'بارگذاری از متن (با مسیریابی)'),
      h('button', { class: 'btn', onclick: () => copy(JSON.stringify(catalog(), null, 1)) }, 'کپی فهرست قطعات (catalog)'),
      h('button', { class: 'btn', title: 'راهنمای کامل طراحی/ویرایش/تست پروژه + کاتالوگ + جدول بردها + پروژه‌ی فعلی', onclick: () => copy(aiGuide(S)) }, 'کپی راهنمای کامل برای AI'),
      h('button', { class: 'btn', onclick: () => copy(FORMAT_DOC) }, 'کپی توضیح فرمت'),
      h('button', { class: 'btn', onclick: () => { try { copy(exportSpice(S)); } catch (e) { toast('خروجی SPICE ناموفق: ' + e.message); } } }, 'کپی نت‌لیست SPICE'),
      h('button', { class: 'btn', onclick: () => { const r = runAllTests(); res.textContent = ''; if (!r.length) res.append('این پروژه تستی ندارد. بخش "tests" را به JSON اضافه کنید.'); r.forEach(t => res.append(h('div', { style: 'padding:3px 0;color:' + (t.pass ? 'var(--ok)' : 'var(--hot)') }, (t.pass ? '✔ ' : '✘ ') + t.name + (t.pass ? '' : ' — ' + JSON.stringify((t.errors || []).concat(t.checks.filter(c => !c.pass).map(c => ({ t: c.t, got: c.got, expect: c.expect })))).slice(0, 220))))); } }, '▶ اجرای تست‌ها'),
      h('button', { class: 'btn', onclick: () => { const rep = runProject(normalizeProject((syncSettings(), exportProject(S))), { time: 1 }); res.textContent = ''; res.append(h('pre', { style: 'direction:ltr;text-align:left;white-space:pre-wrap;font:11px var(--mono);max-height:220px;overflow:auto' }, JSON.stringify(rep, (k, v) => typeof v === 'number' ? +v.toPrecision(6) : (k === 'check' ? undefined : v), 1))); } }, 'اجرای ۱ ثانیه‌ای و گزارش')),
    res,
    h('h4', null, 'API در کنسول مرورگر'), h('pre', { style: 'direction:ltr;text-align:left;font:11px/1.6 var(--mono);white-space:pre-wrap;background:var(--panel2);padding:8px;border-radius:6px' },
      'VoltaLab.catalog()            // انواع قطعه، پایه‌ها، ویژگی‌ها\nVoltaLab.export()             // شیء پروژه (JSON v2)\nVoltaLab.import(json|string)  // بارگذاری + چیدمان + مسیریابی\nVoltaLab.run({time:1})        // اجرای بدون رابط → گزارش گره‌ها/پراب/سریال/LCD/سروو\nVoltaLab.test()               // اجرای tests داخل پروژه\nVoltaLab.setProp("R1","value","470")\nVoltaLab.setCode("UNO1", code, "cpp"|"py"|"js")\nVoltaLab.autoRoute()          // پیوندها → سیم'),
    h('p', { class: 'muted' }, 'در Node: فایل voltalab-cli.js ← node voltalab-cli.js project.json --run 1 --test')]);
}
$('#bJSON').addEventListener('click', showAI);
$('#bLib').addEventListener('click', showLibs);
$('#bRoute').addEventListener('click', () => { if (!S.links.length) { toast('پیوند مجازی‌ای برای مسیریابی نیست'); return; } if (ST.sim) stopSim(true); const r = autoRoute(S); edited(true); toast(r.routed + ' اتصال مسیریابی شد' + (r.failed ? '، ' + r.failed + ' مورد ناموفق (به‌صورت پیوند مجازی ماند)' : '')); ST.dirty = true; });
$('#codeLang').addEventListener('change', e => { const c = compById(ST.codeId); if (!c) return; c.props.lang = e.target.value; edited(false); fillSamples(); $('#codeMsg').className = ''; $('#codeMsg').textContent = 'زبان برنامه عوض شد؛ نمونه‌ی مناسب را از منو بارگذاری کنید.'; });

window.VoltaLab = {
  version: 2, formatDoc: FORMAT_DOC,
  catalog: () => catalog(),
  plugins: () => listPlugins(), checkCompat: () => compatReport(S), aiGuide: () => aiGuide(S), projectGuide: () => PROJECT_GUIDE,
  export: () => (syncSettings(), exportProject(S)),
  import(o, opts) { const n = normalizeProject(o); const r = (opts && opts.route === false) ? null : autoRoute(n); setCircuit(n); snapshot(); saveLocal(); fitView(); return { components: n.comps.length, wires: n.wires.length, unroutedLinks: n.links.length, route: r }; },
  run(opt) { return runProject(normalizeProject((syncSettings(), exportProject(S))), opt); },
  test() { return runTests(S); },
  setProp(ref, key, val) { const c = S.comps.find(x => x.name === ref); if (!c) throw new Error('ref نامعتبر: ' + ref); c.props[key] = val; edited(false); renderInspector(); return true; },
  setCode(ref, code, lang) { const c = S.comps.find(x => x.name === ref); if (!c || c.props.code === undefined) throw new Error('برد نامعتبر: ' + ref); c.props.code = code; if (lang) c.props.lang = lang; edited(false); refreshMcuList(); return true; },
  autoRoute() { const r = autoRoute(S); edited(true); return r; },
  noise(opt) { return noiseSweep(S, opt); }, fft(opt) { return spectrumRun(S, opt); }, paramSweep(opt) { return paramSweep(S, opt); }, monteCarlo(opt) { return monteCarlo(S, opt); }, ac(opt) { return acSweep(S, opt); }, dcSweep(opt) { return dcSweep(S, opt); }, spice() { return exportSpice(S); },
  netlist() { const m = buildModel(S); const nets = {}; for (const c of S.comps) DEFS[c.type].pins.forEach((p, i) => { const n = m.keyNode.get(pinKeyOf(c, i)); const nm = n === -1 ? 'GND' : n >= 0 ? m.names[n] : null; if (nm) (nets[nm] = nets[nm] || []).push(c.name + '.' + p.n); }); return nets; }
};
/* خطای ساختاریافته برای API (هوش مصنوعی/اسکریپت): به‌جای استثنا → { ok:false, error:{ code, message, hint } } ؛ موفقیت: ok:true (به نتیجه‌های شیء‌مانند اضافه می‌شود) */
const API_ERRORS = [[/is not valid JSON|Unexpected token|Unexpected end of JSON/, 'bad_json', 'The project text is not valid JSON'], [/نوع قطعه نامعتبر/, 'unknown_type', 'Unknown component type — see VoltaLab.catalog() for valid types'], [/نام \(ref\) تکراری/, 'duplicate_ref', 'Two components share the same ref'], [/پایه‌ی نامعتبر در پیوند/, 'bad_link', 'A link names a ref or pin that does not exist — check catalog() pin names'], [/ref (نامعتبر|ناشناخته|یافت نشد)|ref \?+|ref ناموجود/, 'unknown_ref', 'No component has this ref'], [/فرمت|format/i, 'bad_format', 'Not a VoltaLab project (format "voltalab")']];
function apiErr(e) { const m = String((e && e.message) || e), hit = API_ERRORS.find(x => x[0].test(m)); return { ok: false, error: { code: hit ? hit[1] : 'error', message: m, hint: hit ? hit[2] : '' } }; }
for (const k of ['import', 'run', 'setProp', 'setCode', 'autoRoute', 'ac', 'fft', 'noise', 'paramSweep', 'monteCarlo', 'dcSweep', 'spice', 'netlist', 'test']) { const f = window.VoltaLab[k]; if (typeof f !== 'function') continue; window.VoltaLab[k] = (...a) => { try { const r = f.apply(window.VoltaLab, a); return (r && typeof r === 'object' && !Array.isArray(r) && r.ok === undefined) ? Object.assign({ ok: true }, r) : r; } catch (e) { return apiErr(e); } }; }
Object.assign(window.VoltaLab, PLUGIN_API);   // متدهای افزونه‌هایی که پیش‌تر ثبت شده‌اند
