#!/usr/bin/env python3
"""Scaffold a new plugin:  python3 tools/new-plugin.py my-plugin  →  src/plugins/my-plugin/  (then: python3 build.py)"""
import os, sys, json, re
if len(sys.argv) != 2 or not re.match(r'^[a-z][a-z0-9-]{1,30}$', sys.argv[1]): sys.exit('usage: new-plugin.py <id>   (lowercase letters, digits, dashes)')
pid = sys.argv[1]; fn = pid.replace('-', '_'); base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'plugins', pid)
if os.path.exists(base): sys.exit('already exists: ' + base)
def w(rel, text):
    p = os.path.join(base, rel); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8').write(text)
w('plugin.json', json.dumps({'id': pid, 'name': pid, 'version': '0.1.0', 'description': 'TODO: what does this plugin add?', 'requires': {'core': '>=1.0'}, 'engine': ['engine/10-main.js'], 'examples': [], 'ui': ['ui/10-ui.js'], 'style': []}, indent=2))
w('engine/10-main.js', """registerPlugin({ id: '%(id)s', name: '%(id)s', version: '0.1.0', description: 'TODO' });
// Example: add a field to every exported project (filter hook) and expose an API method for AI / scripts
hook('project.export', out => { out.generator = '%(id)s plugin'; return out; });
registerApi({ %(fn)s_ping: () => 'pong from %(id)s' });
""" % {'id': pid, 'fn': fn})
w('ui/10-ui.js', """$('#gFile').append(h('button', { class: 'btn', id: 'b_%(fn)s', title: 'افزونه‌ی %(id)s', onclick: () => toast('سلام از افزونه‌ی %(id)s') }, '🔌 %(id)s'));
""" % {'id': pid, 'fn': fn})
w('tests/smoke.test.js', """const V = require('../../../../tests/lib.js'), { check, summary } = V;
check('plugin registered', V.listPlugins().some(p => p.id === '%(id)s'));
check('API method available', V.PLUGIN_API.%(fn)s_ping() === 'pong from %(id)s');
check('export hook ran', V.exportProject(V.makeBuilder().S).generator === '%(id)s plugin');
summary('plugin %(id)s / smoke');
""" % {'id': pid, 'fn': fn})
print('created', os.path.normpath(base))
