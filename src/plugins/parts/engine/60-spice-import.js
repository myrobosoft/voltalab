/* ---------------- E) واردکردن SPICE ---------------- */
function spiceNum(str) {
  const m = String(str).trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|mil|f|p|n|u|m|k|g|t)?[a-z]*$/i); if (!m) return null;
  const mult = { meg: 1e6, mil: 25.4e-6, f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, m: 1e-3, k: 1e3, g: 1e9, t: 1e12 }; return parseFloat(m[1]) * (m[2] ? mult[m[2].toLowerCase()] : 1);
}
function spiceTokens(line) {
  const s = line.replace(/\s*=\s*/g, '='), out = []; let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    let j = i, depth = 0, q = null; while (j < s.length) { const ch = s[j]; if (q) { if (ch === q) q = null; } else if (ch === "'") q = "'"; else if (ch === '{') depth++; else if (ch === '}') depth--; else if (/\s/.test(ch) && depth <= 0) break; j++; }
    out.push(s.slice(i, j)); i = j;
  } return out;
}
const spiceSafe = (n, pre) => { let s = String(n).replace(/[^A-Za-z0-9_]/g, '_'); if (!/^[A-Za-z]/.test(s)) s = (pre || 'n') + s; return s; };
function spiceImport(text, opts) {
  opts = opts || {}; const warnings = [], parts = [], W = m => { if (!warnings.includes(m)) warnings.push(m); };
  const raw = String(text).replace(/\r/g, '').split('\n'), lines = []; raw.forEach(l => { if (/^\s*\+/.test(l) && lines.length) lines[lines.length - 1] += ' ' + l.replace(/^\s*\+/, ''); else lines.push(l); });
  const clean = lines.map(l => l.replace(/\s*;.*$/, '').replace(/\s+\$\s.*$/, '').trim()).filter(l => l && l[0] !== '*');
  const models = {}, gparams = {}, subs = []; let cur = null, topElems = 0;
  for (const line of clean) {
    const head0 = line.split(/\s+/)[0].toLowerCase(), isModel = head0 === '.model', isSrc = /^[vi]/.test(head0) && head0[0] !== '.';
    const tk = spiceTokens(isModel || isSrc ? line.replace(/[(),]/g, ' ') : line), head = tk[0].toLowerCase();
    if (head === '.subckt') { cur = { name: tk[1], nodes: [], params: {}, lparams: {}, els: [] }; for (const t of tk.slice(2)) { if (/^params:?$/i.test(t)) continue; if (t.includes('=')) { const k = t.split('=')[0]; cur.params[k.toLowerCase()] = t.slice(k.length + 1); } else cur.nodes.push(t); } continue; }
    if (head === '.ends') { if (cur) subs.push(cur); cur = null; continue; }
    if (head === '.model') { const m = { name: tk[1], type: (tk[2] || '').toLowerCase(), params: {} }; tk.slice(3).forEach(t => { const k = t.split('=')[0]; if (t.includes('=')) m.params[k.toLowerCase()] = t.slice(k.length + 1); }); models[m.name.toLowerCase()] = m; continue; }
    if (head === '.param') { tk.slice(1).forEach(t => { const k = t.split('=')[0]; if (t.includes('=')) (cur ? cur.lparams : gparams)[k.toLowerCase()] = t.slice(k.length + 1).replace(/^[{']|[}']$/g, ''); }); continue; }
    if (head[0] === '.') { if (!['.end', '.title', '.options', '.lib', '.include', '.temp', '.global'].includes(head)) W('دستور «' + head + '» نادیده گرفته شد'); continue; }
    if (cur) cur.els.push(tk); else topElems++;
  }
  if (topElems) W(topElems + ' المان بیرون از .subckt نادیده گرفته شد (برای وارد کردن آن‌ها را داخل .subckt بگذارید)');
  const typeNames = new Map(), memo = new Map(), builtin = new Set(BUILTIN_TYPES());
  const mkType = name => { if (typeNames.has(name.toLowerCase())) return typeNames.get(name.toLowerCase()); let t = name.toUpperCase().replace(/[^A-Z0-9_]/g, '_'); if (!/^[A-Z]/.test(t)) t = 'X_' + t; if (builtin.has(t) || PARTS.has(t) && !opts.overwrite) t = 'SP_' + t; t = t.slice(0, 24); typeNames.set(name.toLowerCase(), t); return t; };
  const sideOf = n => /^(vcc|vdd|v\+|vs|vpos|avdd|dvdd|vbat|vin)$/i.test(n) ? 'T' : /^(gnd|vss|vee|v-|vneg|agnd|dgnd|avss|gnd\d?)$/i.test(n) ? 'B' : /^(out|outp|outn|q|qn|y|z|vo|vout|dout|o\d*)$/i.test(n) ? 'R' : 'L';
  function convExpr(expr, ctx, netRef) {
    let e = String(expr).replace(/^[{']|[}']$/g, '').trim();
    e = e.replace(/\bv\(\s*([^),\s]+)\s*,\s*([^)\s]+)\s*\)/gi, (m, a, b) => '(' + netRef(a, 'V') + '-' + netRef(b, 'V') + ')').replace(/\bv\(\s*([^),\s]+)\s*\)/gi, (m, a) => netRef(a, 'V'));
    e = e.replace(/\bpwrs?\(/gi, 'pow(').replace(/\bu\(/gi, 'step(').replace(/\buramp\(\s*([^()]+)\)/gi, 'max($1,0)').replace(/\bsgn\(/gi, 'sign(').replace(/\btemper\b/gi, 'temp').replace(/\*\*/g, '^');
    e = e.replace(/\b[A-Za-z_]\w*\b(?!\s*\()/g, id => { const k = id.toLowerCase(); if (ctx.props.has(k)) return ctx.props.get(k); if (ctx.lp[k] !== undefined) return '(' + convExpr(ctx.lp[k], ctx, netRef) + ')'; if (gparams[k] !== undefined) return '(' + convExpr(gparams[k], ctx, netRef) + ')'; return id; });
    if (/\bi\(/i.test(e)) W('تابع i() پشتیبانی نمی‌شود: ' + e);
    return e;
  }
  function convertSub(sub) {
    const key = sub.name.toLowerCase(); if (memo.has(key)) return memo.get(key); memo.set(key, null);
    const type = mkType(sub.name), ctx = { props: new Map(), lp: sub.lparams }, props = [], comps = [], sources = [], hidden = new Set();
    for (const [k, v] of Object.entries(sub.params)) { let pk = k; if (PART_RESERVED.has(pk) || !/^[A-Za-z_]/.test(pk)) pk = 'p_' + pk; ctx.props.set(k, pk); const nv = spiceNum(v.replace(/^[{']|[}']$/g, '')); props.push({ key: pk, label: k, type: 'num', default: nv !== null ? String(nv) : '1' }); }
    const canon = {}; sub.nodes.forEach(n => { canon[n.toLowerCase()] = n; });
    const isGnd = n => n === '0' || (/^gnd$/i.test(n) && canon[n.toLowerCase()] === undefined);
    const net = n => isGnd(n) ? '0' : (canon[n.toLowerCase()] || (canon[n.toLowerCase()] = spiceSafe(n, 'n')));
    const netRef = (n, kind) => { if (isGnd(n)) return '0'; const nn = net(n); if (!sub.nodes.some(x => x === nn)) hidden.add(nn); return 'V(' + nn + ')'; };
    const valProp = (tok, deflt) => { if (tok === undefined) return deflt; tok = tok.replace(/^value=/i, '').replace(/^(r|c|l)=/i, ''); if (/^[{'].*[}']$/.test(tok)) return '=' + convExpr(tok, ctx, netRef); const nv = spiceNum(tok); if (nv !== null) return String(nv); const k = tok.toLowerCase(); if (ctx.props.has(k)) return '{' + ctx.props.get(k) + '}'; if (sub.lparams[k] !== undefined) return valProp(sub.lparams[k], deflt); if (gparams[k] !== undefined) return valProp(gparams[k], deflt); return deflt; };
    const used = new Set(); const ref = (name) => { let r = spiceSafe(name, 'x'); while (used.has(r)) r += '_'; used.add(r); return r; };
    const getModel = (toks, from) => { for (let i = from; i < toks.length; i++) if (models[toks[i].toLowerCase()]) return models[toks[i].toLowerCase()]; return null; };
    const mp = (m, k, d) => { const v = m && m.params[k]; if (v === undefined) return d; const n = spiceNum(v); return n === null ? d : n; };
    for (const tk of sub.els) {
      const nm = tk[0], c = nm[0].toLowerCase(), r = ref(nm);
      try {
        if ('rcl'.includes(c) && tk.length >= 4) comps.push({ ref: r, type: c.toUpperCase(), props: { value: valProp(tk.slice(3).find(x => !/^(tc|m|ic|temp)=/i.test(x)), c === 'r' ? '1k' : c === 'c' ? '100n' : '10m') }, pins: { '1': net(tk[1]), '2': net(tk[2]) } });
        else if ((c === 'v' || c === 'i') && tk.length >= 3) {
          const rest = tk.slice(3), ix = rest.findIndex(x => /^(sin|pulse)$/i.test(x));
          if (ix >= 0) { const f = rest.slice(ix + 1).map(x => spiceNum(x)), kind = rest[ix].toLowerCase(); if (c === 'i') W(nm + ': منبع جریان متغیر پشتیبانی نمی‌شود'); if (kind === 'sin') comps.push({ ref: r, type: 'ACV', props: { wave: 'sine', amp: String(f[1] || 1), freq: String(f[2] || 1000), offset: String(f[0] || 0) }, pins: { '+': net(tk[1]), '−': net(tk[2]) } }); else { const v1 = f[0] || 0, v2 = f[1] || 0, per = f[5] || 1e-3, pw = f[4] || per / 2; comps.push({ ref: r, type: 'ACV', props: { wave: 'square', amp: String((v2 - v1) / 2), offset: String((v1 + v2) / 2), freq: String(1 / per), duty: String(Math.round(pw / per * 100)) }, pins: { '+': net(tk[1]), '−': net(tk[2]) } }); } }
          else { const k = rest.findIndex(x => /^dc$/i.test(x)); const vt = k >= 0 ? rest[k + 1] : rest.find(x => !/^ac$/i.test(x)); comps.push({ ref: r, type: c === 'v' ? 'V' : 'I', props: { value: valProp(vt, '0') }, pins: c === 'v' ? { '+': net(tk[1]), '−': net(tk[2]) } : { '+': net(tk[1]), '−': net(tk[2]) } }); }
        } else if (c === 'd' && tk.length >= 4) {
          const m = models[tk[3].toLowerCase()], bv = mp(m, 'bv', 0), rs = mp(m, 'rs', 0), a = net(tk[1]), k = net(tk[2]), ai = rs > 0 ? r + '_i' : a;
          if (bv > 0 && bv < 100) comps.push({ ref: r, type: 'ZENER', props: { vz: String(bv) }, pins: { A: ai, K: k } }); else comps.push({ ref: r, type: 'D', props: Object.assign({}, mp(m, 'is', 0) > 0 ? { is: String(mp(m, 'is', 0)) } : {}, mp(m, 'n', 0) > 0 ? { n: String(mp(m, 'n', 0)) } : {}), pins: { A: ai, K: k } });
          if (rs > 0) comps.push({ ref: r + '_rs', type: 'R', props: { value: String(rs) }, pins: { '1': a, '2': ai } }); if (!m) W(nm + ': مدل «' + tk[3] + '» تعریف نشده — پارامترهای پیش‌فرض');
        } else if (c === 'q' && tk.length >= 5) {
          const m = getModel(tk, 4), t = m && /pnp/.test(m.type) ? 'PNP' : 'NPN'; if (!m) W(nm + ': مدل ترانزیستور پیدا نشد — NPN پیش‌فرض');
          comps.push({ ref: r, type: t, props: Object.assign({ beta: String(mp(m, 'bf', 100)) }, mp(m, 'is', 0) > 0 ? { is: String(mp(m, 'is', 0)) } : {}), pins: { C: net(tk[1]), B: net(tk[2]), E: net(tk[3]) } });
        } else if (c === 'm' && tk.length >= 6) {
          const m = getModel(tk, 5), t = m && /pmos|^p/.test(m.type) ? 'PMOS' : 'NMOS'; if (!m) W(nm + ': مدل ماسفت پیدا نشد'); const par = {}; tk.slice(5).forEach(x => { const mm = x.match(/^(w|l)=(.+)$/i); if (mm) par[mm[1].toLowerCase()] = spiceNum(mm[2]) || 1; });
          const k = mp(m, 'kp', 2e-5) * ((par.w || 1) / (par.l || 1)) / 2; comps.push({ ref: r, type: t, props: { vth: String(Math.abs(mp(m, 'vto', t === 'PMOS' ? -1 : 1))), k: String(k) }, pins: { G: net(tk[2]), D: net(tk[1]), S: net(tk[3]) } });
        } else if ((c === 'e' || c === 'g') && tk.length >= 6) {
          const gain = valProp(tk[5].replace(/^value=/i, ''), '1'), g = gain[0] === '=' ? '(' + gain.slice(1) + ')' : gain[0] === '{' ? gain.slice(1, -1) : gain, o1 = net(tk[1]), o2 = net(tk[2]), ex = g + '*(' + netRef(tk[3]) + '-' + netRef(tk[4]) + ')';
          const outs = [o1, o2].filter(x => x !== '0'); [o1, o2].forEach(x => { if (x !== '0' && !sub.nodes.includes(x)) hidden.add(x); });
          if (o1 === '0' && o2 === '0') W(nm + ': هر دو خروجی زمین است'); else sources.push({ type: c === 'e' ? 'V' : 'I', out: outs, expr: o1 === '0' ? '-(' + ex + ')' : ex });
        } else if (c === 'b' && tk.length >= 4) {
          const spec = tk.slice(3).join(' '), mm = spec.match(/^([vi])=(.*)$/i); if (!mm) { W(nm + ': فرمت B-source نامعتبر'); continue; }
          const o1 = net(tk[1]), o2 = net(tk[2]), outs = [o1, o2].filter(x => x !== '0'); [o1, o2].forEach(x => { if (x !== '0' && !sub.nodes.includes(x)) hidden.add(x); });
          const ex = convExpr(mm[2], ctx, netRef); if (!outs.length) W(nm + ': هر دو سر زمین است'); else sources.push({ type: mm[1].toUpperCase(), out: outs, expr: o1 === '0' ? '-(' + ex + ')' : ex });
        } else if (c === 'x' && tk.length >= 3) {
          const pi = tk.findIndex((x, i) => i > 0 && x.includes('=')), end = pi < 0 ? tk.length : pi, subName = tk[end - 1], nodes = tk.slice(1, end - 1), target = subs.find(s => s.name.toLowerCase() === subName.toLowerCase());
          if (!target) { W(nm + ': زیرمدار «' + subName + '» تعریف نشده'); continue; }
          const tp = convertSub(target); if (!tp) { W(nm + ': زیرمدار بازگشتی/نامعتبر'); continue; }
          const portPins = tp.pins.filter(p => !p.hidden), pins = {}; portPins.forEach((p, i) => { if (nodes[i] !== undefined) pins[p.n] = net(nodes[i]); });
          const iprops = {}; tk.slice(pi < 0 ? tk.length : pi).forEach(x => { const k = x.split('=')[0]; if (x.includes('=')) { const pk = (tp.props.find(q => q.label.toLowerCase() === k.toLowerCase()) || {}).key; if (pk) iprops[pk] = valProp(x.slice(k.length + 1), '1'); } });
          comps.push({ ref: r, type: tp.type, props: iprops, pins });
        } else W(nm + ': المان «' + c.toUpperCase() + '» پشتیبانی نمی‌شود');
      } catch (e) { W(nm + ': ' + e.message); }
    }
    const pins = sub.nodes.map(n => ({ n: spiceSafe(n, 'p').slice(0, 12), side: sideOf(n), kind: /^(gnd|vss|agnd|dgnd)$/i.test(n) ? 'gnd' : 'io' })); const pinNames = new Set(pins.map(p => p.n));
    hidden.forEach(h => { if (!pinNames.has(h)) pins.push({ n: h.slice(0, 12), hidden: true }); });
    const fix = n => (spiceSafe(n, 'p').slice(0, 12)); comps.forEach(cc => { for (const k of Object.keys(cc.pins)) { const n = cc.pins[k]; if (n !== '0' && !/^[A-Za-z0-9_]+$/.test(n)) cc.pins[k] = fix(n); } });
    const part = { format: 'voltalab-part', version: 1, type, label: sub.name, group: 'custom', prefix: 'X', description: 'وارد شده از SPICE: .subckt ' + sub.name, pins, props, symbol: { kind: 'box', title: sub.name }, model: {}, doc: { summary: 'وارد شده از فایل SPICE (.subckt ' + sub.name + ')', notes: [] } };
    if (comps.length) part.model.subckt = { components: comps }; if (sources.length) part.model.sources = sources.map(s => ({ type: s.type, out: s.out.map(x => spiceSafe(x, 'p').slice(0, 12)), expr: s.expr.replace(/V\(([^)]+)\)/g, (m, a) => 'V(' + spiceSafe(a, 'p').slice(0, 12) + ')'), rout: s.type === 'V' ? 1e-3 : undefined }));
    memo.set(key, part); return part;
  }
  for (const sub of subs) { const p = convertSub(sub); if (p) parts.push(p); }
  // مدل‌های تکی (دیود/ترانزیستور/ماسفت) → قطعه
  for (const m of Object.values(models)) {
    if (subs.some(s => s.name.toLowerCase() === m.name.toLowerCase())) continue;
    const type = mkType(m.name), P0 = (k, d) => { const n = spiceNum(m.params[k] === undefined ? '' : m.params[k]); return n === null ? d : n; };
    const base = { format: 'voltalab-part', version: 1, type, label: m.name, group: 'semi', prefix: 'X', description: 'وارد شده از SPICE: .model ' + m.name + ' ' + m.type.toUpperCase(), doc: { summary: 'مدل SPICE «' + m.name + '» (' + m.type.toUpperCase() + ')' }, props: [] };
    if (m.type === 'd') { const bv = P0('bv', 0), rs = P0('rs', 0), comps = []; if (bv > 0 && bv < 100) comps.push({ ref: 'D1', type: 'ZENER', props: { vz: String(bv) }, pins: { A: rs > 0 ? 'ai' : 'A', K: 'K' } }); else comps.push({ ref: 'D1', type: 'D', props: Object.assign({}, P0('is', 0) > 0 ? { is: String(P0('is', 0)) } : {}, P0('n', 0) > 0 ? { n: String(P0('n', 0)) } : {}), pins: { A: rs > 0 ? 'ai' : 'A', K: 'K' } }); if (rs > 0) comps.push({ ref: 'RS', type: 'R', props: { value: String(rs) }, pins: { '1': 'A', '2': 'ai' } }); parts.push(Object.assign(base, { pins: [{ n: 'A', side: 'L' }, { n: 'K', side: 'R' }], symbol: { kind: 'box', title: m.name }, model: { subckt: { components: comps } } })); }
    else if (m.type === 'npn' || m.type === 'pnp') parts.push(Object.assign(base, { pins: [{ n: 'C', side: 'T' }, { n: 'B', side: 'L' }, { n: 'E', side: 'B' }], symbol: { kind: 'box', title: m.name }, model: { subckt: { components: [{ ref: 'Q1', type: m.type.toUpperCase(), props: Object.assign({ beta: String(P0('bf', 100)) }, P0('is', 0) > 0 ? { is: String(P0('is', 0)) } : {}), pins: { C: 'C', B: 'B', E: 'E' } }] } } }));
    else if (m.type === 'nmos' || m.type === 'pmos') parts.push(Object.assign(base, { pins: [{ n: 'D', side: 'T' }, { n: 'G', side: 'L' }, { n: 'S', side: 'B' }], symbol: { kind: 'box', title: m.name }, model: { subckt: { components: [{ ref: 'M1', type: m.type.toUpperCase(), props: { vth: String(Math.abs(P0('vto', m.type === 'pmos' ? -1 : 1))), k: String(P0('kp', 2e-5) / 2) }, pins: { G: 'G', D: 'D', S: 'S' } }] } } }));
    else W('نوع مدل «' + m.type + '» برای ' + m.name + ' پشتیبانی نمی‌شود');
  }
  const added = [], results = parts.map(p => { const v = validatePart(p); if (v.ok) { if (opts.register || opts.overwrite || !PARTS.has(p.type)) { const wasThere = PARTS.has(p.type); registerPart(p); if (!wasThere) added.push(p.type); } } return { type: p.type, ok: v.ok, errors: v.errors, warnings: v.warnings }; });
  if (!opts.register) added.forEach(t => unregisterPart(t));
  return { ok: parts.length > 0 && results.every(r => r.ok), parts, results, warnings };
}
