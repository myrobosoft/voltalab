#!/usr/bin/env python3
"""VoltaLab build tool — concatenates src/ modules into dist/voltalab.html and dist/voltalab-cli.js

Usage:
  python3 build.py                      # core + all plugins found in src/plugins
  python3 build.py --plugins parts      # only the listed plugins
  python3 build.py --no-plugins         # core only (proves the core is independent)
  python3 build.py --out dist --check   # output dir, run `node --check` on the results
  python3 build.py --sizes              # list the largest source files

Directives inside source files (resolved relative to the module root: src/core or src/plugins/<id>):
  //@include path           insert another file here (recursive)
  //@text NAME path         const NAME = "<file text>";
  //@json NAME path         const NAME = <parsed JSON file>;
  //@jsondir NAME dir       const NAME = [ <every *.json in dir, sorted by file name> ];
"""
import os, re, sys, json, shutil, subprocess, datetime
ROOT = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(ROOT, 'src')
rd = lambda p: open(p, encoding='utf-8').read()

def expand(path, base, depth=0):
    if depth > 8: raise RuntimeError('include depth exceeded at ' + path)
    out = []
    for line in rd(path).split('\n'):
        m = re.match(r'^\s*//@(include|text|json|jsondir)\s+(\S+)(?:\s+(\S+))?\s*$', line)
        if not m: out.append(line); continue
        kind, a, b = m.groups()
        if kind == 'include': out.append(expand(os.path.join(base, a), base, depth + 1)); continue
        name, target = a, os.path.join(base, b)
        if kind == 'text': out.append('const %s = %s;' % (name, json.dumps(rd(target), ensure_ascii=False)))
        elif kind == 'json': out.append('const %s = %s;' % (name, json.dumps(json.load(open(target, encoding='utf-8')), ensure_ascii=False)))
        else:
            items = [json.load(open(os.path.join(target, f), encoding='utf-8')) for f in sorted(os.listdir(target)) if f.endswith('.json')]
            out.append('const %s = %s;' % (name, json.dumps(items, ensure_ascii=False)))
    return '\n'.join(out)

def ver_ok(req, have):
    m = re.match(r'^\s*>=\s*([\d.]+)\s*$', str(req or '>=0')); t = lambda v: [int(x) for x in v.split('.') if x.isdigit()]
    return not m or t(have) >= t(m.group(1))

def sizes():
    rows = []
    for dp, _, fs in os.walk(SRC):
        for f in fs:
            p = os.path.join(dp, f); rows.append((os.path.getsize(p), os.path.relpath(p, SRC)))
    rows.sort(reverse=True); tot = sum(r[0] for r in rows)
    print('%d files, %d KB total. Largest:' % (len(rows), tot // 1024))
    for sz, p in rows[:12]: print('  %6.1f KB  %s%s' % (sz / 1024, p, '   <-- consider splitting (@include)' if sz > 50 * 1024 and p.endswith('.js') else ''))

def files(base, names): return '\n'.join(expand(os.path.join(base, n), base) for n in names)

def main():
    a = sys.argv[1:]
    if '--sizes' in a: return sizes()
    outdir = os.path.join(ROOT, 'dist'); want = None; check = '--check' in a
    if '--out' in a: outdir = os.path.abspath(a[a.index('--out') + 1])
    if '--plugins' in a: want = [x for x in a[a.index('--plugins') + 1].split(',') if x]
    if '--no-plugins' in a: want = []
    core = os.path.join(SRC, 'core'); cm = json.load(open(os.path.join(core, 'manifest.json'), encoding='utf-8'))
    pdir = os.path.join(SRC, 'plugins'); plugins = []
    if os.path.isdir(pdir):
        for pid in sorted(os.listdir(pdir)):
            mp = os.path.join(pdir, pid, 'plugin.json')
            if os.path.isfile(mp) and (want is None or pid in want): plugins.append((os.path.join(pdir, pid), json.load(open(mp, encoding='utf-8'))))
    for base, m in plugins:
        if not ver_ok((m.get('requires') or {}).get('core'), cm['version']): sys.exit('plugin %s requires core %s (have %s)' % (m['id'], m['requires']['core'], cm['version']))
    if want:
        for w in want:
            if w not in [m['id'] for _, m in plugins]: sys.exit('plugin not found: ' + w)
    stamp = '/* VoltaLab build %s — core %s — plugins: %s */' % (datetime.date.today().isoformat(), cm['version'], ', '.join('%s %s' % (m['id'], m['version']) for _, m in plugins) or 'none')
    engine = [files(core, cm['engine']), files(core, cm['examples'])]
    for base, m in plugins: engine += [files(base, m.get('engine', [])), files(base, m.get('examples', []))]
    css = '\n'.join(expand(os.path.join(base, f), base) for base, m in plugins for f in m.get('style', []))
    ui = [files(core, cm['ui'])] + [files(base, m.get('ui', [])) for base, m in plugins] + [files(core, cm['uiInit'])]
    head = '\n'.join(expand(os.path.join(core, n), core) for n in cm['head'])
    if css: head = head.replace('</style>', css + '\n</style>', 1)
    html = head + '\n' + stamp + '\n' + '\n'.join(engine + ui) + '\n</script>\n</body>\n</html>\n'
    cli = rd(os.path.join(core, cm['cliHeader'][0])) + stamp + '\n' + '\n'.join(engine) + '\n' + files(core, cm['cli']) + '\n'
    os.makedirs(outdir, exist_ok=True)
    hp, cp = os.path.join(outdir, 'voltalab.html'), os.path.join(outdir, 'voltalab-cli.js')
    open(hp, 'w', encoding='utf-8').write(html); open(cp, 'w', encoding='utf-8').write(cli); os.chmod(cp, 0o755)
    print('built %s (%d KB) and %s (%d KB); plugins: %s' % (hp, len(html.encode()) // 1024, cp, len(cli.encode()) // 1024, ','.join(m['id'] for _, m in plugins) or 'none'))
    if check:
        js = html[html.index('<script>') + 8:html.rindex('</script>')]; tmp = os.path.join(outdir, '.check.js'); open(tmp, 'w', encoding='utf-8').write(js)
        for f in (tmp, cp):
            r = subprocess.run(['node', '--check', f], capture_output=True, text=True)
            if r.returncode: print('SYNTAX ERROR in', f, r.stderr[:600]); sys.exit(1)
        os.remove(tmp); print('syntax OK')
main()
