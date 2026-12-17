function resolvePin(S, ref) {
  const m = String(ref).match(/^(.+?)\.([^.]+)$/); if (!m) return null;
  const c = S.comps.find(x => x.name === m[1]) || S.comps.find(x => x.name.toLowerCase() === m[1].toLowerCase()); if (!c) return null;
  const pins = DEFS[c.type].pins; let nm = normPin(m[2]).replace(/^gpio/, 'g');
  const cands = [nm], bd = DEFS[c.type].board; if (bd && bd.numPrefix) { const dg = nm.replace(/\D/g, ''); if (dg && /^(g|gp|gpio|d|p)?\d+$/.test(nm)) cands.push(bd.numPrefix + dg); }
  const nq = v => normPin(v).replace(/^gpio/, 'g');   // GPIO4 ≡ G4 هم برای نام پایه هم برای درخواست
  for (const cd of cands) { const i = pins.findIndex(p => nq(p.n) === cd || (p.alias && p.alias.some(a => nq(a) === cd))); if (i >= 0) return { c, i }; }
  if (/^\d+$/.test(nm) && +nm >= 1 && +nm <= pins.length && !MCU_TYPES.includes(c.type)) return { c, i: +nm - 1 };
  return null;
}
const pinKeyOf = (c, i) => { const p = pinWorld(c, i); return K(p.x, p.y); };

function defaultProps(type) { const o = {}; for (const p of DEFS[type].props) o[p.key] = p.def; return o; }
function rotXY(x, y, r) { switch (r & 3) { case 0: return [x, y]; case 1: return [-y, x]; case 2: return [-x, -y]; default: return [y, -x]; } }
function pinWorld(c, i) { const p = DEFS[c.type].pins[i]; const r = rotXY(p.x, p.y, c.rot); return { x: c.x + r[0], y: c.y + r[1] }; }
function pinByName(c, name) { const i = DEFS[c.type].pins.findIndex(p => p.n === name); return i < 0 ? null : pinWorld(c, i); }
const K = (x, y) => x + ',' + y;
function wireKeys(w) {
  const a = w.a, b = w.b, out = [];
  if (a.x === b.x) { const s = Math.sign(b.y - a.y) || 1; for (let y = a.y; ; y += s) { out.push(K(a.x, y)); if (y === b.y) break; } }
  else if (a.y === b.y) { const s = Math.sign(b.x - a.x) || 1; for (let x = a.x; ; x += s) { out.push(K(x, a.y)); if (x === b.x) break; } }
  else out.push(K(a.x, a.y), K(b.x, b.y));
  return out;
}

/* اتصال سیم‌ها: فقط در پایه‌ها و سرِ سیم‌ها (T-junction) ؛ عبور عمود دو سیم از وسط هم اتصال نمی‌دهد */
function wireConnKeys(S) {
  const attach = new Set(); for (const c of S.comps) for (let i = 0; i < DEFS[c.type].pins.length; i++) attach.add(pinKeyOf(c, i));
  const ws = S.wires.map(wireKeys); for (const ks of ws) { attach.add(ks[0]); attach.add(ks[ks.length - 1]); }
  return S.wires.map((w, wi) => ws[wi].map((k, i) => (i === 0 || i === ws[wi].length - 1 || attach.has(k)) ? k : k + '#' + w.id));
}
/* ---------------- ساخت مدل (نت‌لیست) ---------------- */
function topicMatch(filter, topic) {
  const f = filter.split('/'), t = topic.split('/');
  for (let i = 0; i < f.length; i++) { if (f[i] === '#') return true; if (i >= t.length) return false; if (f[i] !== '+' && f[i] !== t[i]) return false; }
  return f.length === t.length;
}
