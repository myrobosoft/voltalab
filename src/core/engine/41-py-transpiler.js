/* =====================================================================
   میکروکنترلر (Arduino Uno / ESP32)
   ===================================================================== */

function maskGeneric(src, mode) {
  const strs = []; let s = '', i = 0; const n = src.length;
  const push = lit => { s += '\u0001' + strs.length + '\u0002'; strs.push(lit); };
  while (i < n) {
    const ch = src[i], nx = src[i + 1];
    if (mode === 'js' && ch === '/' && nx === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (mode === 'js' && ch === '/' && nx === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') s += '\n'; i++; } i += 2; continue; }
    if (mode === 'py' && ch === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    let q = ch, fstr = false, j = i;
    if (mode === 'py' && /[fFrRbBuU]/.test(ch) && (nx === '"' || nx === "'") && !/\w/.test(src[i - 1] || ' ')) { fstr = /[fF]/.test(ch); q = nx; j = i + 1; }
    if (q === '"' || q === "'" || (mode === 'js' && q === '`')) {
      if (mode === 'py' && src.substr(j, 3) === q.repeat(3)) {
        const end = src.indexOf(q.repeat(3), j + 3), body = src.slice(j + 3, end < 0 ? n : end);
        push('`' + body.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`'); s += body.split('\n').slice(1).map(() => '').join(''); i = end < 0 ? n : end + 3; continue;
      }
      let k = j + 1, lit = '';
      while (k < n && src[k] !== q && (src[k] !== '\n' || q === '`')) { if (src[k] === '\\') { lit += src[k] + (src[k + 1] || ''); k += 2; continue; } lit += src[k]; k++; }
      k++;
      if (fstr) push('`' + lit.replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\{\{/g, '\u0003').replace(/\}\}/g, '\u0004').replace(/\{([^}]*)\}/g, (m, e) => { e = e.replace(/!r$|!s$/, ''); const fm = e.match(/^(.*?):([^:]*)$/); if (fm && !/[()\[\]'"]/.test(fm[2])) return '${__fs(' + pyOps(fm[1]) + ', ' + JSON.stringify(fm[2]) + ')}'; return '${' + pyOps(e) + '}'; }).replace(/\u0003/g, '{').replace(/\u0004/g, '}') + '`');
      else push(q + lit + q);
      i = k; continue;
    }
    s += ch; i++;
  }
  return { s, strs };
}
const PY_MODS = new Set(['machine', 'time', 'utime', 'math', 'random', 'sys', 'gc', 'micropython', 'esp', 'esp32', 'os', 'network', 'ujson', 'json', 'dht', 'neopixel', 'ssd1306']);
function pyRecvStart(t, j) {
  while (j > 0) {
    const c = t[j - 1];
    if (/[\w$.]/.test(c)) j--; else if (c === '\u0002') { const k = t.lastIndexOf('\u0001', j - 1); if (k < 0) break; j = k; }
    else if (c === ')' || c === ']') { const oc = c === ')' ? '(' : '[', cc = c; let d = 0, k = j - 1; for (; k >= 0; k--) { if (t[k] === cc) d++; else if (t[k] === oc) { d--; if (d === 0) break; } } if (k < 0) break; j = k; }
    else break;
  } return j;
}
function pyTuples(s) {
  const KW = new Set(['return', 'in', 'and', 'or', 'not', 'if', 'elif', 'while', 'is', 'yield', 'else', 'lambda']);
  let r = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '(') {
      const j = matchParen(s, i); if (j < 0) { r += s.slice(i); break; }
      const before = s.slice(0, i).replace(/\s+$/, ''), prev = before.slice(-1); let isCall = false;
      if (/[\w$\])]/.test(prev)) { const wm = before.match(/([A-Za-z_]\w*)$/); isCall = !(wm && KW.has(wm[1])); }
      const inner = pyTuples(s.slice(i + 1, j));
      r += (!isCall && splitTop(inner, ',').length > 1) ? '[' + inner + ']' : '(' + inner + ')'; i = j + 1;
    } else { r += c; i++; }
  } return r;
}
function pyIndex(t) {
  for (let guard = 0; guard < 30; guard++) {
    let hit = false;
    for (let i = 0; i < t.length; i++) {
      if (t[i] !== '[') continue; const prev = t.slice(0, i).replace(/\s+$/, '').slice(-1); if (!/[\w$\])\u0002]/.test(prev)) continue;
      let d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '[') d++; else if (t[j] === ']') { d--; if (d === 0) break; } } if (j >= t.length) continue;
      const inner = t.slice(i + 1, j), after = t.slice(j + 1); if (/^\s*=(?!=)/.test(after)) continue;
      const parts = splitTop(inner, ':'), rs = pyRecvStart(t, i); if (rs === i) continue; const recv = t.slice(rs, i);
      if (parts.length >= 2) { t = t.slice(0, rs) + '__slice(' + recv + ', ' + (parts[0].trim() || 'undefined') + ', ' + (parts[1].trim() || 'undefined') + ', ' + (parts[2] && parts[2].trim() || 'undefined') + ')' + after; hit = true; break; }
      if (/^\s*-/.test(inner)) { t = t.slice(0, rs) + '__idx(' + recv + ', ' + inner + ')' + after; hit = true; break; }
    } if (!hit) break;
  } return t;
}
function pyKw(t) {
  let out = '', i = 0; const stack = [];
  while (i < t.length) {
    const ch = t[i];
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch); else if (ch === ')' || ch === ']' || ch === '}') stack.pop();
    if (stack[stack.length - 1] === '(' && /[A-Za-z_]/.test(ch) && !/[\w.$]/.test(t[i - 1] || ' ')) {
      let k = i; while (k < t.length && /\w/.test(t[k])) k++;
      const prev = out.replace(/\s+$/, '').slice(-1), am = t.slice(k).match(/^\s*=(?!=)\s*/);
      if ((prev === '(' || prev === ',') && am) {
        const vs = k + am[0].length; let d = 0, e = vs;
        for (; e < t.length; e++) { const c2 = t[e]; if ('([{'.includes(c2)) d++; else if (')]}'.includes(c2)) { if (d === 0) break; d--; } else if (c2 === ',' && d === 0) break; }
        out += '__K("' + t.slice(i, k) + '", ' + pyKw(t.slice(vs, e)).trim() + ')'; i = e; continue;
      }
    }
    out += ch; i++;
  } return out;
}
function pyFloorDiv(t) {
  for (let guard = 0; guard < 40; guard++) {
    const i = t.indexOf('//'); if (i < 0) break;
    let e = i; while (e > 0 && /\s/.test(t[e - 1])) e--; let ls = pyRecvStart(t, e);
    for (;;) { let k = ls; while (k > 0 && /\s/.test(t[k - 1])) k--; if (k > 0 && /[*%]/.test(t[k - 1]) && t[k - 2] !== '*') { let k2 = k - 1; while (k2 > 0 && /\s/.test(t[k2 - 1])) k2--; ls = pyRecvStart(t, k2); } else break; }
    let j = i + 2; while (j < t.length && /\s/.test(t[j])) j++; const rs = j;
    while (j < t.length && /[\w$.]/.test(t[j])) j++;
    while (j < t.length && (t[j] === '(' || t[j] === '[')) { const oc = t[j], cc = oc === '(' ? ')' : ']'; let d = 0, k = j; for (; k < t.length; k++) { if (t[k] === oc) d++; else if (t[k] === cc) { d--; if (d === 0) break; } } if (k >= t.length) break; j = k + 1; while (j < t.length && /[\w$.]/.test(t[j])) j++; }
    t = t.slice(0, ls) + 'Math.floor(' + t.slice(ls, e) + ' / __nz(' + t.slice(rs, j) + '))' + t.slice(j);
  } return t;
}
/* تقسیم/باقی‌مانده بر صفر → ZeroDivisionError مثل پایتون (در جاوااسکریپت Infinity/NaN می‌شد): مقسوم‌علیه در __nz(...) پیچیده می‌شود */
function pyDivChecks(t) {
  let out = '', i = 0;
  while (i < t.length) {
    const c = t[i], p = t[i - 1], n = t[i + 1];
    if ((c === '/' || c === '%') && p !== '/' && n !== '/' && n !== '=' && p !== '*') {
      const before = t.slice(0, i).trimEnd(); if (c === '%' && /\u0002\s*$/.test(before)) { out += c; i++; continue; }   // 'fmt' % args
      let j = i + 1; while (j < t.length && /\s/.test(t[j])) j++; const rs = j;
      if (t[j] === '(' || t[j] === '[') { const oc = t[j], cc = oc === '(' ? ')' : ']'; let d = 0, k = j; for (; k < t.length; k++) { if (t[k] === oc) d++; else if (t[k] === cc) { d--; if (d === 0) break; } } j = k < t.length ? k + 1 : t.length; }
      else { while (j < t.length && /[\w$.]/.test(t[j])) j++; while (j < t.length && (t[j] === '(' || t[j] === '[')) { const oc = t[j], cc = oc === '(' ? ')' : ']'; let d = 0, k = j; for (; k < t.length; k++) { if (t[k] === oc) d++; else if (t[k] === cc) { d--; if (d === 0) break; } } if (k >= t.length) break; j = k + 1; while (j < t.length && /[\w$.]/.test(t[j])) j++; } }
      const rhs = t.slice(rs, j); if (!rhs || /^\d+(\.\d+)?$/.test(rhs) && +rhs !== 0) { out += c; i++; continue; }
      out += c + ' ' + '__nz(' + rhs + ')'; i = j; continue;
    }
    out += c; i++;
  } return out;
}
function pyOps(t) {
  t = t.replace(/\b(?:time|utime)\.(sleep_ms|sleep_us|sleep)\s*\(/g, '$1(')
    .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
    .replace(/\bis\s+not\s+null\b/g, '!= null').replace(/\bis\s+null\b/g, '== null')
    ;
  t = pyLambdas(t);
  t = pyFloorDiv(t); t = pyDivChecks(t);
  t = t.replace(/\[([^\[\]]+?)\s+for\s+(\w+(?:\s*,\s*\w+)*)\s+in\s+([^\[\]]+?)(?:\s+if\s+([^\[\]]+))?\]/g, (m, ex, v, it, cd) => '__iter(' + it + ')' + (cd ? '.filter((' + (v.includes(',') ? '[' + v + ']' : v) + ') => (' + cd + '))' : '') + '.map((' + (v.includes(',') ? '[' + v + ']' : v) + ') => (' + ex + '))');
  t = t.replace(/(\u0001\d+\u0002)\s*%\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|[A-Za-z_][\w.]*(?:\((?:[^()]|\([^()]*\))*\))?|\d+(?:\.\d+)?)/g, '__pyfmt($1, $2)');
  t = pyTuples(t);
  t = t.replace(/\.split\s*\(/g, '.split__py(').replace(/\.replace\s*\(/g, '.replace__py(').replace(/\.sort\s*\(/g, '.sort__py(').replace(/(\u0001\d+\u0002|[A-Za-z_]\w*)\.join\s*\(/g, '__join($1, ')
    .replace(/(\u0001\d+\u0002|\w+(?:\.\w+)*)\s+not\s+in\s+(\[[^\]]*\]|\w+(?:\.\w+)*)/g, '!__in($1, $2)').replace(/(\u0001\d+\u0002|\w+(?:\.\w+)*)\s+in\s+(\[[^\]]*\]|\w+(?:\.\w+)*)(?=\s*(?:\)|&&|\|\||:|,|$))/g, '__in($1, $2)').replace(/\b([A-Za-z_][\w]*(?:\.\w+)*)\.(get|keys|values|items|setdefault|update)\(\s*\)?/g, (m, o, n) => '__dm(' + o + ', "' + n + '"' + (m.endsWith(')') ? ')' : ', '))
    .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\s+/g, '!').replace(/\.append\s*\(/g, '.push(')

    .replace(/(?<![\w.])([\w.]+)\s*(<=|<|>=|>)\s*([\w.]+)\s*(<=|<|>=|>)\s*([\w.]+)/g, '($1 $2 $3 && $3 $4 $5)');
  t = pyIndex(t);
  return pyKw(t);
}
function pyReorder(body, sigs, isMethod) {
  for (const [name, params] of sigs) {
    if (!name) continue; const re = new RegExp(isMethod ? '\\.\\s*' + name + '\\s*\\(' : '(?<![\\w.$])' + name + '\\s*\\(', 'g'); let out = '', pos = 0, m;
    while ((m = re.exec(body))) {
      if (!isMethod && /(function\*|class|new)\s*$/.test(body.slice(Math.max(0, m.index - 10), m.index))) continue;
      const open = m.index + m[0].length - 1, close = matchParen(body, open); if (close < 0) continue; const inner = body.slice(open + 1, close);
      if (!inner.includes('__K(')) continue; const args = splitTop(inner, ',').map(x => x.trim()).filter(x => x !== ''), pos2 = [], kw = {};
      args.forEach(a => { const km = a.match(/^__K\("(\w+)",\s*([\s\S]*)\)$/); if (km) kw[km[1]] = km[2]; else pos2.push(a); });
      const res = pos2.slice(); for (const k in kw) { const idx = params.indexOf(k); if (idx < 0) throw new Error('آرگومان ناشناخته «' + k + '» برای ' + name + '()'); while (res.length < idx) res.push('undefined'); res[idx] = kw[k]; }
      out += body.slice(pos, open + 1) + res.join(', '); pos = close; re.lastIndex = close;
    } body = out + body.slice(pos);
  } return body;
}
/* عبارت شرطی پایتون داخل آرگومان/کروشه: f(a if c else b) → f((c) ? (a) : (b)) ؛ (سطح بالای دستور را بخش‌های دیگر مبدل انجام می‌دهند) */
function pyTernGroups(t) {
  const skipStr = (s, i) => { const q = s[i]; let j = i + 1; while (j < s.length && s[j] !== q) { if (s[j] === '\\') j++; j++; } return j; };
  const conv = e => {
    if (/\sfor\s|\blambda\b/.test(e)) return e; let d = 0, ifAt = -1, elseAt = -1;
    for (let i = 0; i < e.length; i++) { const c = e[i]; if (c === '"' || c === "'") { i = skipStr(e, i); continue; } if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (d === 0 && c === ' ') { if (ifAt < 0 && e.startsWith(' if ', i)) ifAt = i; else if (ifAt >= 0 && elseAt < 0 && e.startsWith(' else ', i)) elseAt = i; } }
    return ifAt < 0 || elseAt < 0 ? e : '(' + e.slice(ifAt + 4, elseAt) + ') ? (' + e.slice(0, ifAt) + ') : (' + e.slice(elseAt + 6) + ')';
  };
  const walk = s => { let out = '', i = 0; while (i < s.length) { const c = s[i]; if (c === '"' || c === "'") { const j = skipStr(s, i); out += s.slice(i, j + 1); i = j + 1; continue; }
    if (c === '(' || c === '[' || c === '{') { const close = c === '(' ? ')' : c === '[' ? ']' : '}'; let d = 0, j = i; for (; j < s.length; j++) { const cj = s[j]; if (cj === '"' || cj === "'") { j = skipStr(s, j); continue; } if (cj === c) d++; else if (cj === close) { d--; if (d === 0) break; } } out += c + splitTop(s.slice(i + 1, j), ',').map(p => conv(walk(p))).join(',') + close; i = j + 1; continue; } out += c; i++; } return out; };
  return walk(t);
}
/* ---- پایتون: دستور مرکب تک‌خطی (if x: break ، while c: f() ، else: y) → سرایند + بدنه‌ی تورفته ---- */
function pySplitInline(lines) {
  const out = [];
  for (const line of lines) {
    const m = /^(\s*)(if|elif|while|for|else|try|except|finally|with)\b/.exec(line); if (!m || /^\s*#/.test(line)) { out.push(line); continue; }
    let d = 0, colon = -1; for (let i = m[0].length; i < line.length; i++) { const c = line[i]; if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (d === 0 && c === ':') { colon = i; break; } }
    const head = colon < 0 ? '' : line.slice(0, colon + 1), rest = colon < 0 ? '' : line.slice(colon + 1).trim();
    if (colon < 0 || !rest || rest.startsWith('#') || /\blambda\b/.test(line.slice(m[0].length, colon))) { out.push(line); continue; }
    out.push(head); const pad = m[1] + '    '; splitTop(rest.replace(/\s+#.*$/, ''), ';').map(x => x.trim()).filter(Boolean).forEach(x => out.push(pad + x));
  }
  return out;
}
/* lambda a, b: expr → (function(a, b){return (expr);}) با پایان تنه در ویرگول/بستن‌ِ سطح بالا */
function pyLambdas(t) {
  let guard = 0; for (;;) {
    const m = /\blambda\b/.exec(t); if (!m || guard++ > 20) return t; const ps = m.index + m[0].length; let d = 0, c = -1;
    for (let i = ps; i < t.length; i++) { const ch = t[i]; if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--; else if (d === 0 && ch === ':') { c = i; break; } } if (c < 0) return t;
    let e = c + 1; d = 0; for (; e < t.length; e++) { const ch = t[e]; if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) { if (d === 0) break; d--; } else if (d === 0 && ch === ',') break; }
    t = t.slice(0, m.index) + '(function(' + t.slice(ps, c).trim() + '){return (' + t.slice(c + 1, e).trim() + ');})' + t.slice(e);
  }
}
function transpilePy(src) {
  const { s: ms, strs } = maskGeneric(src, 'py');
  const raw = pySplitInline(ms.split('\n')), out = [], blocks = [], fnNames = new Set(), sigs = new Map(), classNames = new Set(), methodNames = new Set(), sigsM = new Map();
  const scopes = [{ names: new Set(), globals: new Set(), params: new Set(), ph: 0, method: false }]; out.push('');
  const top = () => scopes[scopes.length - 1], inMethod = () => scopes.some(x => x.method);
  const reg = n => { const sc = top(); if (sc.globals.has(n)) scopes[0].names.add(n); else if (!sc.params.has(n)) sc.names.add(n); };
  const closeB = b => { if (b.func) { const sc = scopes.pop(); out[sc.ph] = sc.names.size ? 'let ' + [...sc.names].join(', ') + ';' : ''; } };
  const selfFix = t => inMethod() ? t.replace(/\bsuper\(\)\.__init__\s*\(/g, 'super(').replace(/\bsuper\(\)\./g, 'super.').replace(/\bself\b/g, 'this') : t;
  for (let li = 0; li < raw.length; li++) {
    const line = raw[li];
    if (!line.trim()) { out.push(''); continue; }
    const ind = line.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length; let t = line.trim(); if (/\sif\s[\s\S]*\selse\s/.test(t)) t = pyTernGroups(t);
    const isCont = /^(elif\b|else\s*:|except\b|finally\s*:)/.test(t); let merged = false;
    while (blocks.length && blocks[blocks.length - 1].indent >= ind) {
      const b = blocks.pop();
      if (isCont && b.indent === ind && (b.kind === 'if' || b.kind === 'try')) merged = true; else { out.push('}'); closeB(b); }
    }
    let m;
    if ((m = t.match(/^(?:from\s+([\w.]+)\s+import\s+(.+)|import\s+(.+))$/))) {
      const lst = m[1] ? [m[1]] : m[3].split(',').map(x => x.trim().split(/\s+/)[0]);
      for (const md of lst) { const root = md.split('.')[0]; if (!PY_MODS.has(root)) throw new Error('ماژول «' + root + '» در MicroPython شبیه‌ساز پشتیبانی نمی‌شود (پشتیبانی: ' + [...PY_MODS].join(', ') + ').'); }
      if (m[1]) { for (const part of m[2].replace(/[()]/g, '').split(',').map(x => x.trim()).filter(Boolean)) { const am = part.match(/^(\w+)(?:\s+as\s+(\w+))?$/); if (!am) continue; if (am[1] === '*') continue; out.push('const ' + (am[2] || am[1]) + ' = ' + m[1].replace(/^u/, '') .replace(/^(time|machine|math|random|network|dht|neopixel|ssd1306|gc|sys|os|micropython|esp|esp32)$/, '$1').replace(/^json$/, 'ujson') + '.' + am[1] + ';'); } }
      else for (const part of m[3].split(',').map(x => x.trim())) { const am = part.match(/^([\w.]+)\s+as\s+(\w+)$/); if (am) out.push('const ' + am[2] + ' = ' + am[1] + ';'); else out.push(''); }
      continue;
    }
    if (/^(with|async|await)\b/.test(t)) throw new Error('دستور «' + t.split(/\s/)[0] + '» پشتیبانی نمی‌شود.');
    if ((m = t.match(/^class\s+(\w+)\s*(?:\(\s*(\w+)?\s*\))?\s*:$/))) { classNames.add(m[1]); out.push('class ' + m[1] + (m[2] && m[2] !== 'object' ? ' extends ' + m[2] : '') + ' {'); blocks.push({ indent: ind, kind: 'class', base: m[2] && m[2] !== 'object' ? m[2] : null }); continue; }
    if (/^global\s/.test(t)) { t.slice(7).split(',').forEach(n => { n = n.trim(); top().globals.add(n); top().names.delete(n); scopes[0].names.add(n); }); out.push(''); continue; }
    if (t === 'pass') { out.push(';'); continue; }
    if (/^@/.test(t)) { out.push(''); continue; }
    const parent = blocks[blocks.length - 1];
    if ((m = t.match(/^def\s+(\w+)\s*\((.*)\)\s*(?:->\s*[^:]+)?:$/))) {
      const isM = parent && parent.kind === 'class'; const names = [], list = [];
      splitTop(m[2], ',').map(x => x.trim()).filter(Boolean).forEach((x, idx) => { const dm = x.match(/^(\w+)\s*(?::\s*[\w.\[\], ]+)?\s*(=.*)?$/); if (!dm) throw new Error('پارامتر نامعتبر: ' + x); if (isM && idx === 0 && dm[1] === 'self') return; names.push(dm[1]); list.push(dm[1] + (dm[2] ? ' ' + dm[2] : '')); });
      if (isM) {
        if (m[1] === '__init__') {
          let needSuper = !!parent.base; if (needSuper) for (let k = li + 1; k < raw.length; k++) { const l2 = raw[k]; if (!l2.trim()) continue; const i2 = l2.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length; if (i2 <= ind) break; if (/super\(\)\.__init__/.test(l2)) { needSuper = false; break; } }
          out.push('constructor(' + list.join(', ') + ') {' + (needSuper ? ' super();' : ''));
          const cn = [...classNames].pop(); sigs.set(cn, names);
        } else { out.push('*' + m[1] + '(' + list.join(', ') + ') {'); methodNames.add(m[1]); if (!sigsM.has(m[1])) sigsM.set(m[1], names); else if (JSON.stringify(sigsM.get(m[1])) !== JSON.stringify(names)) sigsM.set(m[1], null); }
      } else { fnNames.add(m[1]); out.push('function* ' + m[1] + '(' + list.join(', ') + ') {'); sigs.set(m[1], names); }
      scopes.push({ names: new Set(), globals: new Set(), params: new Set(names), ph: out.length, method: !!isM }); out.push('');
      blocks.push({ indent: ind, func: true, kind: 'def' }); continue;
    }
    if ((m = t.match(/^for\s+(.+?)\s+in\s+(.+):$/))) {
      const v = m[1].trim().replace(/^\((.*)\)$/, '$1'), it = selfFix(pyOps(m[2].trim())); let head;
      const rm = it.match(/^range\s*\((.*)\)$/);
      if (rm && !v.includes(',')) { const a = splitTop(rm[1], ',').map(x => x.trim()); const [lo, hi, st] = a.length === 1 ? ['0', a[0], '1'] : [a[0], a[1], a[2] || '1']; head = 'for (let ' + v + ' = ' + lo + '; ' + v + (/^-/.test(st) ? ' > ' : ' < ') + hi + '; ' + v + ' += ' + st + ') {'; }
      else { const vv = v.replace(/[()]/g, c => c === '(' ? '[' : ']'); head = 'for (const ' + (v.includes(',') ? '[' + vv + ']' : vv) + ' of __iter(' + it + ')) {'; }
      out.push(head); blocks.push({ indent: ind, kind: 'loop' }); continue;
    }
    if ((m = t.match(/^(if|elif|while)\s+(.+):$/))) {
      const cond = selfFix(pyOps(m[2]));
      if (m[1] === 'if') { out.push('if (' + cond + ') {'); blocks.push({ indent: ind, kind: 'if' }); }
      else if (m[1] === 'elif') { out.push((merged ? '} ' : '') + 'else if (' + cond + ') {'); blocks.push({ indent: ind, kind: 'if' }); }
      else { out.push('while (' + cond + ') {'); blocks.push({ indent: ind, kind: 'loop' }); }
      continue;
    }
    if (/^else\s*:$/.test(t)) { out.push((merged ? '} ' : '') + 'else {'); blocks.push({ indent: ind, kind: 'if' }); continue; }
    if (/^try\s*:$/.test(t)) { out.push('try {'); blocks.push({ indent: ind, kind: 'try' }); continue; }
    if ((m = t.match(/^except\b(.*):$/))) { const am = m[1].match(/\bas\s+(\w+)/); out.push((merged ? '} ' : '') + 'catch (' + (am ? am[1] : '__e') + ') {'); blocks.push({ indent: ind, kind: 'try' }); continue; }
    if (/^finally\s*:$/.test(t)) { out.push((merged ? '} ' : '') + 'finally {'); blocks.push({ indent: ind, kind: 'try' }); continue; }
    if ((m = t.match(/^raise\b\s*(.*)$/))) { out.push('throw new Error(' + (selfFix(pyOps(m[1])) || '"error"') + ');'); continue; }
    t = selfFix(pyOps(t));
    if (t.includes('super(') && t.includes('__K(')) { const cb = [...blocks].reverse().find(bk => bk.kind === 'class'); const bs = cb && cb.base && sigs.get(cb.base); if (bs) t = pyReorder(t, [['super', bs]]); }
    const am = t.match(/^([A-Za-z_][\w.]*(?:\s*,\s*[A-Za-z_][\w.]*)*)\s*(\/\/=|\*\*=|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<=|>>=|=)(?!=)\s*([\s\S]*)$/);
    if (am && !/^(this|self)\./.test(am[1]) || (am && /^this\./.test(am[1]))) {
      const names = am[1].split(',').map(x => x.trim()); const isAttr = names.some(n => n.includes('.')); let rhs = am[3];
      if (!isAttr) { if (!(parent && parent.kind === 'class')) names.forEach(reg); }
      const tm = rhs.match(/^(.+?)\s+if\s+(.+?)\s+else\s+(.+)$/); if (tm) rhs = '(' + tm[2] + ') ? (' + tm[1] + ') : (' + tm[3] + ')';
      if (am[2] === '//=') { out.push(names[0] + ' = Math.floor(' + names[0] + ' / (' + rhs + '));'); continue; }
      if (names.length > 1) { out.push('[' + names.join(', ') + '] = ' + (splitTop(rhs, ',').length > 1 ? '[' + rhs + ']' : rhs) + ';'); continue; }
      out.push(names[0] + ' ' + am[2] + ' ' + (splitTop(rhs, ',').length > 1 && !/^\[|^\(/.test(rhs.trim()) ? '[' + rhs + ']' : rhs) + ';'); continue;
    }
    const rt = t.match(/^return\s+(.+?)\s+if\s+(.+?)\s+else\s+(.+)$/);
    let stmt = rt ? 'return (' + rt[2] + ') ? (' + rt[1] + ') : (' + rt[3] + ')' : t;
    { const rm = stmt.match(/^return\s+([\s\S]+)$/); if (rm && splitTop(rm[1], ',').length > 1) stmt = 'return [' + rm[1] + ']'; }
    out.push(stmt + ';');
  }
  while (blocks.length) { const b = blocks.pop(); out.push('}'); closeB(b); }
  out[0] = scopes[0].names.size ? 'let ' + [...scopes[0].names].join(', ') + ';' : '';
  let body = out.join('\n');
  const sigList = [...sigs].filter(([, v]) => v), mList = [...sigsM].filter(([, v]) => v);
  body = pyReorder(body, sigList); body = pyReorder(body, mList, true);
  if (classNames.size) body = body.replace(new RegExp('(?<![\\w.$])(?<!class )(?<!extends )(' + [...classNames].join('|') + ')\\s*\\(', 'g'), 'new $1(');
  for (const nm of new Set([...fnNames, 'sleep', 'sleep_ms', 'sleep_us', 'pulseIn'])) body = wrapCalls(body, nm);
  if (methodNames.size) body = wrapMethodCalls(body, methodNames);
  body = injectSpin(body);
  return { js: ('function* __main(){\n' + body + '\n}').replace(/\u0001(\d+)\u0002/g, (mm, k) => strs[+k]), fns: [...fnNames] };
}
function transpileJs(src) {
  const { s: ms, strs } = maskGeneric(src, 'js'); let s = ms.replace(/\basync\s+/g, '').replace(/\bawait\s+/g, '');
  const fnNames = new Set(); s = s.replace(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g, (m, n) => { fnNames.add(n); return 'function* ' + n + '('; });
  for (const nm of new Set([...fnNames, 'delay', 'delayMicroseconds', 'sleep', 'sleep_ms', 'sleep_us', 'pulseIn'])) s = wrapCalls(s, nm);
  s = injectSpin(s);
  const tail = "if(typeof setup==='function') yield* setup(); if(typeof loop==='function'){ for(;;){ yield* loop(); yield* __wait(); } }";
  return { js: ('function* __main(){\n' + s + '\n' + tail + '\n}').replace(/\u0001(\d+)\u0002/g, (m, k) => strs[+k]), fns: [...fnNames] };
}


function locateSyntaxError(js, shift) {
  const lines = js.split('\n');
  const closers = txt => { const t = txt.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""'), st = []; for (const ch of t) { if (ch === '(' || ch === '[' || ch === '{') st.push(ch); else if (ch === ')' || ch === ']' || ch === '}') st.pop(); } return st.reverse().map(c => c === '(' ? ')' : c === '[' ? ']' : '}').join(''); };
  for (let n = 1; n <= lines.length; n++) { const pre = lines.slice(0, n).join('\n'); try { new Function(pre + '\n' + closers(pre)); } catch (e) { return Math.max(1, n - (shift || 0)); } }
  return null;
}
