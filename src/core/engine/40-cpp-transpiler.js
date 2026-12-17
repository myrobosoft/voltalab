/* =====================================================================
   مترجم Arduino C++ → JavaScript (مولد/generator)
   ===================================================================== */
const TYPES = 'void|bool|boolean|byte|char|int|long|short|float|double|String|word|size_t|u?int(?:8|16|32|64)_t';
function matchParen(s, open) { let d = 0; for (let i = open; i < s.length; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') { d--; if (d === 0) return i; } } return -1; }
function splitTop(str, ch) {
  const parts = []; let depth = 0, cur = '';
  for (const c of str) {
    if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) depth--;
    if (c === ch && depth === 0) { parts.push(cur); cur = ''; } else cur += c;
  }
  parts.push(cur); return parts;
}
function cleanParams(ps) {
  if (!ps.trim() || ps.trim() === 'void') return '';
  return ps.split(',').map(p => {
    p = p.trim(); const dm = p.match(/^([^=]*?)\s*(=[\s\S]*)$/); let def = '';
    if (dm) { p = dm[1].trim(); def = ' ' + dm[2]; }
    p = p.replace(/\[\s*\w*\s*\]/g, '');
    const mm = p.match(/([A-Za-z_]\w*)\s*$/); return (mm ? mm[1] : p) + def;
  }).join(', ');
}
function wrapCalls(s, name, dyn) {
  const re = new RegExp('(?<![\\w$])' + name + (dyn ? '(?:\\s*\\[[^\\]]*\\])?' : '') + '\\s*\\(', 'g'); const ins = []; let m;
  while ((m = re.exec(s))) {
    if (/function\*\s*$/.test(s.slice(Math.max(0, m.index - 12), m.index))) continue;
    if (m.index > 0 && s[m.index - 1] === '.') continue;
    const open = m.index + m[0].length - 1, close = matchParen(s, open); if (close < 0) continue;
    ins.push([m.index * 2 + 1, m.index, dyn ? '(yield* __y(' : '(yield* '], [(close + 1) * 2, close + 1, dyn ? '))' : ')']);
    re.lastIndex = open + 1;
  }
  if (!ins.length) return s;
  ins.sort((a, b) => a[0] - b[0]);
  let out = '', pos = 0; for (const [, idx, txt] of ins) { out += s.slice(pos, idx) + txt; pos = idx; } return out + s.slice(pos);
}
function injectSpin(s) {
  const re = /\b(while|for)\s*\(/g; let out = '', pos = 0, m;
  while ((m = re.exec(s))) {
    const open = m.index + m[0].length - 1, close = matchParen(s, open); if (close < 0) continue;
    const inner = s.slice(open + 1, close); let rep;
    if (m[1] === 'while') rep = '((__spin() && (yield* __wait()), (' + inner + ')))';
    else {
      const parts = splitTop(inner, ';'); if (parts.length !== 3) continue;
      rep = '(' + parts[0] + '; (__spin() && (yield* __wait()), (' + (parts[1].trim() || 'true') + ')); ' + parts[2] + ')';
    }
    out += s.slice(pos, open) + rep; pos = close + 1; re.lastIndex = pos;
  }
  return out + s.slice(pos);
}

function wrapMethodCalls(s, names) {
  const ins = [];
  for (const nm of names) {
    const re = new RegExp('\\.\\s*' + nm + '\\s*\\(', 'g'); let m;
    while ((m = re.exec(s))) {
      const open = m.index + m[0].length - 1, close = matchParen(s, open); if (close < 0) continue;
      let j = m.index; // receiver start
      while (j > 0) { const c = s[j - 1]; if (/[\w$.]/.test(c)) j--; else if (c === ')' || c === ']') { const oc = c === ')' ? '(' : '[', cc = c; let d = 0, k = j - 1; for (; k >= 0; k--) { if (s[k] === cc) d++; else if (s[k] === oc) { d--; if (d === 0) break; } } if (k < 0) break; j = k; } else break; }
      { const nm2 = s.slice(0, j).match(/\bnew\s+$/); if (nm2) j -= nm2[0].length; }
      ins.push([j * 2, '(yield* __y('], [(close + 1) * 2 + 1, '))']); re.lastIndex = open + 1;
    }
  }
  if (!ins.length) return s; ins.sort((a, b) => a[0] - b[0]); let out = '', pos = 0;
  for (const [k, txt] of ins) { const idx = k >> 1; out += s.slice(pos, idx) + txt; pos = idx; } return out + s.slice(pos);
}
/* =====================================================================
   namespace / template / lambda / اشاره‌گر به تابع — پیش‌پردازش‌های C++ (رشته‌ها ماسک شده‌اند)
   namespace N { int v; void f(){} }  →  int N__v; void N__f(){}   ؛  N::v → N__v
   template <typename T> T mx(T a, T b)  →  auto mx(auto a, auto b)   ؛  mx<int>(1,2) → mx(1,2)    (جاوااسکریپت پویاست؛ نوع‌ها حذف می‌شوند)
   [&](int a){ … } → function*(a){ … }  (مولد: داخل لامبدا هم delay مجاز است) ؛ RET (*cb)(ARGS) → auto cb ؛ typedef اشاره‌گر به تابع حذف می‌شود
   فراخوانی از طریق اشاره‌گر/لامبدا با __y پویا بسته می‌شود (تابع کاربر = مولد ، تابع داخلی = معمولی).
   ===================================================================== */
function namespacePass(s) {
  const mb = (t, o) => { let d = 0; for (let i = o; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}') { d--; if (!d) return i; } } return -1; };
  for (let guard = 0; guard < 10; guard++) {
    const m = /\bnamespace\s+([A-Za-z_]\w*)\s*\{/.exec(s); if (!m) break; const open = m.index + m[0].length - 1, close = mb(s, open); if (close < 0) break; const ns = m[1]; let body = s.slice(open + 1, close);
    let d = 0, top = ''; for (const ch of body) { if (ch === '{') d++; top += d === 0 ? ch : (ch === '\n' ? '\n' : ' '); if (ch === '}') d--; }
    const names = new Set(), KWN = new Set(['if', 'while', 'for', 'switch', 'return', 'else', 'void', 'int', 'long', 'float', 'double', 'char', 'byte', 'bool', 'const', 'static', 'unsigned', 'struct', 'class', 'enum']);
    for (const mm of top.matchAll(/(?:[A-Za-z_]\w*[\s*&]+)+([A-Za-z_]\w*)\s*(?:\(|=|;|\[)/g)) if (!KWN.has(mm[1])) names.add(mm[1]);
    for (const nm of names) body = body.replace(new RegExp('(?<![\\w.$:])' + nm + '\\b', 'g'), ns + '__' + nm);
    s = s.slice(0, m.index) + body + s.slice(close + 1); for (const nm of names) s = s.replace(new RegExp('\\b' + ns + '\\s*(?:::|\\.)\\s*' + nm + '\\b', 'g'), ns + '__' + nm);
  }
  return s.replace(/\busing\s+namespace\s+\w+\s*;/g, '');
}
function templatePass(s) {
  if (!/\btemplate\s*</.test(s)) return s; const tn = new Set();
  s = s.replace(/\btemplate\s*<([^<>]*)>\s*((?:(?:static|inline|const)\s+)*)([A-Za-z_]\w*)/g, (m, ps, q, rt) => { ps.split(',').forEach(p => { const mm = /^\s*(?:typename|class)\s+(\w+)/.exec(p); if (mm) tn.add(mm[1]); }); return q + (tn.has(rt) ? 'void' : rt); });   // نوع برگشتی T → void (زمان اجرا بی‌اهمیت است)
  for (const t of tn) s = s.replace(new RegExp('\\b' + t + '\\b', 'g'), 'auto');
  return s.replace(/\b([A-Za-z_]\w*)\s*<\s*(?:unsigned\s+)?(?:int|long|float|double|byte|char|bool|short|String|uint\d+_t|int\d+_t)\s*>\s*\(/g, '$1(');
}
function lambdaFnPass(s, dyn) {
  const mb = (t, o) => { let d = 0; for (let i = o; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}') { d--; if (!d) return i; } } return -1; };
  const NOT_TYPE = new Set(['return', 'else', 'case', 'do', 'sizeof', 'if', 'while', 'for', 'switch', 'new', 'delete', 'throw']), tdNames = new Set();
  s = s.replace(/\btypedef\s+[A-Za-z_][\w\s*&:<>]*?\(\s*\*\s*([A-Za-z_]\w*)\s*\)\s*\([^()]*\)\s*;/g, (m, nm) => { tdNames.add(nm); return ''; });
  for (const t of tdNames) s = s.replace(new RegExp('\\b' + t + '\\s*[*&]*\\s*([A-Za-z_]\\w*)(?=\\s*(?:\\[|[=;,)]))', 'g'), (m, nm) => { dyn.add(nm); return 'auto ' + nm; });   // Op p = add  /  void run(Op cb)
  s = s.replace(/(?:\b(?:static|const|volatile)\s+)*\b([A-Za-z_][\w:<>]*)(?:\s*[*&])*\s*\(\s*\*\s*([A-Za-z_]\w*)\s*(\[[^\]]*\])?\s*\)\s*\([^()]*\)/g, (m, ty, nm, dim) => { if (NOT_TYPE.has(ty)) return m; dyn.add(nm); return 'auto ' + nm + (dim || ''); });
  s = s.replace(/\bstd\s*(?:\.|::)\s*function\s*<[^;{}=]*?>\s*([A-Za-z_]\w*)/g, (m, nm) => { dyn.add(nm); return 'auto ' + nm; });   // std::function<int(int)> f = …
  for (const nm of dyn) s = s.replace(new RegExp('\\(\\s*\\*\\s*' + nm + '\\s*\\)\\s*\\(', 'g'), nm + '(');
  for (let pass = 0; pass < 4; pass++) {
    const re = /\[([^\[\]]*)\]\s*(?:\(([^()]*)\))?\s*(?:mutable\s*)?(?:->\s*[A-Za-z_][\w\s*&:<>]*?)?\s*\{/g; let out = '', pos = 0, m, changed = false;
    while ((m = re.exec(s))) {
      const before = s.slice(0, m.index).trimEnd(), pc = before[before.length - 1]; if (pc && /[\w)\]]/.test(pc) && !/\breturn$/.test(before)) continue; if (!/^[\s&=,\w*]*$/.test(m[1])) continue;
      const open = m.index + m[0].length - 1, close = mb(s, open); if (close < 0) continue; out += s.slice(pos, m.index) + 'function*(' + cleanParams(m[2] || '') + ')' + s.slice(open, close + 1); pos = close + 1; re.lastIndex = close + 1; changed = true;
    }
    s = out + s.slice(pos); if (!changed) break;
  }
  for (const m of s.matchAll(/\b([A-Za-z_]\w*)\s*=\s*function\*\s*\(/g)) dyn.add(m[1]);
  return s;
}
/* =====================================================================
   اشاره‌گر / ارجاع به متغیر ساده (int *p ، int &x ، &a ، *p) — پیش‌پردازش روی متن C++ (رشته‌ها پیش‌تر ماسک شده‌اند)
   روش: «ارجاع» = شیء { get v / set v } با بسته‌ی (closure) روی خود متغیر؛ پس خود متغیر هیچ‌وقت تغییر شکل نمی‌دهد (نوع‌ها و سرریز ۱۶بیتی سالم می‌مانند).
     &a, &arr[i], &s.x  → __ref(() => E, __x => { E = __x; })      پارامتر int &x → x.v در بدنه و ارجاع در فراخوانی      *p → p.v
   اشاره‌گر به آرایه (p[i]) ، ساختار و شیء کتابخانه دست‌نخورده می‌ماند (&obj → obj).  *p++ و حساب اشاره‌گر (p+1) پشتیبانی نمی‌شود.
   ===================================================================== */
function ptrPass(s) {
  if (!/[*&]\s*[A-Za-z_]/.test(s)) return s;
  const SC = '(?:unsigned\\s+)?(?:int|long|short|float|double|byte|bool|boolean|char|word|size_t|uint\\d+_t|int\\d+_t)|String', KW = new Set(['if', 'while', 'for', 'switch', 'catch', 'return', 'else', 'sizeof']);
  const mb = (t, o) => { let d = 0; for (let i = o; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}') { d--; if (!d) return i; } } return -1; };
  const mp = (t, o) => { let d = 0; for (let i = o; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')') { d--; if (!d) return i; } } return -1; };
  const objTypes = new Set(); for (const m of s.matchAll(/\b(?:struct|class)\s+(\w+)/g)) objTypes.add(m[1]); for (const m of s.matchAll(/\btypedef\s+struct\s*\{[^}]*\}\s*(\w+)\s*;/g)) objTypes.add(m[1]);
  const arrayVars = new Set(), objVars = new Set();
  for (const m of s.matchAll(/\b[A-Za-z_]\w*(?:\s+\w+)?\s+([A-Za-z_]\w*)\s*\[/g)) arrayVars.add(m[1]);
  for (const m of s.matchAll(/\b([A-Z]\w*)(?:<[^>]*>)?\s+([A-Za-z_]\w*)\s*[;=(,)]/g)) { if (m[1] !== 'String' && !/^(?:HIGH|LOW|OUTPUT|INPUT)/.test(m[1])) objVars.add(m[2]); } for (const t of objTypes) for (const m of s.matchAll(new RegExp('\\b' + t + '\\s*[*&]?\\s*([A-Za-z_]\\w*)', 'g'))) objVars.add(m[1]);
  const lv = e => '__ref(() => ' + e + ', __x => { ' + e + ' = __x; })', rename = (t, nm, rep) => t.replace(new RegExp('(?<![\\w.$])' + nm + '\\b', 'g'), rep), deref = (t, nm) => t.replace(new RegExp('(?<![\\w)\\]]\\s*)\\*\\s*' + nm + '\\b(?!\\s*\\[)', 'g'), nm + '.v');
  const hasDeref = (t, nm) => new RegExp('(?<![\\w)\\]]\\s*)\\*\\s*' + nm + '\\b(?!\\s*\\[)').test(t) && !new RegExp('\\b' + nm + '\\s*\\[').test(t);
  // ---- ۱) تعریف توابع: پارامترهای ارجاع / اشاره‌گر اسکالر ----
  const fnRefs = new Map(), defs = [], fre = /(^|[;}\n])\s*(?:static\s+|inline\s+)*(?:[A-Za-z_]\w*(?:\s+[A-Za-z_]\w*)*)[\s*&]+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*(?:const\s*)?\{/g; let m;
  while ((m = fre.exec(s))) {
    const name = m[2]; if (KW.has(name)) continue; const open = m.index + m[0].length - 1; let depth = 0; for (let i = 0; i < m.index; i++) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; } if (m[1] === '}') depth--; else if (m[1] === '{') depth++; if (depth !== 0) continue;
    const close = mb(s, open); if (close < 0) continue; const ps = m.index + m[0].indexOf('(', m[1].length + (m[0].slice(m[1].length).match(/^\s*/)[0].length)) + 1;
    defs.push({ name, ps, pe: s.indexOf(')', ps), open, close, params: m[3] });
  }
  for (const d of defs.sort((a, b) => b.ps - a.ps)) {
    const ps = splitTop(d.params, ',').map(x => x.trim()), refs = []; let body = s.slice(d.open, d.close + 1);
    const np = ps.map((p, idx) => { let mm;
      if ((mm = p.match(new RegExp('^const\\s+(' + SC + ')\\s*&\\s*(\\w+)$')))) return mm[1] + ' ' + mm[2];
      if ((mm = p.match(new RegExp('^(' + SC + ')\\s*&\\s*(\\w+)$')))) { refs.push({ idx, nm: mm[2], kind: 'ref' }); body = rename(body, mm[2], mm[2] + '.v'); return mm[1] + ' ' + mm[2]; }
      if ((mm = p.match(new RegExp('^(?:const\\s+)?(' + SC + ')\\s*\\*\\s*(\\w+)$'))) && hasDeref(body, mm[2])) { refs.push({ idx, nm: mm[2], kind: 'ptr' }); body = deref(body, mm[2]); return mm[1] + ' ' + mm[2]; }
      return p; });
    if (!refs.length && np.join(',') === ps.join(',')) continue;
    if (refs.some(r => r.kind === 'ref')) fnRefs.set(d.name, refs.filter(r => r.kind === 'ref').map(r => r.idx));
    s = s.slice(0, d.ps) + np.join(', ') + s.slice(d.pe, d.open) + body + s.slice(d.close + 1);
  }
  // ---- ۲) فراخوانی توابع با پارامتر ارجاع: آرگومان → ارجاع ----
  for (const [fn, idxs] of fnRefs) { const re = new RegExp('(?<![\\w.])' + fn + '\\s*\\(', 'g'); let out = '', pos = 0, mm;
    while ((mm = re.exec(s))) { const pre = s.slice(0, mm.index).trimEnd(); if (/[\w*&]$/.test(pre) && !/(?:return|else)$/.test(pre)) continue; const o = mm.index + mm[0].length - 1, c = mp(s, o); if (c < 0) continue;
      const args = splitTop(s.slice(o + 1, c), ',').map((a, i) => idxs.includes(i) && a.trim() && !a.trim().startsWith('__ref(') && !a.trim().startsWith('&') ? ' ' + lv(a.trim()) : a); out += s.slice(pos, o + 1) + args.join(',') + ')'; pos = c + 1; re.lastIndex = c + 1; }
    s = out + s.slice(pos); }
  // ---- ۳) متغیرِ اشاره‌گر:  int *p = &a;  → let p = ... ؛ *p → p.v ----
  const ptrVars = new Set();
  s = s.replace(new RegExp('\\b(?:static\\s+|volatile\\s+)*(?:const\\s+)?(?:' + SC + ')\\s*\\*\\s*(?:const\\s+)?([A-Za-z_]\\w*)\\s*(?:=\\s*([^;]+?))?\\s*;', 'g'), (mm, nm, init) => { const scalar = hasDeref(s, nm) && !arrayVars.has(nm) && !(/^\s*[A-Za-z_]\w*\s*$/.test(init || '') && arrayVars.has(init.trim())); if (scalar) ptrVars.add(nm); return 'let ' + nm + ' = ' + (init !== undefined ? init : 'null') + ';'; });   // اشاره‌گر به آرایه/رشته هم بدون پوشش‌ِ نوع (int *p = arr) تعریف می‌شود
  for (const nm of ptrVars) s = deref(s, nm);
  for (const t of objTypes) s = s.replace(new RegExp('\\b' + t + '\\s*\\*\\s*([A-Za-z_]\\w*)', 'g'), t + ' $1');
  // ---- ۴) آدرسِ متغیر:  &a → ارجاع (اسکالر) / خودِ شیء (ساختار، آرایه، کتابخانه) ----
  const userFns = new Set(defs.map(d => d.name));
  const refCtx = (t, at) => { let d = 0; for (let i = at - 1; i >= 0; i--) { const c = t[i]; if (c === ')') d++; else if (c === '(') { if (d === 0) { const pm = /([A-Za-z_]\w*)\s*$/.exec(t.slice(0, i)); return !!pm && userFns.has(pm[1]); } d--; } else if (d === 0 && (c === ';' || c === '{' || c === '}')) break; } const am = /(?:\blet\s+)?([A-Za-z_]\w*)\s*=\s*$/.exec(t.slice(0, at)); return !!am && (ptrVars.has(am[1]) || /\blet\s+$/.test(t.slice(0, am.index + am[0].length - am[0].replace(/^let\s+/, '').length) )); };
  s = s.replace(/(?<![\w)\]&]\s*)&\s*([A-Za-z_]\w*)((?:\s*\[[^\]\n]*\]|\s*\.\s*[A-Za-z_]\w*)*)(?!\s*[\w(])/g, (mm, base, tail, at, whole) => { if (/^(?:HIGH|LOW|NULL)$/.test(base)) return mm; if (!refCtx(whole, at)) return mm; const E = (base + tail).replace(/\s+/g, ''); if (arrayVars.has(base) && (!tail || /^\[\s*0\s*\]$/.test(tail))) return base; if (!tail && objVars.has(base)) return E; return lv(E); });
  return s;
}
function transpileSketch(src, uno) {
  const strs = []; let s = '', i = 0; const n = src.length;
  while (i < n) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') s += '\n'; i++; } i += 2; continue; }
    if (ch === '"' || ch === "'") {
      const q = ch; let j = i + 1, lit = q;
      while (j < n && src[j] !== q && src[j] !== '\n') { if (src[j] === '\\') { lit += src[j] + (src[j + 1] || ''); j += 2; continue; } lit += src[j]; j++; }
      lit += q; j++; s += '\u0001' + strs.length + '\u0002'; strs.push(lit); i = j; continue;
    }
    s += ch; i++;
  }
  const bad = s.match(/\b(BluetoothSerial|IRremote|FastLED|Preferences|AsyncWebServer|WebServer|TFT_eSPI|U8g2\w*|MFRC522|SD|File|WiFiServer|ESPAsync\w*|ArduinoJson|JsonDocument|DynamicJsonDocument)\b/);
  if (bad) throw new Error('کتابخانه / کلاس «' + bad[1] + '» در این نسخه پشتیبانی نمی‌شود.');
  s = s.replace(/^[ \t]*#\s*include[^\n]*$/gm, '');
  s = s.replace(/^[ \t]*#\s*define\s+(\w+)\s*\(([^)]*)\)[ \t]*(.*)$/gm, (m, nm, ar, body) => 'const ' + nm + ' = (' + ar + ') => (' + body + ');');
  s = s.replace(/^[ \t]*#\s*define\s+(\w+)[ \t]+(.+?)[ \t]*$/gm, 'const $1 = $2;');
  s = s.replace(/^[ \t]*#.*$/gm, '');
  s = s.replace(/\b(0[xX][0-9a-fA-F]+)(?:UL|ul|LU|lu|LL|ll|L|l|U|u)\b/g, '$1');
  s = s.replace(/\b(\d+\.?\d*(?:[eE][+-]?\d+)?)(?:UL|ul|LU|lu|LL|ll|L|l|U|u|f|F)\b/g, '$1');
  s = s.replace(/\bB([01]{8})\b/g, '0b$1');

  s = s.replace(/\b(xQueue(?:Receive|Peek))\s*\(\s*([\w.]+)\s*,\s*&\s*([\w.\[\]]+)\s*,/g, '$1($2, (__v) => { $3 = __v; },');
  s = s.replace(/\b([A-Za-z_]\w*)::([A-Za-z_]\w*)/g, '$1.$2');   // Class::CONSTANT → Class.CONSTANT
  s = s.replace(/\b([A-Za-z_]\w*)::([A-Za-z_]\w*)/g, '$1.$2');   // Class::CONSTANT → Class.CONSTANT
  s = s.replace(/->/g, '.');   // p->field → p.field
  s = s.replace(/\b(DDR|PORT|PIN)([B-D])\b/g, '$1$2.v');   // ثبات‌های AVR → خاصیت v روی شیء ثبات
  s = s.replace(/\b[A-Z][A-Za-z0-9_]*TypeDef\s+(\w+)\s*(?:=\s*\{[^}]*\})?\s*;/g, 'let $1 = __hs();');   // ساختارهای HAL
  s = s.replace(/\b(?:PROGMEM|IRAM_ATTR|DRAM_ATTR|RTC_DATA_ATTR|ICACHE_RAM_ATTR)\b/g, '').replace(/\bpgm_read_(?:byte|word|dword)\s*\(\s*&?/g, '__pgm(');
  // کلاس‌های کاربر
  s = namespacePass(s); s = templatePass(s); const dynNames = new Set(); s = lambdaFnPass(s, dynNames);
  s = ptrPass(s).replace(/([(,]\s*)&(?=[A-Za-z_])/g, '$1');   // اشاره‌گر/ارجاع به متغیر ساده ؛ &x باقی‌مانده (آرگومان توابع کتابخانه/شیء) مثل قبل حذف می‌شود
  const userClasses = new Set(), methodNames = new Set(), memberMap = new Map();
  const matchBrace = (t, open) => { let d = 0; for (let i = open; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}') { d--; if (d === 0) return i; } } return -1; };
  const TY = TYPES.replace('void|', '');
  const genClass = (name, base, body) => {
    body = body.replace(/\b(public|private|protected)\s*:/g, ''); userClasses.add(name);
    const items = []; let st0 = 0, pd = 0;
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '(') pd++; else if (ch === ')') pd--;
      else if (ch === '{' && pd === 0) {
        const head = body.slice(st0, i).trim(), j = matchBrace(body, i); if (j < 0) break;
        if (/\(/.test(head) && !/=\s*$/.test(head)) { items.push({ k: 'm', head, body: body.slice(i + 1, j) }); i = j; st0 = j + 1; if (body[j + 1] === ';') { i = j + 1; st0 = j + 2; } }
        else i = j;
      } else if (ch === ';' && pd === 0) { const head = body.slice(st0, i).trim(); if (head && !(/\(/.test(head) && !/=/.test(head))) items.push({ k: 'f', text: head }); st0 = i + 1; }
    }
    const members = new Set(base && memberMap.has(base) ? memberMap.get(base) : []), fieldInits = [], methods = [];
    const clsNames = [...userClasses, 'Servo', 'LiquidCrystal_I2C', 'LiquidCrystal', 'DHT', 'Adafruit_NeoPixel', 'Adafruit_SSD1306', 'Adafruit_ST7735', 'Adafruit_ILI9341', 'SoftwareSerial', 'Stepper', 'AccelStepper', 'Adafruit_BMP280', 'Adafruit_MPU6050', 'MPU6050', 'sensors_event_t', 'HTTPClient', 'PubSubClient', 'WiFiClient', 'WiFiClientSecure', 'RTC_DS3231', 'RTC_DS1307', 'Keypad', 'Encoder'].join('|');
    const declHead = new RegExp('^(?:(?:static|const|volatile|unsigned|signed|mutable)\\s+)*(' + TY + '|' + clsNames + ')(?:\\s+(?:int|long|char))?\\s+([\\s\\S]*)$');
    for (const it of items) {
      if (it.k === 'f') {
        const m = it.text.match(declHead); if (!m) continue; const type = m[1];
        for (let d of splitTop(m[2], ',')) {
          d = d.trim().replace(/^[*&\s]+/, ''); const mm = d.match(/^([A-Za-z_]\w*)\s*((?:\[[^\]]*\]\s*)*)\s*(?:=\s*([\s\S]*))?$/); if (!mm) continue;
          const nm = mm[1], dims = mm[2] ? (mm[2].match(/\[([^\]]*)\]/g) || []).map(x => x.slice(1, -1).trim()) : [], init = mm[3]; members.add(nm);
          let v; if (init !== undefined) v = dims.length ? init.replace(/\{/g, '[').replace(/\}/g, ']') : init; else if (dims.length) v = 'new Array(' + (dims[0] || 0) + ').fill(0)'; else v = type === 'String' ? '""' : (userClasses.has(type) || /^(Servo|LiquidCrystal|DHT|Adafruit_)/.test(type)) ? 'new ' + type + '()' : '0';
          fieldInits.push([nm, v]);
        }
      } else {
        const nm0 = it.head.match(/(~?\w+)\s*\(/); if (!nm0) continue; const open = nm0.index + nm0[0].length - 1, close = matchParen(it.head, open); if (close < 0) continue;
        it.name = nm0[1]; it.params = it.head.slice(open + 1, close); it.suffix = it.head.slice(close + 1).trim(); methods.push(it);
        if (it.name !== name && !it.name.startsWith('~')) { members.add(it.name); methodNames.add(it.name); }
      }
    }
    memberMap.set(name, members);
    const rewrite = (code, paramNames) => {
      for (const mn of members) {
        if (paramNames.includes(mn)) continue; if (new RegExp('\\b(?:' + TY + '|' + clsNames + ')\\s*[*&]?\\s+' + mn + '\\b').test(code)) continue;
        code = code.replace(new RegExp('(?<![\\w.$])' + mn + '\\b', 'g'), 'this.' + mn);
      } return code;
    };
    let out = 'class ' + name + (base ? ' extends ' + base : '') + ' {\n';
    const ctor = methods.find(x => x.name === name);
    const initFields = () => fieldInits.map(([n, v]) => 'this.' + n + ' = ' + v + ';').join(' ');
    if (ctor || base || fieldInits.length) {
      const pl = ctor ? cleanParams(ctor.params) : '', pn = pl ? pl.split(',').map(x => x.trim().split(/[\s=]/)[0]) : []; let pre = '', ilist = '';
      if (ctor && ctor.suffix.startsWith(':')) for (const e of splitTop(ctor.suffix.slice(1), ',')) { const em = e.trim().match(/^(\w+)\s*\(([\s\S]*)\)$/); if (!em) continue; if (em[1] === base) pre = 'super(' + em[2] + ');'; else ilist += 'this.' + em[1] + ' = ' + (em[2].trim() || '0') + '; '; }
      if (base && !pre) pre = 'super();';
      out += 'constructor(' + pl + ') { ' + pre + ' ' + initFields() + ' ' + rewrite(ilist, pn) + ' ' + (ctor ? rewrite(ctor.body, pn) : '') + ' }\n';
    }
    for (const mt of methods) {
      if (mt.name === name || mt.name.startsWith('~')) continue; const pl = cleanParams(mt.params), pn = pl ? pl.split(',').map(x => x.trim().split(/[\s=]/)[0]) : [];
      out += '*' + mt.name + '(' + pl + ') {' + rewrite(mt.body, pn) + '}\n';
    }
    return out + '}\n';
  };
  { const re = /\bclass\s+(\w+)\s*(?::\s*(?:public|protected|private)?\s*(\w+))?\s*\{/g; let out = '', pos = 0, m;
    while ((m = re.exec(s))) { const open = m.index + m[0].length - 1, close = matchBrace(s, open); if (close < 0) break; let end = close + 1; const sm = s.slice(end).match(/^\s*(\w*)\s*;/); if (sm) end += sm[0].length; out += s.slice(pos, m.index) + genClass(m[1], m[2], s.slice(open + 1, close)); pos = end; re.lastIndex = end; }
    if (pos) s = out + s.slice(pos); }
  // enum / struct
  const structs = new Set(), enumTypes = new Set();
  s = s.replace(/\btypedef\s+enum\s*\{([^}]*)\}\s*(\w+)\s*;/g, 'enum $2 {$1};');
  s = s.replace(/\benum\s+(?:class\s+)?(\w*)\s*\{([^}]*)\}\s*(\w*)\s*;/g, (m, name, body) => {
    if (name) enumTypes.add(name); let v = -1;
    const items = body.split(',').map(x => x.trim()).filter(Boolean).map(x => { const [n, val] = x.split('=').map(y => y.trim()); if (val !== undefined) { const num = Number(val); v = isNaN(num) ? NaN : num; return n + ' = ' + val; } v = v + 1; return n + ' = ' + v; });
    return items.length ? 'const ' + items.join(', ') + ';' : '';
  });
  s = s.replace(/\btypedef\s+struct\s*\w*\s*\{([^}]*)\}\s*(\w+)\s*;/g, 'struct $2 {$1};');
  s = s.replace(/\bstruct\s+(\w+)\s*\{([^}]*)\}\s*(\w*)\s*;/g, (m, name, body, v) => {
    structs.add(name); const fields = [];
    body.split(';').forEach(d => {
      d = d.trim(); if (!d) return; const mm = d.match(/^(?:(?:unsigned|const|signed)\s+)*(\w+)\s+([\s\S]+)$/); if (!mm) return;
      mm[2].split(',').forEach(n => { n = n.trim().replace(/^\*+/, ''); const arr = n.match(/^(\w+)\s*\[\s*(\d*)\s*\]$/); if (arr) fields.push(arr[1] + ':new Array(' + (arr[2] || 0) + ').fill(0)'); else fields.push(n + ':' + (mm[1] === 'String' ? '""' : '0')); });
    });
    return 'function __mk_' + name + '(){return {' + fields.join(',') + '};} function __init_' + name + '(...a){const o=__mk_' + name + '(),k=' + JSON.stringify(fields.map(f => f.split(':')[0])) + ';a.forEach((x,i)=>{if(i<k.length)o[k[i]]=x;});return o;}' + (v ? ' let ' + v + ' = __mk_' + name + '();' : '');
  });
  const protoRe = new RegExp('^[ \\t]*(?:(?:static|inline|const|unsigned|signed)\\s+)*(?:' + TYPES + ')\\s*[*&]?\\s*\\w+\\s*\\([^)]*\\)\\s*;[ \\t]*$', 'gm');
  s = s.replace(protoRe, '');
  const fnNames = new Set();
  const fnRe = new RegExp('(^|[;{}\\n])([ \\t]*)(?:(?:static|inline|const|unsigned|signed|volatile)\\s+)*(?:' + TYPES + ')(?:\\s+(?:int|long))?\\s*[*&]?\\s*([A-Za-z_]\\w*)\\s*\\(([^()]*)\\)\\s*\\{', 'g');
  s = s.replace(fnRe, (m, pre, ws, name, params) => { fnNames.add(name); return pre + ws + 'function* ' + name + '(' + cleanParams(params) + '){'; });
  s = s.replace(/\bsizeof\s*\(\s*(?:unsigned\s+)?(char|byte|bool|boolean|uint8_t|int8_t)\s*\)/g, '1')
    .replace(/\bsizeof\s*\(\s*(?:unsigned\s+)?(short|uint16_t|int16_t|word)\s*\)/g, '2')
    .replace(/\bsizeof\s*\(\s*(?:unsigned\s+)?(int)\s*\)/g, uno ? '2' : '4')
    .replace(/\bsizeof\s*\(\s*(?:unsigned\s+)?(long|float|double|uint32_t|int32_t)\s*\)/g, '4');
  // اعلان متغیرها
  const hoisted = [], hoistedNames = new Set();
  const CLASSES = ['Servo', 'LiquidCrystal_I2C', 'LiquidCrystal', 'DHT', 'Adafruit_NeoPixel', 'Adafruit_SSD1306', 'Adafruit_ST7735', 'Adafruit_ILI9341', 'SoftwareSerial', 'Stepper', 'AccelStepper', 'Adafruit_BMP280', 'Adafruit_MPU6050', 'MPU6050', 'sensors_event_t', 'HTTPClient', 'PubSubClient', 'WiFiClient', 'WiFiClientSecure', 'RTC_DS3231', 'RTC_DS1307', 'Keypad', 'Encoder', ...userClasses], classSet = new Set(CLASSES);
  const extra = [...CLASSES, ...structs, ...enumTypes, 'hw_timer_t', 'TaskHandle_t', 'SemaphoreHandle_t', 'QueueHandle_t', 'TimerHandle_t', 'portMUX_TYPE', 'esp_err_t', 'DateTime'].join('|');
  const declRe = new RegExp('(^|[;{}(\\n])([ \\t]*)((?:(?:static|const|constexpr|volatile|unsigned|signed|register|extern)\\s+)*)(' + TYPES.replace('void|', '') + '|auto' + (extra ? '|' + extra : '') + ')(?:\\s+(?:int|long|char))?(?=(?:\\s+[*&]*|[*&]+)\\s*[A-Za-z_])', 'g');
  const intVars = new Map(), nonInt = new Set();
  const castFor = (type, mods, whole) => {
    const u = /\bunsigned\b/.test(mods); if (/long\s+long/.test(whole)) return null;
    switch (type) {
      case 'int': return u ? (uno ? '__u16' : '__u32') : (uno ? '__i16' : '__i32');
      case 'short': case 'int16_t': return u ? '__u16' : '__i16'; case 'uint16_t': case 'word': return '__u16';
      case 'long': case 'int32_t': return u ? '__u32' : '__i32'; case 'uint32_t': case 'size_t': return '__u32';
      case 'byte': case 'uint8_t': return '__u8'; case 'char': return u ? '__u8' : '__chr'; case 'int8_t': return '__i8';
      default: return null;
    }
  };
  let res = '', pos = 0, depthAt = 0, m;
  while ((m = declRe.exec(s))) {
    const start = m.index + m[0].length;
    for (let q = pos; q < m.index; q++) { if (s[q] === '{') depthAt++; else if (s[q] === '}') depthAt--; }
    if (m[1] === '{') depthAt++; else if (m[1] === '}') depthAt--;   // اگر نویسه‌ی پیش از اعلان همان { است (int f(){static int n…) هم شمرده شود
    let depth = 0, j = start;
    for (; j < s.length; j++) {
      const ch = s[j];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') { if (depth === 0) break; depth--; }
      else if (ch === ';' && depth === 0) break;
    }
    const body = s.slice(start, j), type = m[4], mods = m[3], cast = castFor(type, mods, m[0]);
    const parts = splitTop(body, ',').map(d => {
      d = d.trim().replace(/^[*&\s]+/, '');
      if (classSet.has(type)) {
        const mc = d.match(/^([A-Za-z_]\w*)\s*\(([\s\S]*)\)$/); if (mc) return mc[1] + ' = new ' + type + '(' + mc[2] + ')';
        const me2 = d.match(/^([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/); if (me2) return me2[1] + ' = ' + (new RegExp('^' + type + '\\s*\\(').test(me2[2].trim()) ? 'new ' : '') + me2[2];
        return d + ' = new ' + type + '()';
      }
      const mm = d.match(/^([A-Za-z_]\w*)\s*((?:\[[^\]]*\]\s*)*)\s*(?:=\s*([\s\S]*))?$/);
      if (!mm) return d;
      const name = mm[1], dims = mm[2] ? (mm[2].match(/\[([^\]]*)\]/g) || []).map(x => x.slice(1, -1).trim()) : [], init = mm[3];
      if (!dims.length) { if (cast) intVars.set(name, cast); else nonInt.add(name); }
      if (type === 'char' && dims.length === 1 && !(init !== undefined && /^\s*\{/.test(init))) return name + ' = __cbuf(' + (dims[0] || 0) + (init !== undefined ? ', ' + init : '') + ')';   // char buf[N] = "…" → بافر قابل‌نوشتن
      if (structs.has(type) && init !== undefined) { const t0 = init.trim(); if (!dims.length && /^\{[\s\S]*\}$/.test(t0)) return name + ' = __init_' + type + '(' + t0.slice(1, -1) + ')'; if (dims.length === 1 && /^\{[\s\S]*\}$/.test(t0)) return name + ' = [' + splitTop(t0.slice(1, -1).trim(), ',').map(g => { g = g.trim(); return /^\{[\s\S]*\}$/.test(g) ? '__init_' + type + '(' + g.slice(1, -1) + ')' : g; }).filter(g => g !== '').join(',') + ']'; }
      if (init !== undefined) return name + ' = ' + (dims.length ? init.replace(/\{/g, '[').replace(/\}/g, ']') : (cast && !/^\s*\{/.test(init) ? cast + '(' + init + ')' : init));
      if (dims.length === 1) return name + (structs.has(type) ? ' = Array.from({length:' + (dims[0] || 0) + '},()=>__mk_' + type + '())' : ' = new Array(' + (dims[0] || 0) + ').fill(0)');
      if (dims.length >= 2) return name + ' = Array.from({length:' + (dims[0] || 0) + '},()=>new Array(' + (dims[1] || 0) + ').fill(0))';
      return name + ' = ' + (type === 'String' ? '""' : structs.has(type) ? '__mk_' + type + '()' : '0');
    });
    const isConst = /\bconst\b/.test(mods) && parts.every(p => p.includes('='));
    const decl = (isConst ? 'const ' : 'let ') + parts.join(', ');
    if (/\bstatic\b/.test(mods) && depthAt > 0) {
      const nm = parts[0].split('=')[0].trim();
      if (!hoistedNames.has(nm)) { hoistedNames.add(nm); hoisted.push('let ' + parts.join(', ') + ';'); }
      res += s.slice(pos, m.index) + m[1] + m[2];
    } else res += s.slice(pos, m.index) + m[1] + m[2] + decl;
    pos = j; declRe.lastIndex = j;
  }
  res += s.slice(pos); s = res;
  { let out = '', pos = 0; const re = /\(\s*char\s*\)\s*/g; let m;
    while ((m = re.exec(s))) {
      const st = m.index + m[0].length; let en = -1;
      if (s[st] === '(') en = matchParen(s, st) + 1; else { const mm = s.slice(st).match(/^[A-Za-z_][\w.]*/); if (mm) { en = st + mm[0].length; for (let guard = 0; guard < 8 && en > 0; guard++) { if (s[en] === '(') { const c2 = matchParen(s, en); en = c2 < 0 ? -1 : c2 + 1; } else if (s[en] === '[') { let d = 0, k = en; for (; k < s.length; k++) { if (s[k] === '[') d++; else if (s[k] === ']') { d--; if (d === 0) break; } } en = k >= s.length ? -1 : k + 1; } else if (s[en] === '.' && /[A-Za-z_]/.test(s[en + 1] || '')) { const m3 = s.slice(en + 1).match(/^[A-Za-z_]\w*/); en += 1 + m3[0].length; } else break; } } }
      if (en < 0) continue; out += s.slice(pos, m.index) + '__chr(' + s.slice(st, en) + ')'; pos = en; re.lastIndex = en;
    } s = out + s.slice(pos); }
  s = s.replace(/\(\s*(?:unsigned\s+)?(?:int|long|short|byte|word|char|uint8_t|uint16_t|uint32_t|uint64_t|int8_t|int16_t|int32_t|int64_t|size_t)\s*\)\s*/g, '0|');
  s = s.replace(/\(\s*(?:float|double)\s*\)\s*/g, '');
  for (const n of nonInt) intVars.delete(n);
  if (intVars.size) {
    const isInt = t => /^\d+$/.test(t) || (intVars.has(t) && intVars.get(t) !== '__chr');
    s = s.replace(/(?<![\w.$)\]*\/%]\s*)(?<![\w.])([A-Za-z_]\w*|\d+)\s*\*\s*([A-Za-z_]\w*|\d+)\s*\/\s*([A-Za-z_]\w*|\d+)(?![\w.(\[])/g, (m, a, b, c) => isInt(a) && isInt(b) && isInt(c) ? '__idiv(' + a + ' * ' + b + ', ' + c + ')' : m);
    s = s.replace(/(?<![\w.$)\]*\/%]\s*)(?<![\w.])([A-Za-z_]\w*|\d+)\s*\/\s*([A-Za-z_]\w*|\d+)(?![\w.(\[])/g, (m, a, b) => isInt(a) && isInt(b) ? '__idiv(' + a + ',' + b + ')' : m);
    for (const [nm, cs] of intVars) {
      const ops = '(\\+|-|\\*|\\/|%|<<|>>|&|\\||\\^)?';
      s = s.replace(new RegExp('(?<![\\w.$,\\]]\\s*)\\b(' + nm + ')\\s*' + ops + '=(?!=)\\s*([^;{}]*?)\\s*;', 'g'), (m, n, op, rhs) => n + ' = ' + cs + '(' + (op ? n + ' ' + op + ' (' + rhs + ')' : rhs) + ');');
      if (['__u8', '__i8', '__u16', '__i16'].includes(cs)) s = s.replace(new RegExp('(?<![\\w.])' + nm + '(\\+\\+|--)\\s*;', 'g'), (m, o) => nm + ' = ' + cs + '(' + nm + (o === '++' ? ' + 1' : ' - 1') + ');');
    }
  }
  s = s.replace(/\.length\(\)/g, '.length').replace(/\.c_str\(\)/g, '')
    .replace(/\b([A-Za-z_]\w*(?:\([^()]*\))?(?:\.\w+\([^()]*\))*)\.toInt\(\)/g, '(parseInt($1)||0)').replace(/\b([A-Za-z_]\w*(?:\([^()]*\))?(?:\.\w+\([^()]*\))*)\.toFloat\(\)/g, '(parseFloat($1)||0)');
  const callable = new Set([...fnNames, 'delay', 'delayMicroseconds', 'pulseIn', 'vTaskDelay', 'vTaskDelete', 'HAL_Delay', 'LL_mDelay', '_delay_ms', '_delay_us', 'taskYIELD', 'xSemaphoreTake', 'xQueueReceive', 'xQueuePeek']);
  for (const nm of callable) s = wrapCalls(s, nm);
  for (const nm of dynNames) if (!callable.has(nm)) s = wrapCalls(s, nm, true);
  s = wrapMethodCalls(s, new Set([...methodNames, 'step', 'waitForConnectResult', 'GET', 'POST', 'PUT', 'sendRequest', 'getKey', 'run', 'runSpeed', 'runToPosition', 'runSpeedToPosition', 'runToNewPosition', 'transfer', 'transfer16']));
  s = injectSpin(s);
  s = hoisted.join('\n') + '\n' + s;
  s = s.replace(/\u0001(\d+)\u0002/g, (m, k) => strs[+k]);
  return { js: s, fns: Array.from(fnNames), shift: Math.max(hoisted.length, 1) };
}
