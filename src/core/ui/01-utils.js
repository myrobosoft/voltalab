/* ---------------- ابزارهای عمومی ---------------- */
let toastT = 0;
function toast(msg, ms = 2800) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function compById(id) { return S.comps.find(c => c.id === id); }
function selComp() { return ST.sel && ST.sel.kind === 'c' ? compById(ST.sel.id) : null; }
const snapG = v => Math.round(v / G);
function compBBox(c) {
  const bb = DEFS[c.type].bb; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of [[bb[0], bb[1]], [bb[2], bb[1]], [bb[0], bb[3]], [bb[2], bb[3]]]) { const r = rotXY(x * G, y * G, c.rot); x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[0]); y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[1]); }
  return { x0: c.x * G + x0, y0: c.y * G + y0, x1: c.x * G + x1, y1: c.y * G + y1 };
}
