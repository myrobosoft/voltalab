    /* ----- رشته‌های C: بافر char به‌صورت آرایه‌ی کد نویسه با پرچم __c (قابل نوشتن مثل C) + strcpy/sprintf/… ----- */
    {
      const cstr = x => { if (Array.isArray(x) && x.__c) { let s = ''; for (let i = 0; i < x.length && x[i]; i++) s += String.fromCharCode(x[i] & 255); return s; } return x === undefined || x === null ? '' : String(x); };
      const put = (d, s, max) => { if (Array.isArray(d)) { const n = max === undefined ? d.length - 1 : Math.min(max, d.length - 1); for (let i = 0; i < d.length; i++) d[i] = i < s.length && i < n ? s.charCodeAt(i) & 255 : 0; if (d.length) d[Math.min(s.length, n, d.length - 1)] = 0; } return d; };
      const mk = (n, init) => { const s = init === undefined ? '' : cstr(init), a = new Array(n || s.length + 1).fill(0); for (let i = 0; i < s.length && i < a.length - 1; i++) a[i] = s.charCodeAt(i) & 255; a.__c = true; return a; };
      api.__cbuf = mk; api.__cs = cstr; api.__put = put; api.__ref = (g, s) => ({ get v() { return g(); }, set v(x) { s(x); } });   // ارجاع به متغیر (اشاره‌گر/&)
      const fmt = (f, a) => me.printf(cstr(f), a.map(x => Array.isArray(x) && x.__c ? cstr(x) : x));
      Object.assign(api, {
        strlen: s => cstr(s).length, atoi: s => parseInt(cstr(s)) || 0, atol: s => parseInt(cstr(s)) || 0, atof: s => parseFloat(cstr(s)) || 0,
        strcpy(d, s) { put(d, cstr(s)); return d; }, strncpy(d, s, n) { put(d, cstr(s).slice(0, n), n); return d; }, strcat(d, s) { put(d, cstr(d) + cstr(s)); return d; }, strncat(d, s, n) { put(d, cstr(d) + cstr(s).slice(0, n)); return d; },
        strcmp(a, b) { a = cstr(a); b = cstr(b); return a < b ? -1 : a > b ? 1 : 0; }, strncmp(a, b, n) { a = cstr(a).slice(0, n); b = cstr(b).slice(0, n); return a < b ? -1 : a > b ? 1 : 0; },
        memset(d, v, n) { for (let i = 0; i < n && i < d.length; i++) d[i] = v & 255; return d; }, memcpy(d, s, n) { for (let i = 0; i < n && i < d.length; i++) d[i] = Array.isArray(s) ? s[i] : cstr(s).charCodeAt(i) || 0; return d; },
        sprintf(d, f, ...a) { const s = fmt(f, a); put(d, s); return s.length; }, snprintf(d, n, f, ...a) { const s = fmt(f, a); put(d, s, n - 1); return s.length; },
        dtostrf(v, w, p, d) { put(d, Number(v).toFixed(p).padStart(w)); return d; }, itoa(v, d, base) { put(d, Number(v).toString(base || 10)); return d; }, ltoa(v, d, base) { put(d, Number(v).toString(base || 10)); return d; },
        isdigit: c => c >= 48 && c <= 57 ? 1 : 0, isalpha: c => (c >= 65 && c <= 90) || (c >= 97 && c <= 122) ? 1 : 0, isspace: c => c === 32 || (c >= 9 && c <= 13) ? 1 : 0
      });
    }
