/* =====================================================================
   اتصال افزونه به میزبان (فقط از طریق نقطه‌های اتصال مستند‌شده‌ی هسته)
   ===================================================================== */
registerElement('BS', { nl: true, stampNL: (sim, e) => bsStamp(sim, e), refresh: e => { e.P = partNumProps(e.c, e.part); } });
registerElement('CL', {
  stamp: (sim, e, A, b, M) => { for (const o of e.outs) if (o.node >= 0 && !o.isHz) { A[o.node * M + o.node] += 1 / o.rout; b[o.node] += o.tgt / o.rout; } },
  post: (sim, e) => clStep(sim, e), refresh: e => { e.P = partNumProps(e.c, e.part); }
});
hook('project.expand', S => expandParts(S));
hook('build.component', ({ c, t, nd, ks, cnt, find, els, ext }) => {
  const d0 = DEFS[t]; if (!d0 || !d0.custom || d0.plugin !== 'parts') return; const part = d0.part, pinNode = {};
  const fl0 = {}; d0.pins.forEach((p, i) => { const n = nd(i); pinNode[p.n] = n; pinNode[normPin(p.n)] = n; const isFl = p.kind !== 'gnd' && cnt.get(find(ks[i])) === 1; fl0[p.n] = isFl; fl0[normPin(p.n)] = isFl; }); Object.defineProperty(pinNode, '__fl', { value: fl0, enumerable: false });
  (ext.partNodes || (ext.partNodes = new Map())).set(c.id, pinNode);
  if (part.rat && part.rat.length) els.push({ k: 'RAT', c, items: part.rat.map(it => ({ an: nodeOfPin(pinNode, it.a), bn: it.b ? nodeOfPin(pinNode, it.b) : -1, min: it.min, max: it.max, lo: it.lo, hi: it.hi, label: it.label, note: it.note })) });
  (part.model.sources || []).forEach((sp, i) => { const e = mkBS(c, part, i, pinNode); if (e) els.push(e); });
  if (part.model.logic && part.cmp.logic) els.push(mkCL(c, part, pinNode));
  if (part.model.uart && part.cmp.uart) els.push(mkUART(c, part, pinNode));
  if (part.model.i2c && part.cmp.i2c) {
    const nodes = {}, fl = {}, ic = part.cmp.i2c; d0.pins.forEach((p, i) => { nodes[p.n] = nd(i); fl[p.n] = cnt.get(find(ks[i])) === 1; }); Object.defineProperty(nodes, '__fl', { value: fl, enumerable: false });
    const e = { k: 'PER', kind: t, c, nodes, bound: {}, st: {}, pw: false, fl, bl: true, part };
    e.i2c = { sda: ic.sda, scl: ic.scl, address: ic.address, read: (ptr, n, sim) => custI2cRead(e, ptr, n, sim), write: (ptr, bytes, sim) => custI2cWrite(e, ptr, bytes, sim) }; els.push(e);
  }
});
hook('project.export', (out, S) => { const u = partsUsedBy(S); if (u.length) out.parts = u; return out; });
hook('project.import', o => {
  if (Array.isArray(o.parts)) for (const pd of o.parts) { const rr = registerPart(pd); if (!rr.ok) throw new Error('قطعه‌ی سفارشی نامعتبر «' + (pd && pd.type) + '»: ' + rr.errors.map(e => e.path + ': ' + e.msg).join(' | ')); }
  return o;
});
registerCheck((ck, r, env) => {
  if (ck.partstate === undefined) return false;
  const el = env.model.els.find(x => x.c && x.c.name === ck.partstate && (x.k === 'CL' || x.k === 'PER')), S0 = el && (el.S || (el.st && el.st.cs)); let v = S0 ? S0[ck.var] : NaN;
  if (Array.isArray(v)) v = v[ck.index | 0]; r.got = v; r.pass = env.inr(r.got); return true;
});
hook('ai.guide', out => out + '\n\n---\n# Custom parts plugin — format\n' + PART_DOC + '\n\n---\n# Custom parts — datasheet → part playbook\n' + PART_AI_GUIDE + '\n\n---\n# Part JSON Schema\n```json\n' + JSON.stringify(PART_SCHEMA) + '\n```\n');
registerApi({
  validatePart: p => { const r = validatePart(p); return { ok: r.ok, errors: r.errors, warnings: r.warnings, type: r.part && r.part.type, pins: r.part && r.part.pins.map(q => q.n) }; },
  registerPart: p => registerPart(p), unregisterPart: t => unregisterPart(t), parts: () => listParts(), testPart: p => testPart(p),
  partTemplates: () => partTemplates(), partSchema: () => PART_SCHEMA, partDoc: () => PART_DOC, partAiGuide: () => PART_AI_GUIDE, spiceImport: (t, o) => spiceImport(t, o),
  internals: { exprCompile, stmtCompile, expandParts, PARTS }
});
FORMAT_DOC += '\n\nCustom parts (plugin "parts"): the project may contain "parts": [ { "format":"voltalab-part", "version":1, "type":"MY_PART", "pins":[...], "model":{...} } ] (full spec: VoltaLab.partDoc() / VOLTALAB_PART_FORMAT.md). Parts used by components are exported automatically. VoltaLab.validatePart(p) / testPart(p) / registerPart(p) / spiceImport(text).';
/* ---- پرچم‌های CLI ---- */
const _readFile = p => require('fs').readFileSync(p, 'utf8');
registerCliFlag('--part', { arg: true, help: '--part part.json            register a custom part before running (repeatable)', run: (opt, v) => { (opt.parts = opt.parts || []).push(v); } });
registerCliFlag('--validate-part', { arg: true, help: '--validate-part part.json    validate a part (exit 1 on errors)', run: (opt, v) => { opt.vp = v; } });
registerCliFlag('--test-part', { arg: true, help: '--test-part part.json        run the part\'s self-tests (exit 1 on failure)', run: (opt, v) => { opt.tp = v; } });
registerCliFlag('--spice-import', { arg: true, help: '--spice-import lib.cir [--out dir]   convert .subckt/.model to part JSON files', run: (opt, v) => { opt.si = v; } });
registerCliFlag('--part-schema', { help: '--part-schema                print the JSON Schema of a part', run: () => { console.log(JSON.stringify(PART_SCHEMA, null, 1)); return 0; } });
registerCliFlag('--part-ai-guide', { help: '--part-ai-guide              print the datasheet→part playbook for AI', run: () => { console.log(PART_AI_GUIDE); return 0; } });
registerCliFlag('--part-doc', { help: '--part-doc                   print the part format documentation', run: () => { console.log(PART_DOC); return 0; } });
registerCliFlag('--part-templates', { help: '--part-templates             print the ready-made part templates', run: () => { console.log(JSON.stringify(partTemplates(), null, 1)); return 0; } });
hook('cli.after', opt => {
  const fs = require('fs');
  if (opt.vp) { const r = validatePart(_readFile(opt.vp)); console.log(JSON.stringify({ ok: r.ok, errors: r.errors, warnings: r.warnings, type: r.part && r.part.type, pins: r.part && r.part.pins.map(p => p.n) }, null, 1)); return r.ok ? 0 : 1; }
  if (opt.tp) { const r = testPart(_readFile(opt.tp)); console.log(JSON.stringify(r, null, 1)); return r.ok ? 0 : 1; }
  if (opt.si) { const r = spiceImport(_readFile(opt.si), {}); if (opt.out) { fs.mkdirSync(opt.out, { recursive: true }); r.parts.forEach(p => fs.writeFileSync(opt.out + '/' + p.type + '.json', JSON.stringify(p, null, 2))); } console.log(JSON.stringify({ ok: r.ok, parts: r.parts.map(p => p.type), results: r.results, warnings: r.warnings, wrote: opt.out || null }, null, 1)); return r.ok ? 0 : 1; }
  for (const pf of opt.parts || []) { const rr = registerPart(_readFile(pf)); if (!rr.ok) { console.error('part ' + pf + ' invalid: ' + JSON.stringify(rr.errors)); return 2; } }
});
