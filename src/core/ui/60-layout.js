/* =====================================================================
   چیدمان: پنل‌های قابل جمع‌شدن (دسکتاپ) و صفحه‌های کشویی (موبایل)
   ===================================================================== */
const MQ = window.matchMedia('(max-width:900px)');
const isMob = () => MQ.matches;
function readPrefs() { try { return JSON.parse(localStorage.getItem('voltalab.ui') || '{}'); } catch (e) { return {}; } }
function savePrefs() { try { localStorage.setItem('voltalab.ui', JSON.stringify(ST.ui)); } catch (e) { } }
ST.ui = Object.assign({ pal: true, ins: true, dock: true, focus: false }, readPrefs());
function mkSheetBar(title) { return h('div', { class: 'sheetbar' }, h('b', null, title), h('button', { class: 'btn sm', 'aria-label': 'بستن', onclick: () => closeSheets() }, '✕')); }
function applyLayout() {
  const m = $('#main'), f = ST.ui.focus;
  m.classList.toggle('nopal', !ST.ui.pal || f); m.classList.toggle('noins', !ST.ui.ins || f);
  $('#dock').classList.toggle('min', !ST.ui.dock || f); $('#split').classList.toggle('hide', !ST.ui.dock || f);
  document.body.classList.toggle('focus', f);
  const pr = (id, v) => { const b = $(id); if (b) { b.setAttribute('aria-pressed', v); b.classList.toggle('on', v); } };
  pr('#vPal', ST.ui.pal && !f); pr('#vIns', ST.ui.ins && !f); pr('#vDock', ST.ui.dock && !f); pr('#vFocus', f);
  const dt = $('#dockToggle'); if (dt) dt.textContent = (ST.ui.dock && !f) ? '▾' : '▴'; ST.dirty = true;
}
function togglePanel(k) {
  if (k === 'focus') ST.ui.focus = !ST.ui.focus; else { ST.ui[k] = !ST.ui[k]; if (ST.ui[k]) ST.ui.focus = false; }
  savePrefs(); applyLayout(); setTimeout(() => { resizeCanvas(); }, 200);
}
const sheetEl = n => ({ pal: $('#palette'), insp: $('#inspector'), dock: $('#dock') })[n];
function openSheet(n) {
  ['pal', 'insp', 'dock'].forEach(k => sheetEl(k).classList.toggle('sheet-open', k === n));
  ST.sheet = n || null; $$('#mnav button').forEach(b => b.classList.toggle('on', b.dataset.sheet === n)); document.body.classList.toggle('sheet', !!n); updSelbar();
  if (n === 'dock') { ST.dirty = true; if (ST.tab === 'ana') requestAnimationFrame(drawAna); }
}
function closeSheets() { openSheet(null); }
function updSelbar() {
  const sb = $('#selbar'); if (!sb) return; const c = selComp(), w = ST.sel && ST.sel.kind === 'w';
  sb.classList.toggle('on', isMob() && !!(c || w) && !ST.sheet); if (c) $('#sbName').textContent = c.name + ' — ' + DEFS[c.type].label; else if (w) $('#sbName').textContent = 'سیم';
  $('#sbRot').style.display = c ? '' : 'none'; $('#sbDup').style.display = c ? '' : 'none'; $('#sbProps').style.display = c ? '' : 'none';
}
function layoutOnTab(p) {
  if (ST.silentTab) return;
  if (isMob()) { if (ST.sheet !== 'dock') openSheet('dock'); }
  else if (!ST.ui.dock || ST.ui.focus) { ST.ui.dock = true; ST.ui.focus = false; savePrefs(); applyLayout(); setTimeout(resizeCanvas, 200); }
}
function initLayout() {
  document.body.classList.toggle('mob', MQ.matches); applyLayout();
  MQ.addEventListener('change', () => { document.body.classList.toggle('mob', MQ.matches); closeSheets(); applyLayout(); setTimeout(resizeCanvas, 150); });
  $('#vPal').addEventListener('click', () => togglePanel('pal')); $('#vIns').addEventListener('click', () => togglePanel('ins')); $('#vDock').addEventListener('click', () => togglePanel('dock')); $('#vFocus').addEventListener('click', () => togglePanel('focus'));
  $('#dockToggle').addEventListener('click', () => togglePanel('dock')); $('#dockClose').addEventListener('click', closeSheets);
  $$('#mnav button').forEach(b => b.addEventListener('click', () => { const n = b.dataset.sheet; if (ST.sheet === n) closeSheets(); else openSheet(n); }));
  $('#bMenu').addEventListener('click', e => { const t = $('#top'), o = !t.classList.contains('open'); t.classList.toggle('open', o); e.currentTarget.setAttribute('aria-expanded', o); });
  const menuMode = () => getComputedStyle($('#bMenu')).display !== 'none';
  $('#top').addEventListener('click', e => { if (menuMode() && e.target.closest('.more') && e.target.closest('button') && !e.target.closest('#bMenu')) $('#top').classList.remove('open'); });
  $('#top').addEventListener('change', e => { if (menuMode() && e.target.closest('.more') && e.target.tagName === 'SELECT') $('#top').classList.remove('open'); });
  cv.addEventListener('pointerdown', () => { if (isMob() && ST.sheet) closeSheets(); }, true);
  cv.addEventListener('wheel', e => { if (ST.state === 'stopped') return; const { sx, sy } = evPos(e), w2 = toWorld(sx, sy), c2 = hitComp(w2.x, w2.y); if (c2 && c2.type === 'ENC') { (c2.encQ = c2.encQ || []).push(e.deltaY < 0 ? 1 : -1); e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true, passive: false });
  cv.addEventListener('pointermove', e => { if (!ST.joy) return; const { sx, sy } = evPos(e); joyMove(ST.joy, toWorld(sx, sy)); e.stopImmediatePropagation(); }, true);
  window.addEventListener('pointerup', () => { if (ST.joy) { ST.joy = null; if (typeof renderInspector === 'function') renderInspector(); } }, true);
  $('#sbProps').addEventListener('click', () => openSheet('insp')); $('#sbRot').addEventListener('click', rotateSel); $('#sbDup').addEventListener('click', dupSel); $('#sbDel').addEventListener('click', deleteSel);
  window.addEventListener('keydown', e => {
    const tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(); if (k === 'p') togglePanel('pal'); else if (k === 'i') togglePanel('ins'); else if (k === 'b') togglePanel('dock'); else if (k === 'f') togglePanel('focus');
  });
}
