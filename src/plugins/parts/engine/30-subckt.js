/* ---------------- C) بسط زیرمدار ---------------- */
function childPinIndex(def, name) { const nn = normPin(name); let i = def.pins.findIndex(p => normPin(p.n) === nn); if (i < 0 && /^\d+$/.test(String(name)) && +name >= 1 && +name <= def.pins.length) i = +name - 1; return i; }
function resolveChildProp(v, vars) {
  if (typeof v !== 'string') return v;
  if (v[0] === '=') { const r = exprCompile(v.slice(1), { vars: new Set(Object.keys(vars.num)) }); if (!r.ok) return v; const val = r.fn({ P: vars.num, S: {}, t: 0, dt: 0, temp: 27, vt: .02585, vdd: 5, V: () => 0, In: () => 0, Conn: () => 1, Same: () => 0, Edge: () => 0 }); return String(+(+val).toPrecision(10)); }
  return v.replace(/\{(\w+)\}/g, (m, k) => vars.raw[k] !== undefined ? String(vars.raw[k]) : m);
}
function expandOne(c, comps, links, counter) {
  const d = DEFS[c.type], part = d.part, vars = { num: partNumProps(c, part), raw: c.props }, base = c.name, rep = {}; let gndName = null;
  const parentPin = net => part.pins.find(p => p.n === net || normPin(p.n) === normPin(net));
  for (const cc of part.model.subckt.components) {
    const cd = DEFS[cc.type]; if (!cd) continue; const k = counter.k++;
    const props = Object.assign(defaultProps(cc.type), {}); for (const [pk, pv] of Object.entries(cc.props || {})) props[pk] = resolveChildProp(pv, vars);
    const ch = { id: c.id + '~' + cc.ref, type: cc.type, x: 200000 + k * 40, y: 200000, rot: 0, name: base + '~' + cc.ref, props, _sub: true, _parent: c.id };
    comps.push(ch);
    for (const [pn, net] of Object.entries(cc.pins)) {
      const idx = childPinIndex(cd, pn); if (idx < 0) continue; const me = ch.name + '.' + cd.pins[idx].n, pp = parentPin(net);
      if (pp) links.push([me, base + '.' + pp.n]);
      else if (net === '0' || /^gnd$/i.test(net)) { if (!gndName) { gndName = base + '~gnd'; comps.push({ id: c.id + '~gnd', type: 'GND', x: 200000 + (counter.k++) * 40, y: 200010, rot: 0, name: gndName, props: {}, _sub: true, _parent: c.id }); } links.push([me, gndName + '.GND']); }
      else if (rep[net] === undefined) rep[net] = me; else links.push([rep[net], me]);
    }
  }
}
function expandParts(S) {
  if (!S.comps.some(c => DEFS[c.type] && DEFS[c.type].custom)) return S;
  const done = new Set(), comps = S.comps.slice(), links = (S.links || []).slice(), counter = { k: 0 }; let changed = false;
  for (let pass = 0; pass < 6; pass++) {
    const todo = comps.filter(c => !done.has(c.id) && DEFS[c.type] && DEFS[c.type].custom && DEFS[c.type].part.model.subckt);
    if (!todo.length) break; changed = true; for (const c of todo) { done.add(c.id); expandOne(c, comps, links, counter); }
  }
  return changed ? Object.assign({}, S, { comps, links }) : S;
}
