/* ---------------- ویرایشگر کد ---------------- */
const codeEl = $('#code'), gutter = $('#gutter');
function mcuComps() { return S.comps.filter(c => MCU_TYPES.includes(c.type)); }
function refreshMcuList() {
  const list = mcuComps(), sel = $('#codeMcu'); sel.textContent = '';
  if (!list.length) { sel.append(h('option', { value: '' }, 'بردی در مدار نیست')); ST.codeId = null; }
  else { if (!list.some(c => c.id === ST.codeId)) ST.codeId = list[0].id; list.forEach(c => sel.append(h('option', { value: c.id, selected: c.id === ST.codeId }, c.name + ' — ' + DEFS[c.type].label))); }
  if (ST.tab === 'code') loadCode();
}
ST.codeFile = 'main';
function codeText(c) { if (!c) return ''; if (ST.codeFile === 'main' || !c.props.files || c.props.files[ST.codeFile] === undefined) { ST.codeFile = 'main'; return c.props.code; } return c.props.files[ST.codeFile]; }
function refreshFileSelect() {
  const c = compById(ST.codeId), sel = $('#codeFile'); sel.textContent = ''; if (!c) return; const lang = c.props.lang || 'cpp', mainName = lang === 'py' ? 'main.py' : lang === 'js' ? 'main.js' : 'main.ino';
  sel.append(h('option', { value: 'main' }, mainName + ' (اصلی)')); Object.keys(c.props.files || {}).sort().forEach(k => sel.append(h('option', { value: k }, k))); sel.value = ST.codeFile; $('#codeFileDel').disabled = ST.codeFile === 'main';
}
function loadCode() {
  const c = compById(ST.codeId); codeEl.disabled = !c; codeEl.value = c ? codeText(c) : ''; refreshFileSelect(); if (!c) { codeEl.value = '// ابتدا یک برد Arduino Uno یا ESP32 به مدار اضافه کنید (دکمه‌های بالا).'; }
  fillSamples(); const lg = $('#codeLang'); if (lg) { const LN = { cpp: 'C / C++ (Arduino)', py: 'MicroPython', js: 'JavaScript' }, allowed = (c && DEFS[c.type].board.langs) || ['cpp', 'py', 'js']; lg.textContent = ''; allowed.forEach(k => lg.append(h('option', { value: k }, LN[k]))); lg.value = (c && c.props.lang) || 'cpp'; lg.disabled = !c; } updGutter(); $('#codeMsg').textContent = ''; $('#codeMsg').className = '';
}
function updGutter() { const n = codeEl.value.split('\n').length; if (gutter.dataset.n != n) { gutter.dataset.n = n; gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); } gutter.scrollTop = codeEl.scrollTop; }
let codeT = 0;
codeEl.addEventListener('input', () => { const c = compById(ST.codeId); if (!c) return; if (ST.codeFile === 'main') c.props.code = codeEl.value; else { c.props.files = c.props.files || {}; c.props.files[ST.codeFile] = codeEl.value; } updGutter(); clearTimeout(codeT); codeT = setTimeout(() => { snapshot(); saveLocal(); }, 700); if (ST.sim) { $('#codeMsg').className = ''; $('#codeMsg').textContent = 'برای اعمال تغییرات، شبیه‌سازی را متوقف و دوباره اجرا کنید.'; } });
codeEl.addEventListener('scroll', () => { gutter.scrollTop = codeEl.scrollTop; });
codeEl.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = codeEl.selectionStart; codeEl.setRangeText('  ', s, codeEl.selectionEnd, 'end'); codeEl.dispatchEvent(new Event('input')); } });
$('#codeMcu').addEventListener('change', e => { ST.codeId = +e.target.value; loadCode(); });
function fillSamples() { const c = compById(ST.codeId), lang = (c && c.props.lang) || 'cpp', sel = $('#codeEx'); sel.textContent = ''; sel.append(h('option', { value: '' }, 'بارگذاری نمونه کد…'), ...SKETCH_LIST.filter(x => x[2] === lang).map(([k, l]) => h('option', { value: k }, l))); }
$('#codeEx').addEventListener('change', e => { const c = compById(ST.codeId); if (!c || !e.target.value) return; c.props.code = SK[e.target.value]; e.target.value = ''; loadCode(); snapshot(); saveLocal(); });
$('#codeChk').addEventListener('click', () => {
  const c = compById(ST.codeId), m = $('#codeMsg'); if (!c) { m.className = 'err'; m.textContent = 'بردی انتخاب نشده است.'; return; }
  const e = new Mcu(c).compile(c.props.code, c.props.lang); m.className = e ? 'err' : 'ok'; m.textContent = e ? e : 'کد بدون خطا کامپایل شد ✓';
});
function addBoard(type) { const b = fitBounds(); const c = addComp(type, b.x1 + 12, b.y0 + 8, 0); ST.sel = { kind: 'c', id: c.id }; ST.codeId = c.id; edited(true); renderInspector(); fitView(); showTab('code'); }
function fitBounds() { let x0 = 0, y0 = 6, x1 = 4; for (const c of S.comps) { const b = compBBox(c); x1 = Math.max(x1, Math.ceil(b.x1 / G)); y0 = Math.min(y0, Math.floor(b.y0 / G)); } return { x0, y0: Math.max(y0 + 8, 14), x1 }; }
function refreshBoardSelect() { const sel = $('#codeAdd'); sel.textContent = ''; sel.append(h('option', { value: '' }, '+ افزودن برد…')); Object.values(DEFS).filter(d => d.board).forEach(d => sel.append(h('option', { value: d.type }, d.label))); }
$('#codeAdd').addEventListener('change', e => { if (e.target.value) addBoard(e.target.value); e.target.value = ''; });
refreshBoardSelect();

/* ---- چندفایلی و وارد کردن کد ---- */
$('#codeFile').addEventListener('change', e => { ST.codeFile = e.target.value; loadCode(); });
$('#codeFileAdd').addEventListener('click', () => {
  const c = compById(ST.codeId); if (!c) return; const name = (prompt('نام فایل (مثلاً motor.h یا util.cpp):') || '').trim(); if (!name) return;
  if (!/^[\w.\-]{1,40}$/.test(name)) { toast('نام فایل نامعتبر است'); return; } c.props.files = c.props.files || {}; if (c.props.files[name] === undefined) c.props.files[name] = '// ' + name + '\n'; ST.codeFile = name; loadCode(); snapshot(); saveLocal();
});
$('#codeFileDel').addEventListener('click', () => { const c = compById(ST.codeId); if (!c || ST.codeFile === 'main') return; if (!confirm('فایل ' + ST.codeFile + ' حذف شود؟')) return; delete c.props.files[ST.codeFile]; if (!Object.keys(c.props.files).length) delete c.props.files; ST.codeFile = 'main'; loadCode(); snapshot(); saveLocal(); });
$('#codeImport').addEventListener('click', () => { if (!compById(ST.codeId)) { toast('اول یک برد انتخاب/اضافه کنید'); return; } $('#codeFileInput').click(); });
$('#codeFileInput').addEventListener('change', async e => { const c = compById(ST.codeId); if (!c) return; const fl = [...e.target.files]; e.target.value = ''; if (fl.length) toast(importCodeFiles(c, await Promise.all(fl.map(async f => ({ name: f.name, text: await f.text() })))), 5000); });
function importCodeFiles(c, files) {
  const lang = n => /\.py$/i.test(n) ? 'py' : /\.js$/i.test(n) ? 'js' : 'cpp', isEntry = f => /\bvoid\s+setup\s*\(|\bint\s+main\s*\(|^\s*(import|from)\s+machine/m.test(f.text), codeLike = f => /\.(ino|c|cpp|py|js)$/i.test(f.name);
  const entry = files.find(f => codeLike(f) && isEntry(f)) || files.find(f => /\.ino$|\.py$|\.js$/i.test(f.name)), allowed = DEFS[c.type].board.langs, notes = [];
  if (entry) { const lg = lang(entry.name); if (!allowed.includes(lg)) return 'این برد از زبان ' + lg + ' پشتیبانی نمی‌کند'; c.props.code = entry.text; c.props.lang = lg; notes.push(entry.name + ' ← کد اصلی (' + lg + ')'); }
  c.props.files = c.props.files || {}; for (const f of files) if (f !== entry) { c.props.files[f.name] = f.text; notes.push(f.name + ' ← فایل کمکی'); }
  if (!Object.keys(c.props.files).length) delete c.props.files; ST.codeFile = 'main'; loadCode(); snapshot(); saveLocal(); return 'وارد شد: ' + notes.join(' ، ');
}

/* ---- گزارش سازگاری با برد واقعی ---- */
function showCompat() {
  const rep = compatReport(S); if (!rep.length) { toast('برد دارای کدی در پروژه نیست'); return; }
  const ICON = { error: '⛔', warn: '⚠', info: 'ℹ' }, COLOR = { error: 'var(--hot,#d33)', warn: '#c80', info: 'var(--muted,#667)' }, rows = [];
  for (const r of rep) { rows.push(h('h4', null, r.ref + ' — ' + r.board)); if (!r.findings.length) rows.push(h('p', { style: 'color:var(--ok,#2a7)' }, '✔ مشکلی پیدا نشد (بر اساس بررسی ایستا؛ جایگزین کامپایل روی ابزار رسمی نیست).')); for (const f of r.findings) rows.push(h('div', { style: 'margin:6px 0;padding:6px 8px;border-inline-start:3px solid ' + COLOR[f.level] }, h('div', null, ICON[f.level] + ' ' + (f.line ? 'خط ' + f.line + ': ' : '') + f.msg), f.fix ? h('div', { class: 'muted', style: 'font-size:12px' }, '← ' + f.fix) : null)); }
  modal('سازگاری کد با برد واقعی', [h('p', { class: 'muted' }, 'کد در شبیه‌ساز اجرا می‌شود، ولی ممکن است روی کامپایلر یا برد واقعی خطا بدهد. این بررسی ایستا موارد شناخته‌شده را نشان می‌دهد؛ تأیید نهایی با کامپایل واقعی (Arduino IDE / PlatformIO / CubeIDE) است.'), ...rows]);
}
$('#codeCompat').addEventListener('click', showCompat);
