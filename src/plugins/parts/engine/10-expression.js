/* ---------------- A) عبارت ---------------- */
const EX_SI = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, m: 1e-3, k: 1e3, g: 1e9, t: 1e12 };
const EX_OPS = ['**', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '++', '--'];
function exTokens(src) {
  const t = [], s = String(src); let i = 0;
  while (i < s.length) {
    const ch = s[i]; if (/\s/.test(ch)) { i++; continue; }
    let m, rest = s.slice(i);
    if ((m = rest.match(/^0[xX][0-9a-fA-F]+/))) { t.push({ k: 'num', v: parseInt(m[0], 16), s: i, e: i + m[0].length }); i += m[0].length; continue; }
    if ((m = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/))) {
      const st = i; let v = parseFloat(m[0]); i += m[0].length; const r2 = s.slice(i); let sm;
      if ((sm = r2.match(/^(meg|mil)/i))) { v *= sm[1].toLowerCase() === 'meg' ? 1e6 : 25.4e-6; i += sm[1].length; }
      else if ((sm = r2.match(/^[fpnuµmkgtFPNUMKGT](?![a-zA-Z0-9_]*\()/))) { v *= EX_SI[sm[0].toLowerCase()]; i++; }
      const un = s.slice(i).match(/^[A-Za-zµΩ]*/); i += un[0].length; t.push({ k: 'num', v, s: st, e: i }); continue;
    }
    if ((m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/))) { t.push({ k: 'id', v: m[0], s: i, e: i + m[0].length }); i += m[0].length; continue; }
    if (ch === '"' || ch === "'") { const j = s.indexOf(ch, i + 1); if (j < 0) throw new Error('رشته بسته نشده است'); t.push({ k: 'str', v: s.slice(i + 1, j), s: i, e: j + 1 }); i = j + 1; continue; }
    const op2 = EX_OPS.find(o => rest.startsWith(o)); if (op2) { t.push({ k: 'op', v: op2, s: i, e: i + op2.length }); i += op2.length; continue; }
    if ('+-*/%^<>!?:,()[]=&|;'.includes(ch)) { t.push({ k: 'op', v: ch, s: i, e: i + 1 }); i++; continue; }
    throw new Error('نویسه‌ی نامعتبر «' + ch + '» در عبارت');
  }
  return t;
}
const EX_PINFN = new Set(['v', 'in', 'rising', 'falling', 'changed', 'conn', 'same']);   // conn(P): پایه وصل است؟ ؛ same(A,B): دو پایه روی یک گره‌اند؟ (تشخیص اتصال کوتاه/باز)
function exParse(tokens, src) {
  let p = 0; const peek = () => tokens[p], next = () => tokens[p++];
  const err = m => { throw new Error(m); };
  const expect = v => { const t = next(); if (!t || t.k !== 'op' || t.v !== v) err('«' + v + '» انتظار می‌رفت'); };
  function pinArg() { const t0 = peek(); if (!t0) err('نام پایه انتظار می‌رفت'); let a = t0.s, e = a, d = 0; while (peek()) { const t = peek(); if (t.k === 'op' && d === 0 && (t.v === ',' || t.v === ')')) break; if (t.k === 'op' && t.v === '(') d++; if (t.k === 'op' && t.v === ')') d--; e = t.e; p++; } return src.slice(a, e).trim(); }
  function primary() {
    const t = next(); if (!t) err('عبارت ناقص است');
    if (t.k === 'num') return { t: 'num', v: t.v }; if (t.k === 'str') return { t: 'str', v: t.v };
    if (t.k === 'op' && t.v === '(') { const e = expr(0); expect(')'); return e; }
    if (t.k === 'op' && (t.v === '-' || t.v === '+' || t.v === '!')) return { t: 'un', op: t.v, a: expr(6) };
    if (t.k === 'id') {
      const nm = t.v;
      if (peek() && peek().k === 'op' && peek().v === '(') {
        next(); const f = nm.toLowerCase(), args = [];
        if (EX_PINFN.has(f)) { for (;;) { args.push({ t: 'pin', name: pinArg() }); if (peek() && peek().v === ',') { next(); continue; } break; } expect(')'); return { t: 'call', f, args }; }
        if (!(peek() && peek().v === ')')) for (;;) { args.push(expr(0)); if (peek() && peek().v === ',') { next(); continue; } break; }
        expect(')'); return { t: 'call', f, args };
      }
      if (peek() && peek().k === 'op' && peek().v === '[') { next(); const ix = expr(0); expect(']'); return { t: 'idx', name: nm, ix }; }
      return { t: 'var', name: nm };
    }
    err('نشانه‌ی نامعتبر «' + t.v + '»');
  }
  const BIN = { '||': 1, '|': 1, '&&': 2, '&': 2, '==': 3, '!=': 3, '<': 3, '>': 3, '<=': 3, '>=': 3, '+': 4, '-': 4, '*': 5, '/': 5, '%': 5, '^': 7, '**': 7 };
  function expr(minp) {
    let l = primary();
    for (;;) {
      const t = peek(); if (!t || t.k !== 'op') break;
      if (t.v === '?' && minp <= 0) { next(); const a = expr(0); expect(':'); const b = expr(0); l = { t: 'cond', c: l, a, b }; continue; }
      const pr = BIN[t.v]; if (pr === undefined || pr < minp) break;
      next(); const r = (t.v === '^' || t.v === '**') ? expr(pr) : expr(pr + 1); l = { t: 'bin', op: t.v, a: l, b: r };
    }
    return l;
  }
  return { expr: () => expr(0), done: () => p >= tokens.length, peek, next, pos: () => p, expect, err };
}
const EX_M1 = { abs: Math.abs, sqrt: x => Math.sqrt(Math.max(x, 0)), exp: x => Math.exp(Math.min(x, 80)), ln: x => Math.log(Math.max(x, 1e-300)), log: x => Math.log(Math.max(x, 1e-300)), log10: x => Math.log10(Math.max(x, 1e-300)), sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: x => Math.asin(clamp(x, -1, 1)), acos: x => Math.acos(clamp(x, -1, 1)), atan: Math.atan, sinh: x => Math.sinh(clamp(x, -50, 50)), cosh: x => Math.cosh(clamp(x, -50, 50)), tanh: Math.tanh, floor: Math.floor, ceil: Math.ceil, round: Math.round, trunc: Math.trunc, sign: x => x > 0 ? 1 : x < 0 ? -1 : 0, step: x => x > 0 ? 1 : 0, not: x => x ? 0 : 1 };
const EX_BUILTIN_VARS = new Set(['pi', 'e', 'vt', 'time', 't', 'dt', 'temp', 'vdd', 'true', 'false', 'inf']);
function exBuild(ast, opt, meta) {
  const st = opt.state || null, props = opt.vars || new Set(), arrays = opt.arrays || new Set(), pins = opt.pins || null;
  const chkPin = nm => { if (pins && !pins.has(nm) && !pins.has(normPin(nm))) throw new Error('پایه‌ی ناشناخته «' + nm + '»'); meta.nodes.add(nm); return nm; };
  const E = n => {
    switch (n.t) {
      case 'num': { const v = n.v; return () => v; }
      case 'str': throw new Error('رشته فقط داخل table() مجاز است');
      case 'pin': throw new Error('نام پایه فقط داخل V()/in()/rising()… مجاز است');
      case 'var': {
        const nm = n.name; meta.vars.add(nm);
        if (st && Object.prototype.hasOwnProperty.call(st, nm)) return c => c.S[nm];
        if (props.has(nm)) return c => c.P[nm];
        switch (nm) { case 'pi': return () => Math.PI; case 'e': return () => Math.E; case 'vt': return c => c.vt; case 'time': case 't': return c => c.t; case 'dt': return c => c.dt; case 'temp': return c => c.temp; case 'vdd': return c => c.vdd; case 'true': return () => 1; case 'false': return () => 0; case 'inf': return () => 1e30; }
        throw new Error('متغیر ناشناخته «' + nm + '» (باید ویژگی یا state باشد)');
      }
      case 'idx': { const nm = n.name; if (!arrays.has(nm)) throw new Error('آرایه‌ی «' + nm + '» در state تعریف نشده'); const ix = E(n.ix); return c => { const a = c.S[nm]; const v = a[Math.floor(ix(c))]; return v === undefined ? 0 : v; }; }
      case 'un': { const a = E(n.a); return n.op === '-' ? c => -a(c) : n.op === '!' ? c => a(c) ? 0 : 1 : a; }
      case 'cond': { const k = E(n.c), a = E(n.a), b = E(n.b); return c => k(c) ? a(c) : b(c); }
      case 'bin': {
        const a = E(n.a), b = E(n.b);
        switch (n.op) {
          case '+': return c => a(c) + b(c); case '-': return c => a(c) - b(c); case '*': return c => a(c) * b(c);
          case '/': return c => { const d = b(c); return d === 0 ? 0 : a(c) / d; }; case '%': return c => { const d = b(c); return d === 0 ? 0 : a(c) % d; };
          case '^': case '**': return c => { const r = Math.pow(a(c), b(c)); return isFinite(r) ? r : 0; };
          case '<': return c => a(c) < b(c) ? 1 : 0; case '>': return c => a(c) > b(c) ? 1 : 0; case '<=': return c => a(c) <= b(c) ? 1 : 0; case '>=': return c => a(c) >= b(c) ? 1 : 0;
          case '==': return c => Math.abs(a(c) - b(c)) < 1e-12 ? 1 : 0; case '!=': return c => Math.abs(a(c) - b(c)) < 1e-12 ? 0 : 1;
          case '&&': case '&': return c => a(c) && b(c) ? 1 : 0; case '||': case '|': return c => a(c) || b(c) ? 1 : 0;
        } throw new Error('عملگر نامعتبر ' + n.op);
      }
      case 'call': {
        const f = n.f, args = n.args;
        if (f === 'v') { if (args.length < 1 || args.length > 2) throw new Error('V() یک یا دو پایه می‌گیرد'); const a = chkPin(args[0].name), b = args[1] ? chkPin(args[1].name) : null; return b ? c => c.V(a) - c.V(b) : c => c.V(a); }
        if (f === 'in') { if (args.length !== 1) throw new Error('in() یک پایه می‌گیرد'); const a = chkPin(args[0].name); return c => c.In(a); }
        if (f === 'rising' || f === 'falling' || f === 'changed') { if (args.length !== 1) throw new Error(f + '() یک پایه می‌گیرد'); const a = chkPin(args[0].name); return c => c.Edge(a, f); }
        if (f === 'conn') { if (args.length !== 1) throw new Error('conn() یک پایه می‌گیرد'); const a = chkPin(args[0].name); return c => c.Conn(a); }
        if (f === 'same') { if (args.length !== 2) throw new Error('same() دو پایه می‌گیرد'); const a = chkPin(args[0].name), b2 = chkPin(args[1].name); return c => c.Same(a, b2); }
        if (f === 'table' || f === 'pwl') {
          if (args.length !== 2 || args[1].t !== 'str') throw new Error(f + '(x, "x1:y1,x2:y2,...") — جدول باید رشته‌ی ثابت باشد');
          const pts = args[1].v.split(',').map(s => s.trim().split(':').map(Number)).filter(a => a.length === 2 && isFinite(a[0]) && isFinite(a[1])).sort((a, b) => a[0] - b[0]); if (pts.length < 2) throw new Error('جدول حداقل دو نقطه می‌خواهد');
          const x = E(args[0]); return c => { const v = x(c); if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (v - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
        }
        const A = args.map(E), need = k => { if (A.length !== k) throw new Error(f + '() ' + k + ' آرگومان می‌گیرد'); };
        if (EX_M1[f]) { need(1); const g = EX_M1[f], a = A[0]; return c => g(a(c)); }
        switch (f) {
          case 'min': if (!A.length) throw new Error('min() آرگومان می‌خواهد'); return c => Math.min(...A.map(a => a(c)));
          case 'max': if (!A.length) throw new Error('max() آرگومان می‌خواهد'); return c => Math.max(...A.map(a => a(c)));
          case 'pow': { need(2); return c => { const r = Math.pow(A[0](c), A[1](c)); return isFinite(r) ? r : 0; }; }
          case 'atan2': need(2); return c => Math.atan2(A[0](c), A[1](c)); case 'hypot': need(2); return c => Math.hypot(A[0](c), A[1](c));
          case 'mod': need(2); return c => { const d = A[1](c); return d === 0 ? 0 : A[0](c) % d; };
          case 'xor': need(2); return c => (A[0](c) ? 1 : 0) !== (A[1](c) ? 1 : 0) ? 1 : 0; case 'and': need(2); return c => A[0](c) && A[1](c) ? 1 : 0; case 'or': need(2); return c => A[0](c) || A[1](c) ? 1 : 0;
          case 'clamp': case 'limit': need(3); return c => clamp(A[0](c), A[1](c), A[2](c));
          case 'if': need(3); return c => A[0](c) ? A[1](c) : A[2](c);
          case 'rand': need(0); return c => (c.rnd || Math.random)();
          case 'bit': need(2); return c => (Math.floor(A[0](c)) >> Math.floor(A[1](c))) & 1;
        }
        throw new Error('تابع ناشناخته «' + f + '»');
      }
    }
    throw new Error('گره‌ی نامعتبر');
  };
  return E(ast);
}
function exprCompile(src, opt) {
  opt = opt || {}; const meta = { nodes: new Set(), vars: new Set() };
  try {
    const tokens = exTokens(src); if (!tokens.length) throw new Error('عبارت خالی است');
    const ps = exParse(tokens, String(src)), ast = ps.expr(); if (!ps.done()) ps.err('عبارت اضافه بعد از «' + (ps.peek().v) + '»');
    return { ok: true, fn: exBuild(ast, opt, meta), nodes: meta.nodes, vars: meta.vars, src: String(src) };
  } catch (e) { return { ok: false, error: e.message, src: String(src) }; }
}
function stmtCompile(src, opt) {
  opt = opt || {}; const st = opt.state || {}, meta = { nodes: new Set(), vars: new Set() };
  try {
    const tokens = exTokens(src); if (!tokens.length) throw new Error('دستور خالی است');
    const ps = exParse(tokens, String(src)), t0 = ps.next(); if (!t0 || t0.k !== 'id') throw new Error('دستور باید با نام متغیر شروع شود');
    const nm = t0.v; let ixFn = null;
    if (ps.peek() && ps.peek().v === '[') { ps.next(); const ix = ps.expr(); ps.expect(']'); ixFn = exBuild(ix, opt, meta); if (!Array.isArray(st[nm])) throw new Error('آرایه‌ی «' + nm + '» در state تعریف نشده'); }
    else if (!Object.prototype.hasOwnProperty.call(st, nm) || Array.isArray(st[nm])) throw new Error('متغیر «' + nm + '» باید در state (عدد) تعریف شده باشد');
    const op = ps.next(); if (!op || op.k !== 'op') throw new Error('«=» انتظار می‌رفت');
    let rhs;
    if (op.v === '++' || op.v === '--') rhs = () => 1; else { if (!['=', '+=', '-=', '*=', '/='].includes(op.v)) throw new Error('عملگر انتساب نامعتبر «' + op.v + '»'); const e = ps.expr(); rhs = exBuild(e, opt, meta); }
    if (!ps.done()) ps.err('عبارت اضافه در انتهای دستور');
    const o = op.v === '++' ? '+=' : op.v === '--' ? '-=' : op.v, fin = v => (isFinite(v) ? v : 0);
    const apply = (cur, r) => fin(o === '=' ? r : o === '+=' ? cur + r : o === '-=' ? cur - r : o === '*=' ? cur * r : (r === 0 ? 0 : cur / r));
    const fn = ixFn ? c => { const a = c.S[nm], i = Math.floor(ixFn(c)); if (i >= 0 && i < a.length) a[i] = apply(a[i], rhs(c)); } : c => { c.S[nm] = apply(c.S[nm], rhs(c)); };
    return { ok: true, fn, nodes: meta.nodes, src: String(src) };
  } catch (e) { return { ok: false, error: e.message, src: String(src) }; }
}
