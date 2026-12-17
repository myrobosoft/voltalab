/* ---------------- پروژه‌ها ---------------- */
function readProjects() { try { return JSON.parse(localStorage.getItem('voltalab.projects') || '{}'); } catch (e) { return {}; } }
function writeProjects(o) { try { localStorage.setItem('voltalab.projects', JSON.stringify(o)); return true; } catch (e) { toast('ذخیره‌ی محلی ممکن نیست'); return false; } }
function tryDownload(name, text) {
  try { const blob = new Blob([text], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; } catch (e) { return false; }
}
function importText(txt, route = true) {
  const n = normalizeProject(txt); markImportedCode(n); if (route && n.links.length) { const r = autoRoute(n); toast('وارد شد — ' + r.routed + ' اتصال مسیریابی شد' + (r.failed ? '، ' + r.failed + ' پیوند مجازی ماند' : '')); } else toast('مدار وارد شد');
  setCircuit(n); snapshot(); saveLocal(); fitView(); const m = mcuComps()[0]; if (m) { ST.codeId = m.id; refreshMcuList(); }
  if (n.meta.scope && n.meta.scope.tdiv) $('#scT').value = String(n.meta.scope.tdiv);
}
function showProjects() {
  const name = h('input', { type: 'text', placeholder: 'نام پروژه', value: S.meta.name || '', style: 'padding:6px 9px;border:1px solid var(--line);border-radius:6px;background:var(--panel2);min-width:200px' });
  const listBox = h('div');
  const render = () => {
    listBox.textContent = ''; const all = readProjects(), keys = Object.keys(all).sort((a, b) => (all[b].t || 0) - (all[a].t || 0));
    if (!keys.length) listBox.append(h('p', { class: 'muted' }, 'هنوز پروژه‌ای ذخیره نشده است.'));
    for (const k of keys) listBox.append(h('div', { class: 'row', style: 'padding:5px 0;border-bottom:1px solid var(--line)' }, h('span', null, k, h('span', { class: 'muted' }, '  ' + new Date(all[k].t || 0).toLocaleString('fa-IR'))),
      h('span', null, h('button', { class: 'btn sm', onclick: () => { try { importText(all[k].json, false); $('#modal').classList.remove('on'); } catch (e) { toast('بازکردن ناموفق: ' + e.message); } } }, 'باز کردن'), ' ',
        h('button', { class: 'btn sm', onclick: () => { if (confirm('حذف «' + k + '»؟')) { delete all[k]; writeProjects(all); render(); } } }, 'حذف'))));
  };
  const file = h('input', { type: 'file', accept: '.json,application/json', onchange: e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { importText(String(rd.result)); $('#modal').classList.remove('on'); } catch (er) { toast('فایل نامعتبر: ' + er.message); } }; rd.readAsText(f); } });
  modal('پروژه‌ها', [
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { if (S.comps.length && !confirm('مدار فعلی پاک شود؟')) return; setCircuit(newCircuit()); snapshot(); saveLocal(); $('#modal').classList.remove('on'); } }, '＋ پروژه‌ی جدید'),
      h('button', { class: 'btn', onclick: () => { $('#modal').classList.remove('on'); $('#selEx').focus(); toast('از منوی «مدارهای نمونه» یک الگو انتخاب کنید'); } }, 'شروع از نمونه')),
    h('h4', null, 'ذخیره در مرورگر'), h('div', { class: 'actions' }, name, h('button', { class: 'btn', onclick: () => { const nm = name.value.trim() || ('پروژه ' + new Date().toLocaleTimeString('fa-IR')); S.meta.name = nm; const all = readProjects(); all[nm] = { t: Date.now(), json: serial() }; if (writeProjects(all)) { toast('«' + nm + '» ذخیره شد'); render(); } } }, 'ذخیره')),
    listBox, h('h4', null, 'فایل JSON'), h('div', { class: 'actions' }, file, h('button', { class: 'btn', onclick: () => { const nm = (S.meta.name || 'voltalab-project').replace(/[^\w\u0600-\u06FF-]+/g, '_') + '.json'; if (tryDownload(nm, JSON.stringify((syncSettings(), exportProject(S)), null, 2))) toast('دانلود آغاز شد (اگر در صفحه‌ی منتشرشده کار نکرد، از «JSON / AI» کپی کنید)'); } }, 'دانلود JSON'))]);
  render();
}
$('#bIO').addEventListener('click', showProjects);
