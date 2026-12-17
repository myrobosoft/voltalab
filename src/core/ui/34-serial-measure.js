/* ---------------- سریال و جدول اندازه‌گیری ---------------- */
function pumpSerial() {
  if (!ST.sim) return; const pre = $('#serial'); let add = false;
  for (const m of ST.sim.mcus) {
    if (m.out) { const t = m.out; m.out = ''; if (ST.sim.mcus.length > 1 && /\S/.test(t)) pre.append(h('span', { class: 'muted' }, '[' + m.c.name + '] ')); pre.append(m.errFlag && t.includes('[خطای') ? h('span', { class: 'e' }, t) : document.createTextNode(t)); add = true; }
    if (m.errFlag && !ST.errShown.has(m)) { ST.errShown.add(m); toast('خطا در برنامه‌ی ' + m.c.name + ': ' + m.err, 5000); showTab('serial'); }
  }
  if (add) { while (pre.childNodes.length > 400) pre.removeChild(pre.firstChild); pre.scrollTop = pre.scrollHeight; }
}
$('#serialClr').addEventListener('click', () => { $('#serial').textContent = ''; });
function sendSerial() { const i = $('#serialTx'), t = i.value; if (!ST.sim) { toast('ابتدا شبیه‌سازی را اجرا کنید'); return; } ST.sim.mcus.forEach(m => m.rx += t + '\n'); $('#serial').append(h('span', { class: 'muted' }, '» ' + t + '\n')); i.value = ''; }
$('#serialSend').addEventListener('click', sendSerial); $('#serialTx').addEventListener('keydown', e => { if (e.key === 'Enter') sendSerial(); });
function updMeasure() {
  const box = $('#measure'), sim = ST.sim; box.textContent = '';
  if (!sim) { box.append(h('div', { class: 'muted' }, 'پس از اجرای شبیه‌سازی، ولتاژ گره‌ها و جریان قطعات این‌جا نمایش داده می‌شود.')); return; }
  const t1 = h('table', { class: 't' }, h('tr', null, h('th', null, 'گره'), h('th', null, 'ولتاژ')));
  for (let i = 0; i < sim.N; i++) t1.append(h('tr', null, h('td', null, sim.mod.names[i]), h('td', null, fmtEng(sim.x[i], 'V'))));
  const t2 = h('table', { class: 't' }, h('tr', null, h('th', null, 'قطعه'), h('th', null, 'V'), h('th', null, 'I'), h('th', null, 'P')));
  for (const e of sim.els) { if (!e.c || e.a === undefined || e.k === 'PIN') continue; const v = sim.V(e.a) - sim.V(e.b), i = sim.elemI(e); t2.append(h('tr', null, h('td', { class: 'n' }, e.c.name), h('td', null, fmtEng(v, 'V')), h('td', null, fmtEng(i, 'A')), h('td', null, fmtEng(v * i, 'W')))); }
  box.append(h('div', null, h('h4', null, 'ولتاژ گره‌ها'), t1), h('div', null, h('h4', null, 'قطعات دوپایه'), t2));
}
