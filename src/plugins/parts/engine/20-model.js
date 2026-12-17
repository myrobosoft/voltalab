/* ---------------- B) اعتبارسنجی ، چیدمان ، ثبت ---------------- */
const PART_RESERVED = new Set([...EX_BUILTIN_VARS, ...Object.keys(EX_M1), 'min', 'max', 'pow', 'atan2', 'hypot', 'mod', 'xor', 'and', 'or', 'clamp', 'limit', 'if', 'rand', 'bit', 'table', 'pwl', 'v', 'in', 'rising', 'falling', 'changed', 'wr']);
const PART_SHAPES = ['line', 'rect', 'circle', 'poly', 'arc', 'text'];
const siNum = (v, def) => (typeof v === 'number' && isFinite(v)) ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(parseVal(v, NaN))) ? parseVal(v, def) : def;
function partNumProps(c, part) {
  const o = {};
  for (const pr of part.props) {
    const v = c.props[pr.key];
    if (pr.type === 'num') o[pr.key] = siNum(v, siNum(pr.def, 0));
    else if (pr.type === 'range') o[pr.key] = +v || 0;
    else if (pr.type === 'bool') o[pr.key] = v ? 1 : 0;
    else if (pr.type === 'sel') { const idx = (pr.options || []).findIndex(op => String(op.value) === String(v)); const n = Number(v); o[pr.key] = isFinite(n) && String(v).trim() !== '' ? n : Math.max(idx, 0); }
  }
  return o;
}
function layoutPart(part) {
  const pk = part.symbol && part.symbol.pk;
  if (pk && pk.kind !== 'MODULE') {
    const g = pkgGeom(pk); let hi = 0; for (const p of part.pins) { if (p.hidden) { p.x = 100000 + hi * 5; p.y = 100000; hi++; } else Object.assign(p, g.pos(p.num)); }
    part.body = g.body; let x0 = g.body[0], y0 = g.body[1], x1 = g.body[2], y1 = g.body[3]; for (const p of part.pins) if (!p.hidden) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    part.bb = [x0 - .6, y0 - .8, x1 + .6, y1 + .8]; return;
  }
  const pins = part.pins, auto = pins.filter(p => !p.hidden && !(typeof p.x === 'number' && typeof p.y === 'number'));
  const defSide = p => p.side || (p.kind === 'gnd' ? 'B' : /^(vcc|vdd|vin|v\+|vs|5v|3v3|vbat)$/i.test(p.n) ? 'T' : /^(out|q|qn|y|dout|vo|do|tx|sda_out)/i.test(p.n) ? 'R' : 'L');
  const by = { L: [], R: [], T: [], B: [] }; for (const p of auto) { p.side = defSide(p); (by[p.side] || (by.L)).push(p); }
  const title = String((part.symbol && part.symbol.title) || part.type), rows = Math.max(by.L.length, by.R.length, 2);
  let W = Math.max(part.symbol && part.symbol.width || 0, 4, by.T.length + 1, by.B.length + 1, Math.ceil(title.length * .55) + 2); if (W % 2) W++;
  const top = -Math.floor((rows - 1) / 2) - 1, bot = top + rows + 1, hw = W / 2;
  by.L.forEach((p, i) => { p.y = top + 1 + i + Math.floor((rows - by.L.length) / 2); p.x = -hw - 1; });
  by.R.forEach((p, i) => { p.y = top + 1 + i + Math.floor((rows - by.R.length) / 2); p.x = hw + 1; });
  by.T.forEach((p, i) => { p.x = -Math.floor((by.T.length - 1) / 2) + i; p.y = top - 1; });
  by.B.forEach((p, i) => { p.x = -Math.floor((by.B.length - 1) / 2) + i; p.y = bot + 1; });
  let hi = 0; for (const p of pins) if (p.hidden) { p.x = 100000 + hi * 5; p.y = 100000; hi++; }
  part.body = [-hw, top, hw, bot];
  let x0 = -hw, y0 = top, x1 = hw, y1 = bot; for (const p of pins) if (!p.hidden) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  if (part.symbol && part.symbol.kind === 'shapes') for (const s of part.symbol.shapes || []) { const xs = [s.x, s.x1, s.x2, ...(s.pts || []).map(q => q[0])].filter(v => typeof v === 'number'), ys = [s.y, s.y1, s.y2, ...(s.pts || []).map(q => q[1])].filter(v => typeof v === 'number'), r = s.r || 0, w = s.w || 0, h = s.h || 0; xs.forEach(v => { x0 = Math.min(x0, v - r); x1 = Math.max(x1, v + r + w); }); ys.forEach(v => { y0 = Math.min(y0, v - r); y1 = Math.max(y1, v + r + h); }); }
  part.bb = [x0 - .4, y0 - .6, x1 + .4, y1 + .6];
}
function validatePart(raw) {
  const errors = [], warnings = [], E = (path, msg) => errors.push({ path, msg }), W = (path, msg) => warnings.push({ path, msg });
  let o = raw; if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { E('$', 'JSON نامعتبر: ' + e.message); return { ok: false, errors, warnings }; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) { E('$', 'ریشه باید یک شیء JSON باشد'); return { ok: false, errors, warnings }; }
  if (o.format !== undefined && o.format !== 'voltalab-part') W('format', 'مقدار پیشنهادی: "voltalab-part"');
  if (o.version !== undefined && o.version !== 1) W('version', 'نسخه‌ی پشتیبانی‌شده 1 است');
  const part = { type: String(o.type || ''), label: String(o.label || o.type || ''), group: typeof o.group === 'string' && o.group ? o.group : 'custom', prefix: String(o.prefix || 'U'), description: String(o.description || ''), pins: [], props: [], model: {}, symbol: { kind: 'box' }, doc: o.doc && typeof o.doc === 'object' ? o.doc : {}, tests: Array.isArray(o.tests) ? o.tests : [], cmp: {} };
  if (!/^[A-Z][A-Z0-9_]{1,23}$/.test(part.type)) E('type', 'نوع باید با حرف بزرگ شروع شود و فقط A-Z ، 0-9 و _ داشته باشد (۲ تا ۲۴ نویسه)، مثال: "MY_AMP"');
  else if (BUILTIN_TYPES().includes(part.type)) E('type', 'نوع «' + part.type + '» با قطعه‌ی داخلی برنامه یکی است؛ نام دیگری بگذارید');
  if (!/^[A-Z]{1,4}$/.test(part.prefix)) { E('prefix', 'پیشوند ref باید ۱ تا ۴ حرف بزرگ باشد (مثل U ، IC ، X)'); }
  // pins
  const pinSet = new Set(), pinNames = new Set();
  if (!Array.isArray(o.pins) || !o.pins.length) E('pins', 'حداقل یک پایه لازم است');
  else if (o.pins.length > 80) E('pins', 'حداکثر ۸۰ پایه');
  else o.pins.forEach((p, i) => {
    const pp = 'pins[' + i + ']'; if (!p || typeof p !== 'object') { E(pp, 'هر پایه یک شیء است'); return; }
    if (typeof p.n !== 'string' || !/^[A-Za-z0-9_+\-−#]{1,12}$/.test(p.n)) { E(pp + '.n', 'نام پایه ۱ تا ۱۲ نویسه از A-Z a-z 0-9 _ + − # باشد'); return; }
    const k = normPin(p.n); if (pinSet.has(k)) { E(pp + '.n', 'نام پایه‌ی تکراری «' + p.n + '»'); return; } pinSet.add(k); pinNames.add(p.n); pinNames.add(k);
    const KINDS = ['io', 'gnd', 'pwr', 'nc', 'in', 'out', 'v5', 'v33']; const np = { n: p.n, kind: KINDS.includes(p.kind) ? p.kind : 'io', hidden: !!p.hidden, desc: String(p.desc || ''), num: Number.isInteger(p.num) ? p.num : undefined, type: PIN_TYPES.includes(p.type) ? p.type : undefined, alt: Array.isArray(p.alt) ? p.alt.map(String).slice(0, 8) : undefined, gpio: (Number.isInteger(p.gpio) && p.gpio >= 0) ? p.gpio : (p.gpio === false ? false : undefined) };
    if (p.num !== undefined && !Number.isInteger(p.num)) E(pp + '.num', 'num شماره‌ی پایه روی پکیج است (عدد صحیح)'); if (p.type !== undefined && !PIN_TYPES.includes(p.type)) E(pp + '.type', 'type یکی از ' + PIN_TYPES.join(' ، ')); if (p.gpio !== undefined && p.gpio !== false && !(Number.isInteger(p.gpio) && p.gpio >= 0)) E(pp + '.gpio', 'gpio عدد صحیح ≥۰ یا false');
    if (p.kind !== undefined && !KINDS.includes(p.kind)) E(pp + '.kind', 'kind باید یکی از io, gnd, pwr, nc, in, out باشد');
    if (p.side !== undefined) { if (!['L', 'R', 'T', 'B'].includes(p.side)) E(pp + '.side', 'side باید L یا R یا T یا B باشد'); else np.side = p.side; }
    if (p.x !== undefined || p.y !== undefined) { if (Number.isInteger(p.x) && Number.isInteger(p.y)) { np.x = p.x; np.y = p.y; } else E(pp, 'x و y باید هر دو عدد صحیح (واحد شبکه) باشند'); }
    part.pins.push(np);
  });
  // props
  const propKeys = new Set();
  if (o.props !== undefined && !Array.isArray(o.props)) E('props', 'props باید آرایه باشد');
  else (o.props || []).forEach((p, i) => {
    const pp = 'props[' + i + ']'; if (!p || typeof p !== 'object') { E(pp, 'هر ویژگی یک شیء است'); return; }
    if (typeof p.key !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]{0,23}$/.test(p.key)) { E(pp + '.key', 'key باید شناسه باشد (حرف/_ شروع ، حداکثر ۲۴ نویسه)'); return; }
    if (PART_RESERVED.has(p.key)) { E(pp + '.key', '«' + p.key + '» نام رزروشده‌ی زبان عبارت است'); return; }
    if (propKeys.has(p.key)) { E(pp + '.key', 'key تکراری «' + p.key + '»'); return; } propKeys.add(p.key);
    const type = p.type || 'num'; if (!['num', 'range', 'sel', 'bool', 'text'].includes(type)) { E(pp + '.type', 'type باید num, range, sel, bool یا text باشد'); return; }
    const np = { key: p.key, label: String(p.label || p.key), type, unit: p.unit ? String(p.unit) : undefined, def: p.default };
    if (type === 'range') { if (typeof p.min !== 'number' || typeof p.max !== 'number' || p.min >= p.max) E(pp, 'range نیاز به min < max عددی دارد'); np.min = p.min; np.max = p.max; if (np.def === undefined) np.def = p.min; }
    if (type === 'sel') { if (!Array.isArray(p.options) || p.options.length < 2) E(pp + '.options', 'sel حداقل دو گزینه می‌خواهد'); np.options = (p.options || []).map(op => (op && typeof op === 'object') ? { value: op.value, label: String(op.label !== undefined ? op.label : op.value) } : { value: op, label: String(op) }); if (np.def === undefined && np.options.length) np.def = np.options[0].value; }
    if (type === 'bool') np.def = !!np.def; if (type === 'num') { if (np.def === undefined) np.def = '0'; np.def = String(np.def); if (!isFinite(parseVal(np.def, NaN))) E(pp + '.default', 'مقدار پیش‌فرض عددی نیست: «' + np.def + '»'); } if (type === 'text' && np.def === undefined) np.def = '';
    part.props.push(np);
  });
  const propVars = new Set(part.props.filter(p => p.type !== 'text').map(p => p.key));
  // symbol
  if (o.symbol !== undefined) {
    if (typeof o.symbol !== 'object' || o.symbol === null) E('symbol', 'symbol باید شیء باشد');
    else {
      const sy = o.symbol, kind = sy.kind || 'box'; if (!['box', 'triangle', 'shapes', 'package'].includes(kind)) E('symbol.kind', 'kind باید box, triangle یا shapes باشد');
      part.symbol = { kind, title: String(sy.title !== undefined ? sy.title : part.type), subtitle: sy.subtitle !== undefined ? String(sy.subtitle) : '', color: typeof sy.color === 'string' ? sy.color : '#2b3a55', width: Number.isInteger(sy.width) ? sy.width : 0, leads: sy.leads !== false, shapes: [], package: sy.package, bodyColor: typeof sy.bodyColor === 'string' ? sy.bodyColor : '', marking: Array.isArray(sy.marking) ? sy.marking.map(String).slice(0, 4) : (typeof sy.marking === 'string' ? [sy.marking] : []), pcb: sy.pcb && typeof sy.pcb === 'object' ? sy.pcb : {}, decor: Array.isArray(sy.decor) ? sy.decor : [] };
      if (kind === 'package') { const pk = parsePackage(sy.package); if (!pk || pk.err) E('symbol.package', (pk && pk.err) || ('پکیج نامعتبر «' + sy.package + '» — مجاز: ' + PKG_HELP)); else part.symbol.pk = pk; }
      if (kind === 'shapes') {
        if (!Array.isArray(sy.shapes) || !sy.shapes.length) E('symbol.shapes', 'برای kind=shapes آرایه‌ی shapes لازم است');
        else sy.shapes.slice(0, 400).forEach((s, i) => {
          const pp = 'symbol.shapes[' + i + ']'; if (!s || !PART_SHAPES.includes(s.t)) { E(pp + '.t', 't باید یکی از ' + PART_SHAPES.join(', ') + ' باشد'); return; }
          const need = { line: ['x1', 'y1', 'x2', 'y2'], rect: ['x', 'y', 'w', 'h'], circle: ['x', 'y', 'r'], arc: ['x', 'y', 'r', 'a0', 'a1'], text: ['x', 'y', 's'], poly: [] }[s.t];
          for (const k of need) if (k === 's' ? typeof s.s !== 'string' : typeof s[k] !== 'number') E(pp + '.' + k, 'فیلد «' + k + '» لازم است' + (k === 's' ? ' (رشته)' : ' (عدد)'));
          if (s.t === 'poly' && (!Array.isArray(s.pts) || s.pts.length < 2 || s.pts.some(q => !Array.isArray(q) || q.length !== 2 || typeof q[0] !== 'number' || typeof q[1] !== 'number'))) E(pp + '.pts', 'pts آرایه‌ای از [x,y] (حداقل دو نقطه) است');
          for (const k of ['visible']) if (typeof s[k] === 'string') { const r = exprCompile(s[k], { vars: propVars, pins: pinNames }); if (!r.ok) E(pp + '.' + k, r.error); }
          for (const k of ['fillIf', 'strokeIf']) if (s[k] !== undefined) { if (!Array.isArray(s[k])) E(pp + '.' + k, 'آرایه‌ی [{if,color}] است'); else s[k].forEach((cd, j) => { if (!cd || typeof cd.if !== 'string' || typeof cd.color !== 'string') E(pp + '.' + k + '[' + j + ']', '{ "if": "عبارت", "color": "#hex" }'); else { const r = exprCompile(cd.if, { vars: propVars, pins: pinNames }); if (!r.ok) E(pp + '.' + k + '[' + j + '].if', r.error); } }); }
          part.symbol.shapes.push(s);
        });
      }
    }
  }
  // model
  let m = o.model === undefined ? {} : o.model; part.model = {};
  if (m && typeof m === 'object' && m.spi !== undefined) { if (m.logic !== undefined) E('model.spi', 'spi و logic را هم‌زمان نمی‌توان داد (spi خودش logic می‌سازد)'); else { const g = spiToLogic(m.spi, E); if (g) { m = Object.assign({}, m, { logic: g }); part.spiSrc = m.spi; } } }
  if (typeof m !== 'object' || m === null || Array.isArray(m)) E('model', 'model باید شیء باشد');
  else {
    for (const k of Object.keys(m)) if (!['subckt', 'sources', 'logic', 'i2c', 'mcu', 'spi', 'uart'].includes(k)) W('model.' + k, 'کلید ناشناخته نادیده گرفته می‌شود');
    const prms = { vars: propVars, pins: pinNames };
    if (m.subckt !== undefined) {
      const sc = m.subckt; part.model.subckt = { components: [] };
      if (!sc || !Array.isArray(sc.components) || !sc.components.length) E('model.subckt.components', 'آرایه‌ی components لازم است');
      else if (sc.components.length > 200) E('model.subckt.components', 'حداکثر ۲۰۰ قطعه‌ی داخلی');
      else {
        const refs = new Set();
        sc.components.forEach((cc, i) => {
          const pp = 'model.subckt.components[' + i + ']'; if (!cc || typeof cc !== 'object') { E(pp, 'هر قطعه یک شیء است'); return; }
          if (typeof cc.ref !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(cc.ref)) { E(pp + '.ref', 'ref باید شناسه باشد'); return; } if (refs.has(cc.ref)) { E(pp + '.ref', 'ref تکراری «' + cc.ref + '»'); return; } refs.add(cc.ref);
          const d = DEFS[cc.type]; if (!d) { E(pp + '.type', 'نوع قطعه‌ی داخلی «' + cc.type + '» وجود ندارد (VoltaLab.catalog())'); return; }
          if (MCU_TYPES.includes(cc.type) || cc.type === 'PROBE') { E(pp + '.type', 'نوع «' + cc.type + '» داخل زیرمدار مجاز نیست'); return; } if (cc.type === part.type) { E(pp + '.type', 'قطعه نمی‌تواند خودش را شامل شود'); return; }
          const nc = { ref: cc.ref, type: cc.type, props: {}, pins: {} };
          if (!cc.pins || typeof cc.pins !== 'object') E(pp + '.pins', 'نگاشت پایه‌ها {"A":"net",...} لازم است');
          else for (const [pn, net] of Object.entries(cc.pins)) {
            if (!d.pins.some((q, qi) => normPin(q.n) === normPin(pn) || String(qi + 1) === pn)) { E(pp + '.pins.' + pn, 'پایه‌ی «' + pn + '» در ' + cc.type + ' نیست؛ پایه‌ها: ' + d.pins.map(q => q.n).join(' ')); continue; }
            if (typeof net !== 'string' || !/^[A-Za-z0-9_+\-−#.]+$/.test(net)) { E(pp + '.pins.' + pn, 'نام شبکه رشته باشد'); continue; } nc.pins[pn] = net;
          }
          for (const [pk, pv] of Object.entries(cc.props || {})) {
            if (!d.props.some(q => q.key === pk) && !(d.custom && d.part.props.some(q => q.key === pk))) W(pp + '.props.' + pk, 'ویژگی «' + pk + '» در ' + cc.type + ' شناخته نیست');
            if (typeof pv === 'string' && pv[0] === '=') { const r = exprCompile(pv.slice(1), { vars: propVars }); if (!r.ok) E(pp + '.props.' + pk, r.error); }
            else if (!['string', 'number', 'boolean'].includes(typeof pv)) E(pp + '.props.' + pk, 'مقدار رشته/عدد/بولی');
            nc.props[pk] = pv;
          }
          part.model.subckt.components.push(nc);
        });
        // هر نام شبکه باید به یک پایه یا نقطه‌ی داخلی (حداقل دو اتصال) وصل باشد
        const cnt = {}; part.model.subckt.components.forEach(cc => Object.values(cc.pins).forEach(n => { cnt[n] = (cnt[n] || 0) + 1; }));
        for (const [n, k] of Object.entries(cnt)) if (k === 1 && !pinNames.has(n) && !pinNames.has(normPin(n)) && !['0', 'gnd', 'GND'].includes(n)) W('model.subckt', 'شبکه‌ی داخلی «' + n + '» فقط یک اتصال دارد (شناور)');
      }
    }
    if (m.sources !== undefined) {
      part.model.sources = []; part.cmp.sources = [];
      if (!Array.isArray(m.sources)) E('model.sources', 'sources باید آرایه باشد');
      else m.sources.slice(0, 50).forEach((sp, i) => {
        const pp = 'model.sources[' + i + ']'; if (!sp || typeof sp !== 'object') { E(pp, 'هر منبع یک شیء است'); return; }
        if (!['V', 'I'].includes(sp.type)) E(pp + '.type', 'type باید "V" (ولتاژ) یا "I" (جریان) باشد');
        if (!Array.isArray(sp.out) || sp.out.length < 1 || sp.out.length > 2 || sp.out.some(n => !pinNames.has(n) && !pinNames.has(normPin(n)))) E(pp + '.out', 'out آرایه‌ی ۱ یا ۲ نام پایه است (پایه‌ی دوم اگر نباشد زمین است)؛ نقطه‌ی داخلی را با پایه‌ی hidden:true تعریف کنید');
        const r = typeof sp.expr === 'string' ? exprCompile(sp.expr, prms) : { ok: false, error: 'expr (رشته) لازم است' }; if (!r.ok) E(pp + '.expr', r.error);
        const ns = { type: sp.type, out: sp.out, expr: sp.expr, rout: siNum(sp.rout, sp.type === 'V' ? 1e-3 : 0), min: typeof sp.min === 'number' ? sp.min : undefined, max: typeof sp.max === 'number' ? sp.max : undefined };
        if (sp.type === 'V' && !(ns.rout > 0)) E(pp + '.rout', 'rout باید مثبت باشد'); part.model.sources.push(ns); part.cmp.sources.push(r.ok ? { fn: r.fn, names: [...r.nodes] } : null);
      });
    }
    const stateOf = st => { const o2 = {}; if (st === undefined) return o2; if (!st || typeof st !== 'object' || Array.isArray(st)) { E('state', 'state باید شیء {"نام": عدد یا آرایه} باشد'); return o2; } for (const [k, v] of Object.entries(st)) { if (!/^[A-Za-z_][A-Za-z0-9_]{0,23}$/.test(k) || PART_RESERVED.has(k) || propKeys.has(k)) { E('state.' + k, 'نام state نامعتبر/رزروشده/هم‌نام ویژگی'); continue; } if (Array.isArray(v)) { if (v.length > 4096 || v.some(x => typeof x !== 'number')) E('state.' + k, 'آرایه‌ی عددی تا ۴۰۹۶ عنصر'); else o2[k] = v.slice(); } else if (typeof v === 'number') o2[k] = v; else E('state.' + k, 'عدد یا آرایه‌ی عددی'); } return o2; };
    const stmts = (v, path, opt) => { const list = (Array.isArray(v) ? v : [v]).filter(x => x !== undefined).flatMap(x => String(x).split(';')).map(x => x.trim()).filter(Boolean), out = []; list.forEach((s, i) => { const r = stmtCompile(s, opt); if (!r.ok) E(path + '[' + i + ']', r.error + '  ← «' + s + '»'); else out.push(r.fn); }); return out; };
    if (m.logic !== undefined) {
      const lg = m.logic; part.cmp.logic = null;
      if (!lg || typeof lg !== 'object') E('model.logic', 'logic باید شیء باشد');
      else {
        const st = stateOf(lg.state), arrays = new Set(Object.keys(st).filter(k => Array.isArray(st[k]))), opt = { vars: propVars, state: st, arrays, pins: pinNames };
        const nl = { vdd: lg.vdd, gnd: lg.gnd, vddDefault: siNum(lg.vddDefault, 5), threshold: siNum(lg.threshold, .5), rout: siNum(lg.rout, 50), tpd: siNum(lg.tpd, 0), state: st, on: [], outputs: {} };
        for (const k of ['vdd', 'gnd']) if (lg[k] !== undefined && !pinNames.has(lg[k]) && !pinNames.has(normPin(lg[k]))) E('model.logic.' + k, 'پایه‌ی «' + lg[k] + '» در pins نیست');
        if (!(nl.threshold > 0 && nl.threshold < 1)) E('model.logic.threshold', 'بین ۰ و ۱ (کسر VDD)'); if (!(nl.rout > 0)) E('model.logic.rout', 'rout مثبت'); if (nl.tpd < 0) E('model.logic.tpd', 'tpd منفی نمی‌شود');
        const cmp = { on: [], outputs: [] };
        (Array.isArray(lg.on) ? lg.on : lg.on === undefined ? [] : (E('model.logic.on', 'on آرایه است'), [])).forEach((h, i) => {
          const pp = 'model.logic.on[' + i + ']'; if (!h || typeof h !== 'object') { E(pp, '{ "when": ..., "do": [...] }'); return; }
          const when = h.when === undefined ? 'always' : String(h.when); let wf = null; if (when !== 'always' && when !== 'init') { const r = exprCompile(when, opt); if (!r.ok) E(pp + '.when', r.error); else wf = r.fn; }
          cmp.on.push({ when, wf, fns: stmts(h.do, pp + '.do', opt) }); nl.on.push({ when, do: h.do });
        });
        if (!lg.outputs || typeof lg.outputs !== 'object' || !Object.keys(lg.outputs).length) E('model.logic.outputs', 'outputs لازم است: { "Q": "q" , ... }');
        else for (const [pn, spec] of Object.entries(lg.outputs)) {
          const pp = 'model.logic.outputs.' + pn; if (!pinNames.has(pn) && !pinNames.has(normPin(pn))) { E(pp, 'پایه‌ی «' + pn + '» در pins نیست'); continue; }
          const sp = typeof spec === 'string' ? { expr: spec } : spec; if (!sp || typeof sp.expr !== 'string') { E(pp, 'رشته‌ی عبارت یا { "expr": ... } لازم است'); continue; }
          const r = exprCompile(sp.expr, opt); if (!r.ok) { E(pp, r.error); continue; } let hz = null; if (sp.hiz !== undefined) { const h2 = exprCompile(String(sp.hiz), opt); if (!h2.ok) E(pp + '.hiz', h2.error); else hz = h2.fn; }
          cmp.outputs.push({ name: pn, fn: r.fn, analog: !!sp.analog, rout: siNum(sp.rout, nl.rout), hz }); nl.outputs[pn] = spec;
        }
        part.model.logic = nl; part.cmp.logic = cmp;
      }
    }
    if (m.uart !== undefined) {
      const u = m.uart; part.cmp.uart = null;
      if (!u || typeof u !== 'object') E('model.uart', 'uart شیء است');
      else {
        const st = stateOf(u.state), arrays = new Set(Object.keys(st).filter(k => Array.isArray(st[k]))), opt = { vars: propVars, state: st, arrays, pins: pinNames }, optS = { vars: propVars, state: st, arrays, pins: pinNames };
        const okPin = nm => typeof nm === 'string' && (pinNames.has(nm) || pinNames.has(normPin(nm)));
        for (const k of ['rx', 'tx', 'vdd']) if (u[k] !== undefined && !okPin(u[k])) E('model.uart.' + k, 'نام پایه‌ی موجود در pins (مثل "RXD")');
        if (u.rx === undefined && u.tx === undefined) E('model.uart', 'حداقل یکی از rx (دریافت از MCU) / tx (ارسال به MCU) لازم است');
        const baud = u.baud === undefined ? 9600 : u.baud; if (!Number.isInteger(baud) || baud < 300 || baud > 3000000) E('model.uart.baud', 'نرخ بود (مثل 9600)');
        const cmp = { rx: u.rx, tx: u.tx, vdd: u.vdd, baud, state: st, emit: [], on: [] };
        const mkText = (h, path) => h.bytes !== undefined ? (Array.isArray(h.bytes) ? uartBytesFn(h.bytes, opt, E, path + '.bytes') : (E(path + '.bytes', 'آرایه'), null)) : h.text !== undefined ? uartTemplate(h.text, opt, E, path + '.text') : null;
        (Array.isArray(u.emit) ? u.emit : u.emit === undefined ? [] : (E('model.uart.emit', 'آرایه'), [])).forEach((h, i) => {
          const pp = 'model.uart.emit[' + i + ']'; if (!h || typeof h !== 'object') { E(pp, '{ "every": 1, "text": "..." }'); return; } if (u.tx === undefined) E(pp, 'برای emit پایه‌ی tx لازم است');
          const ev = exprCompile(String(h.every === undefined ? 1 : h.every), opt); if (!ev.ok) { E(pp + '.every', ev.error); return; } const tx = mkText(h, pp); if (!tx) { E(pp, '"text" یا "bytes" لازم است'); return; }
          const af = h.after === undefined ? 0 : siNum(h.after, NaN); if (!(af >= 0)) E(pp + '.after', 'ثانیه ≥ ۰'); cmp.emit.push({ every: ev.fn, text: tx, after: af >= 0 ? af : 0 });
        });
        (Array.isArray(u.on) ? u.on : u.on === undefined ? [] : (E('model.uart.on', 'آرایه'), [])).forEach((h, i) => {
          const pp = 'model.uart.on[' + i + ']'; if (!h || typeof h !== 'object') { E(pp, '{ "match": "AT\\r\\n", "reply": "OK\\r\\n" }'); return; } if (u.rx === undefined) E(pp, 'برای on پایه‌ی rx لازم است');
          let test = null; if (typeof h.match === 'string') { const s = h.match; test = b => b.endsWith(s); } else if (typeof h.regex === 'string') { try { const re = new RegExp(h.regex); test = b => re.test(b); } catch (e) { E(pp + '.regex', 'عبارت منظم نامعتبر: ' + e.message); } } else if (Array.isArray(h.matchBytes) && h.matchBytes.every(x => Number.isInteger(x) && x >= 0 && x < 256)) { const s = String.fromCharCode(...h.matchBytes); test = b => b.endsWith(s); }
          if (!test) { if (!errors.length || true) E(pp, '"match" (متن) ، "regex" یا "matchBytes" لازم است'); return; }
          const reply = (h.reply !== undefined || h.replyBytes !== undefined) ? mkText({ text: h.reply, bytes: h.replyBytes }, pp) : null; if (reply && u.tx === undefined) E(pp, 'برای reply پایه‌ی tx لازم است');
          cmp.on.push({ test, fns: stmts(h.do === undefined ? [] : h.do, pp + '.do', opt), reply, clear: h.clear !== false });
        });
        part.model.uart = { rx: u.rx, tx: u.tx, vdd: u.vdd, baud, state: st, emit: u.emit || [], on: u.on || [] }; part.cmp.uart = cmp;
      }
    }
    if (m.i2c !== undefined) {
      const ic = m.i2c; part.cmp.i2c = null;
      if (!ic || typeof ic !== 'object') E('model.i2c', 'i2c باید شیء باشد');
      else {
        const st = stateOf(ic.state), arrays = new Set(Object.keys(st).filter(k => Array.isArray(st[k]))), opt = { vars: propVars, state: st, arrays, pins: pinNames }, optW = { vars: propVars, state: Object.assign({ wr: 0 }, st), arrays, pins: pinNames };
        for (const k of ['sda', 'scl']) if (typeof ic[k] !== 'string' || (!pinNames.has(ic[k]) && !pinNames.has(normPin(ic[k])))) E('model.i2c.' + k, 'نام یک پایه‌ی موجود (مثلاً "SDA") لازم است');
        const addr = typeof ic.address === 'string' ? parseInt(ic.address) : ic.address; if (!Number.isInteger(addr) || addr < 1 || addr > 127) E('model.i2c.address', 'آدرس ۷بیتی ۱ تا ۱۲۷ (مثل "0x40")');
        const rw = ic.regWidth === undefined ? 1 : ic.regWidth; if (![1, 2, 4].includes(rw)) E('model.i2c.regWidth', 'regWidth (بایت در هر آدرس ثبات): ۱ (پیش‌فرض) ، ۲ (ثبات‌های ۱۶بیتی مثل INA219) یا ۴');
        const regs = []; if (!Array.isArray(ic.registers) || !ic.registers.length) E('model.i2c.registers', 'آرایه‌ی registers لازم است');
        else ic.registers.forEach((rg, i) => {
          const pp = 'model.i2c.registers[' + i + ']'; if (!rg || typeof rg !== 'object') { E(pp, 'هر رجیستر یک شیء است'); return; }
          const a = typeof rg.addr === 'string' ? parseInt(rg.addr) : rg.addr, bytes = rg.bytes === undefined ? 1 : rg.bytes; if (!Number.isInteger(a) || a < 0 || a > 255) { E(pp + '.addr', 'آدرس رجیستر ۰ تا ۲۵۵'); return; } if (![1, 2, 3, 4].includes(bytes)) { E(pp + '.bytes', 'bytes: ۱ تا ۴'); return; }
          if (regs.some(q => a < q.addr + Math.ceil(q.bytes / rw) && q.addr < a + Math.ceil(bytes / rw))) { E(pp + '.addr', 'رجیستر با رجیستر دیگر هم‌پوشانی دارد'); return; }
          let vf = null; if (rg.value !== undefined) { const r = exprCompile(String(rg.value), opt); if (!r.ok) E(pp + '.value', r.error); else vf = r.fn; }
          if (rg.store !== undefined && (typeof rg.store !== 'string' || !Object.prototype.hasOwnProperty.call(st, rg.store) || Array.isArray(st[rg.store]))) E(pp + '.store', '«store» باید نام یک متغیر عددی در state باشد');
          if (!vf && rg.store === undefined) W(pp, 'رجیستر نه value دارد نه store؛ همیشه ۰ می‌خواند');
          regs.push({ addr: a, bytes, endian: rg.endian === 'little' ? 'little' : 'big', vf, store: rg.store, writable: !!rg.writable, signed: !!rg.signed, onWrite: stmts(rg.onWrite, pp + '.onWrite', optW), name: String(rg.name || '') });
        });
        part.model.i2c = { sda: ic.sda, scl: ic.scl, address: addr, registers: ic.registers, state: st, regWidth: rw }; part.cmp.i2c = { sda: ic.sda, scl: ic.scl, address: addr, regs, state: st, rw };
      }
    }
  }
  if (part.symbol.kind === 'package' && !part.symbol.pk) { /* خطا قبلاً گزارش شد */ } else if (part.symbol.pk && part.symbol.pk.kind !== 'MODULE') validatePackagePins(part, E);
  validateExtras(o, part, E, W, pinNames);
  if (part.pins.length && !errors.length) { part.pins.forEach(p => { if (p.kind === 'pwr') p.kind = 'io'; }); layoutPart(part); }
  return { ok: errors.length === 0, errors, warnings, part: errors.length ? null : part, raw: o };
}
function partLabel(part, c) { const t = (part.symbol && part.symbol.subtitle) || ''; return t ? t.replace(/\{(\w+)\}/g, (m, k) => c.props[k] !== undefined ? String(c.props[k]) : m) : ''; }
function registerPart(raw, opts) {
  opts = opts || {}; const r = validatePart(raw); if (!r.ok) return { ok: false, errors: r.errors, warnings: r.warnings };
  const part = r.part, prev = PARTS.get(part.type);
  DEFS[part.type] = {
    type: part.type, label: part.label, group: PART_GROUPS.includes(part.group) ? part.group : 'custom', prefix: part.prefix, custom: true, plugin: 'parts', part, dyn: (sim, c) => partDyn(sim, c),
    pins: part.pins.map(p => { const o = { x: p.x, y: p.y, n: p.n, kind: p.kind === 'gnd' ? 'gnd' : undefined, side: p.side, hidden: p.hidden, pnum: p.num }; if (part.mcuProfile) { o.kind = p.kind === 'gnd' ? 'gnd' : p.kind === 'v5' ? 'v5' : p.kind === 'v33' ? 'v33' : part.gpioOf[p.n] !== undefined ? 'io' : 'nc'; if (part.gpioOf[p.n] !== undefined) o.num = part.gpioOf[p.n]; } return o; }), bb: part.bb,
    props: part.props.map(pr => P(pr.key, pr.label, pr.type, pr.def, Object.assign({}, pr.unit ? { unit: pr.unit } : {}, pr.min !== undefined ? { min: pr.min, max: pr.max } : {}, pr.options ? { opts: pr.options.map(op => [op.value, op.label]) } : {}))),
    lbl: c => partLabel(part, c)
  };
  if (part.mcuProfile) { DEFS[part.type].board = part.mcuProfile; DEFS[part.type].group = 'mcu'; if (!DEFS[part.type].props.some(p => p.key === 'code')) DEFS[part.type].props.unshift(P('code', 'کد', 'code', '')); DEFS[part.type].vcc = part.mcuProfile.vcc; }
  PARTS.set(part.type, { raw: JSON.parse(JSON.stringify(r.raw)), part });
  if (typeof PARTS_HOOK === 'function') PARTS_HOOK(part.type, false);
  return { ok: true, type: part.type, replaced: !!prev, errors: [], warnings: r.warnings };
}
function unregisterPart(type) { if (!PARTS.has(type)) return false; PARTS.delete(type); delete DEFS[type]; if (typeof PARTS_HOOK === 'function') PARTS_HOOK(type, true); return true; }
function listParts() { return Array.from(PARTS.values()).map(p => ({ type: p.part.type, label: p.part.label, group: p.part.group, pins: p.part.pins.map(q => q.n), models: Object.keys(p.part.model) })); }
function partsUsedBy(S) { const used = new Set(), visit = t => { const p = PARTS.get(t); if (!p || used.has(t)) return; used.add(t); ((p.part.model.subckt && p.part.model.subckt.components) || []).forEach(cc => visit(cc.type)); }; for (const c of S.comps) visit(c.type); return Array.from(used).map(t => PARTS.get(t).raw); }
