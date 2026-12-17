/* ---------------- پالت ---------------- */
const GROUPS = [['mcu', 'میکروکنترلرها'], ['periph', 'ماژول‌ها و حسگرها'], ['src', 'منابع و زمین'], ['passive', 'قطعات غیرفعال'], ['semi', 'نیمه‌هادی‌ها'], ['logic', 'منطق و IC'], ['load', 'بارها و محرک‌ها'], ['ctl', 'کلید و ورودی'], ['tool', 'ابزار اندازه‌گیری']];
function buildPalette(filter = '') {
  const pal = $('#palette'); const q = filter.trim().toLowerCase(); let search = $('#palSearch');
  if (!search) { search = h('input', { type: 'search', id: 'palSearch', placeholder: 'جستجوی قطعه…', 'aria-label': 'جستجوی قطعه', oninput: e => buildPalette(e.target.value) }); }
  pal.textContent = ''; pal.append(mkSheetBar('قطعات'), search);
  for (const [gk, gt] of GROUPS) {
    const items = Object.values(DEFS).filter(d => d.group === gk && (!q || (d.label + ' ' + d.type).toLowerCase().includes(q))); if (!items.length) continue;
    pal.append(h('div', { class: 'pg' }, gt));
    pal.append(h('div', { class: 'pitems' }, items.map(d => {
      const cvs = h('canvas', { width: 128, height: 80, 'data-t': d.type });
      return h('div', { class: 'pi' + (ST.armed === d.type ? ' armed' : ''), draggable: 'true', role: 'button', tabindex: '0', title: d.label, 'data-t': d.type,
        ondragstart: e => { e.dataTransfer.setData('text/plain', d.type); }, onclick: () => armType(d.type), onkeydown: e => { if (e.key === 'Enter') armType(d.type); } }, cvs, h('span', null, d.label));
    })));
  }
  renderIcons(); if (typeof refreshBoardSelect === 'function') refreshBoardSelect();
}
function armType(t) { ST.armed = ST.armed === t ? null : t; ST.armedRot = 0; if (ST.armed && typeof isMob === 'function' && isMob()) closeSheets(); if (ST.armed) setTool('select'); markArmed(); updHint(); ST.dirty = true; }
function markArmed() { $$('.pi').forEach(p => p.classList.toggle('armed', p.dataset.t === ST.armed)); }
