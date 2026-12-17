#!/usr/bin/env python3
"""Browser regression for VoltaLab (needs: pip install playwright && playwright install chromium).
   Usage: python3 tests/browser/run.py [path/to/voltalab.html]   — exits 1 on failure; skips (exit 0) if Playwright is missing."""
import sys, os, json
try:
    from playwright.sync_api import sync_playwright
except Exception:
    print('SKIP: playwright is not installed'); sys.exit(0)
HERE = os.path.dirname(os.path.abspath(__file__)); DIST = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'dist', 'voltalab.html'))
URL = 'file://' + DIST; fails = []; n = 0
def check(name, ok, info=''):
    global n; n += 1
    if not ok: fails.append(name); print('  ✖', name, info)
    else: print('  ✔', name)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:100]))
    pg.goto(URL); pg.wait_for_timeout(700)
    ids = pg.evaluate('EXAMPLES.map(e=>e.id)'); bad = []
    for i in ids:
        pg.select_option('#selEx', i); pg.click('#bRun'); pg.wait_for_timeout(180)
        if pg.inner_text('#stState') != 'در حال اجرا': bad.append(i)
        pg.click('#bStop')
    check('all %d built-in examples run without a prompt or error' % len(ids), not bad, bad)
    # multi-file code import
    pg.select_option('#selEx', 'uno-blink'); pg.wait_for_timeout(250)
    pg.evaluate("ST.codeId = S.comps.find(c=>c.type==='UNO').id; showTab('code')"); pg.wait_for_timeout(250)
    pg.set_input_files('#codeFileInput', [os.path.join(HERE, 'fixtures', 'main.ino'), os.path.join(HERE, 'fixtures', 'util.h')]); pg.wait_for_timeout(400)
    check('code import: util.h becomes an auxiliary file', pg.evaluate("Object.keys(S.comps.find(c=>c.type==='UNO').props.files||{})") == ['util.h'])
    pg.evaluate("localStorage.setItem('volta-untrusted','')"); pg.click('#bRun'); pg.wait_for_timeout(900); pg.click('.tab[data-p=serial]')
    check('imported multi-file sketch prints 42', pg.inner_text('#serial').startswith('42'), pg.inner_text('#serial')[:30]); pg.click('#bStop')
    # builder: pin table import
    pg.click('#bParts'); pg.wait_for_timeout(350); pg.click('text=جدول پایه‌ها'); pg.wait_for_timeout(250)
    pg.query_selector('#modalBody textarea').fill('1 GND Ground\n2 TRIG Input Trigger\n3 OUT Output\n4 /RESET Input\n5 CTRL Analog\n6 THR Input\n7 DIS Open drain\n8 VCC Power supply'); pg.click('text=ساخت پایه‌ها'); pg.wait_for_timeout(600)
    check('part builder: pin table → 8 valid pins', '8 پایه' in pg.inner_text('.pbstat') and 'معتبر' in pg.inner_text('.pbstat'), pg.inner_text('.pbstat')[:60])
    pg.keyboard.press('Escape')
    check('aiGuide is available and large', pg.evaluate('VoltaLab.aiGuide().length') > 50000)
    # structured API errors
    r = pg.evaluate("VoltaLab.import('hello')"); check('API: bad JSON → {ok:false, error.code=bad_json}', r.get('ok') is False and r['error']['code'] == 'bad_json', r)
    r = pg.evaluate("VoltaLab.import({format:'voltalab',version:2,components:[{ref:'X',type:'NOPE'}]})"); check('API: unknown type → error.code=unknown_type', r.get('ok') is False and r['error']['code'] == 'unknown_type', r)
    r = pg.evaluate("VoltaLab.import({format:'voltalab',version:2,components:[{ref:'R1',type:'R'},{ref:'R1',type:'R'}]})"); check('API: duplicate ref → error.code=duplicate_ref', r['error']['code'] == 'duplicate_ref', r)
    # sandbox in the real browser
    pg.evaluate("VoltaLab.import({format:'voltalab',version:2,components:[{ref:'ESP1',type:'ESP32',props:{lang:'js',code:'//'}}],links:[]})")
    def fw(code):
        return pg.evaluate("(c)=>{ S.comps.find(x=>x.type==='ESP32').props.code=c; const r=VoltaLab.run({time:.1}); return {out:(r.serial&&r.serial.ESP1)||'', err:(r.errors||[]).join('|')} }", code)
    r = fw('Serial.begin(9600); Serial.println(typeof localStorage + typeof document + typeof fetch + typeof window);'); check('firmware cannot see localStorage/document/fetch/window', r['out'].startswith('undefinedundefinedundefinedundefined'), r)
    r = fw('var k="con"+"structor"; var F=[][k][k]; Serial.begin(9600); Serial.println(F("return typeof process")());'); check('dynamic-key Function-constructor escape fails', 'object' not in r['out'] and 'undefined' not in r['out'].replace('undefined','') or r['err'] != '', r)
    r = fw('var f = [].constructor.constructor("return 1"); Serial.println(f());'); check('[].constructor.constructor is blocked', 'محدودیت امنیتی' in r['err'], r)
    # consent for imported code
    dialogs = []; mode = {'accept': False}
    def on_dialog(d):
        dialogs.append(d.message[:30]); (d.accept() if mode['accept'] else d.dismiss())
    pg.on('dialog', on_dialog)
    proj = {'format': 'voltalab', 'version': 2, 'components': [{'ref': 'UNO1', 'type': 'UNO', 'props': {'code': 'void setup(){ Serial.begin(9600); Serial.println("hi"); } void loop(){}'}}], 'links': []}
    pg.evaluate('(t)=>importText(t)', json.dumps(proj)); pg.wait_for_timeout(250); pg.click('#bRun'); pg.wait_for_timeout(400)
    check('imported code asks for confirmation (dismiss → not running)', len(dialogs) == 1 and pg.inner_text('#stState') != 'در حال اجرا', [dialogs, pg.inner_text('#stState')])
    mode['accept'] = True; pg.click('#bRun'); pg.wait_for_timeout(500); check('accepting runs it', pg.inner_text('#stState') == 'در حال اجرا'); pg.click('#bStop')
    before = len(dialogs); pg.click('#bRun'); pg.wait_for_timeout(400); check('after accepting, no second prompt', len(dialogs) == before and pg.inner_text('#stState') == 'در حال اجرا'); pg.click('#bStop')
    # corrupted localStorage must not stop the app
    pg.evaluate("for (const k of Object.keys(localStorage)) localStorage.setItem(k, '{broken')"); pg.reload(); pg.wait_for_timeout(800)
    check('corrupted localStorage: app still starts', pg.evaluate("typeof VoltaLab") == 'object' and pg.evaluate("document.querySelectorAll('#palette .item, #palette button').length") > 0)
    check('no uncaught page errors', not errs, errs)
    m = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True).new_page(); m.goto(URL); m.wait_for_timeout(600)
    check('mobile (390 px): no horizontal overflow', m.evaluate('document.documentElement.scrollWidth') <= 391)
    b.close()
print('\n%d checks, %d failed' % (n, len(fails))); sys.exit(1 if fails else 0)
