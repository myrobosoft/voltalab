// Corpus of common Arduino C++ / MicroPython idioms. `bad: true` = known unsupported (must fail loudly AND be flagged by the compat analyzer).
const V = require('./lib.js'), { check, summary } = V;
const CPP = [
 ['struct + array of structs', 'struct P{int x; int y;}; P pts[3]; void setup(){Serial.begin(9600); for(int i=0;i<3;i++){pts[i].x=i; pts[i].y=i*2;} Serial.println(pts[2].y);} void loop(){}', '4'],
 ['enum + switch', 'enum Mode{A,B,C}; void setup(){Serial.begin(9600); Mode m=B; switch(m){case A:Serial.println("a");break;case B:Serial.println("b");break;default:Serial.println("c");}} void loop(){}', 'b'],
 ['class + method', 'class Counter{ public: int n; Counter():n(0){} void inc(){n++;} int get(){return n;} }; Counter c; void setup(){Serial.begin(9600); c.inc(); c.inc(); Serial.println(c.get());} void loop(){}', '2'],
 ['2D array', 'int g[2][3]={{1,2,3},{4,5,6}}; void setup(){Serial.begin(9600); Serial.println(g[1][2]);} void loop(){}', '6'],
 ['macro with args', '#define SQ(x) ((x)*(x))\nvoid setup(){Serial.begin(9600); Serial.println(SQ(7));} void loop(){}', '49'],
 ['char array + strlen', 'void setup(){Serial.begin(9600); char s[16]="hello"; Serial.println(strlen(s));} void loop(){}', '5'],
 ['sprintf into char buffer', 'void setup(){Serial.begin(9600); char b[20]; sprintf(b,"v=%d",42); Serial.println(b);} void loop(){}', 'v=42'],
 ['strcpy / strcat / strcmp', 'void setup(){Serial.begin(9600); char b[20]; strcpy(b,"ab"); strcat(b,"cd"); Serial.println(b); Serial.println(strcmp(b,"abcd"));} void loop(){}', 'abcd\n0'],
 ['snprintf + dtostrf', 'void setup(){Serial.begin(9600); char b[16]; dtostrf(3.14159,6,2,b); Serial.println(b); snprintf(b,sizeof(b),"%d:%02d",5,7); Serial.println(b);} void loop(){}', '  3.14\n5:07'],
 ['String methods', 'void setup(){Serial.begin(9600); String s="abc"; s+="def"; Serial.println(s.length()); Serial.println(s.substring(1,3)); Serial.println(s.indexOf("d"));} void loop(){}', '6\nbc\n3'],
 ['static local variable', 'int f(){static int n=0; return ++n;} void setup(){Serial.begin(9600); f(); f(); Serial.println(f());} void loop(){}', '3'],
 ['static local (multi-line function)', 'int f(){\n  static int n = 10;\n  n += 5;\n  return n;\n}\nvoid setup(){Serial.begin(9600); f(); Serial.println(f());} void loop(){}', '20'],
 ['struct brace initializer', 'typedef struct { int a; float b; } Rec; void setup(){Serial.begin(9600); Rec r={3,1.5}; Serial.println(r.a);} void loop(){}', '3'],
 ['struct array initializer', 'struct P{int x; int y;}; P t[2]={{1,2},{3,4}}; void setup(){Serial.begin(9600); Serial.println(t[1].y);} void loop(){}', '4'],
 ['bit ops', 'void setup(){Serial.begin(9600); byte b=0b10100000; b|=1<<1; b&=~(1<<7); Serial.println(b);} void loop(){}', '34'],
 ['uint8 overflow', 'void setup(){Serial.begin(9600); uint8_t u=250; u+=10; Serial.println(u);} void loop(){}', '4'],
 ['int16 overflow (AVR)', 'void setup(){Serial.begin(9600); int i=32767; i++; Serial.println(i);} void loop(){}', '-32768'],
 ['float formatting', 'void setup(){Serial.begin(9600); float f=10.0/3; Serial.println(f,3);} void loop(){}', '3.333'],
 ['long division / modulo', 'void setup(){Serial.begin(9600); long a=7; Serial.println(a/2); Serial.println(a%4);} void loop(){}', '3\n3'],
 ['PROGMEM table', 'const int T[] PROGMEM={10,20,30}; void setup(){Serial.begin(9600); Serial.println(pgm_read_word(&T[1]));} void loop(){}', '20'],
 ['do-while + break', 'void setup(){Serial.begin(9600); int i=0; do{ i++; if(i==3) break; }while(i<10); Serial.println(i);} void loop(){}', '3'],
 ['constrain / map', 'void setup(){Serial.begin(9600); Serial.println(constrain(15,0,10)); Serial.println(map(5,0,10,0,100));} void loop(){}', '10\n50'],
 ['millis timing', 'unsigned long t0=0; int n=0; void setup(){Serial.begin(9600);} void loop(){ if(millis()-t0>=50){t0=millis(); n++; if(n==3) Serial.println("tick3");} }', 'tick3'],
 ['recursion', 'int fib(int n){return n<2?n:fib(n-1)+fib(n-2);} void setup(){Serial.begin(9600); Serial.println(fib(10));} void loop(){}', '55'],
 ['pointer array of strings', 'const char* msgs[] = {"a","b"}; void setup(){Serial.begin(9600); Serial.println(msgs[1]);} void loop(){}', 'b'],
 ['char* string pointer', 'void setup(){Serial.begin(9600); const char *s = "hi"; Serial.println(s);} void loop(){}', 'hi'],
 ['int* pointing at an array (indexing)', 'int arr[3]={1,2,3}; void setup(){Serial.begin(9600); int *p = arr; Serial.println(p[2]);} void loop(){}', '3'],
 ['bitwise & is not address-of', 'void setup(){Serial.begin(9600); int a=6,b=3; int c = a &b; int d = a & b; byte f=7; f &= 5; Serial.println(c); Serial.println(d); Serial.println(f); if (a & b) Serial.println("t");} void loop(){}', '2\n2\n5\nt'],
 ['logical && with variables', 'void setup(){Serial.begin(9600); int a=1,b=1; if (a && b) Serial.println("y");} void loop(){}', 'y'],
 ['const char*', 'const char* msg="hi"; void setup(){Serial.begin(9600); Serial.println(msg);} void loop(){}', 'hi'],
 ['Serial.parseInt', 'void setup(){Serial.begin(9600);} void loop(){ if(Serial.available()){ int v=Serial.parseInt(); Serial.println(v*2); } }', '42', '21\n'],
['pointer to int parameter', 'void setP(int *p){*p=9;} void setup(){Serial.begin(9600); int a=1; setP(&a); Serial.println(a);} void loop(){}', '9'],
 ['classic swap(&x,&y)', 'void sw(int *a, int *b){ int t=*a; *a=*b; *b=t; } void setup(){Serial.begin(9600); int x=1,y=2; sw(&x,&y); Serial.println(x); Serial.println(y);} void loop(){}', '2\n1'],
 ['reference parameter', 'void inc(int &n){ n += 5; } void setup(){Serial.begin(9600); int a=1; inc(a); inc(a); Serial.println(a);} void loop(){}', '11'],
 ['reference swap + global', 'int g=7; void swp(int &a, int &b){ int t=a; a=b; b=t; } void setup(){Serial.begin(9600); int h=3; swp(g,h); Serial.println(g); Serial.println(h);} void loop(){}', '3\n7'],
 ['reference passed through two functions', 'void inner(int &v){ v *= 2; } void outer(int &v){ inner(v); v += 1; } void setup(){Serial.begin(9600); int a=5; outer(a); Serial.println(a);} void loop(){}', '11'],
 ['pointer variable alias', 'void setup(){Serial.begin(9600); int a=1; int *p=&a; *p=3; (*p)++; *p += 5; Serial.println(a); Serial.println(*p);} void loop(){}', '9\n9'],
 ['pointer re-targeted', 'void setup(){Serial.begin(9600); int a=1,b=2; int *p=&a; *p=10; p=&b; *p=20; Serial.println(a); Serial.println(b);} void loop(){}', '10\n20'],
 ['pointer to array element / struct field', 'struct P{int x;}; P q; int arr[3]={1,2,3}; void setv(int *p, int v){ *p = v; } void setup(){Serial.begin(9600); setv(&arr[1], 50); setv(&q.x, 8); Serial.println(arr[1]); Serial.println(q.x);} void loop(){}', '50\n8'],
 ['float and byte references', 'void half(float &f){ f = f / 2; } void bump(byte &b){ b++; } void setup(){Serial.begin(9600); float x=5.0; byte y=255; half(x); bump(y); Serial.println(x); Serial.println(y);} void loop(){}', '2.50\n0'],
 ['pointer to array parameter still works', 'void fill(byte *buf, int n){ for(int i=0;i<n;i++) buf[i]=i*2; } byte data[4]; void setup(){Serial.begin(9600); fill(data,4); fill(&data[0],4); Serial.println(data[3]);} void loop(){}', '6'],
 ['pointer to struct (->)', 'struct R{int a;}; void bump(R *r){ r->a += 2; } R rec; void setup(){Serial.begin(9600); bump(&rec); bump(&rec); Serial.println(rec.a);} void loop(){}', '4'],
 ['const reference is by value', 'int dbl(const int &x){ return x*2; } void setup(){Serial.begin(9600); int a=4; Serial.println(dbl(a));} void loop(){}', '8'],
 ['function pointer variable', 'int dbl(int x){return x*2;} void setup(){Serial.begin(9600); int (*fp)(int)=dbl; Serial.println(fp(21)); Serial.println((*fp)(4));} void loop(){}', '42\n8'],
 ['function pointer parameter', 'int dbl(int x){return x*2;} int apply(int (*f)(int), int v){ return f(v)+1; } void setup(){Serial.begin(9600); Serial.println(apply(dbl, 5));} void loop(){}', '11'],
 ['table of function pointers', 'void a(){Serial.println("a");} void b(){Serial.println("b");} void (*tbl[2])() = {a,b}; void setup(){Serial.begin(9600); tbl[1](); tbl[0]();} void loop(){}', 'b\na'],
 ['typedef function pointer', 'typedef int (*Op)(int,int); int add(int a,int b){return a+b;} int run(Op o){ return o(2,3); } void setup(){Serial.begin(9600); Op p=add; Serial.println(p(4,5)); Serial.println(run(add));} void loop(){}', '9\n5'],
 ['lambda', 'void setup(){Serial.begin(9600); auto f=[](int a){return a+1;}; Serial.println(f(4));} void loop(){}', '5'],
 ['lambda with capture', 'int n=0; void setup(){Serial.begin(9600); auto inc=[&](int k){ n+=k; }; inc(2); inc(3); Serial.println(n);} void loop(){}', '5'],
 ['lambda with delay inside', 'void setup(){Serial.begin(9600); auto f=[](){ delay(10); Serial.println("done"); }; f();} void loop(){}', 'done'],
 ['lambda as interrupt callback', 'volatile int hits=0; void setup(){Serial.begin(9600); pinMode(2,INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(2), [](){ hits++; }, FALLING); delay(10); Serial.println("ok");} void loop(){}', 'ok'],
 ['function template', 'template <typename T> T mx(T a,T b){return a>b?a:b;} void setup(){Serial.begin(9600); Serial.println(mx(3,8)); Serial.println(mx<int>(9,2));} void loop(){}', '8\n9'],
 ['std::function', '#include <functional>\nvoid setup(){Serial.begin(9600); std::function<int(int)> f=[](int a){return a+1;}; Serial.println(f(2));} void loop(){}', '3'],
 ['namespace', 'namespace N{ int v=5; int twice(int x){ return x*2+v; } } void setup(){Serial.begin(9600); Serial.println(N::v); Serial.println(N::twice(3));} void loop(){}', '5\n11'],
 ['union', 'union U{ int i; byte b[2]; }; void setup(){Serial.begin(9600); U u; u.i=0x0102; Serial.println(u.b[0]);} void loop(){}', '2', null, true],
];
let nGood = 0, bad = [];
for (const [name, code, want, send, unsupported] of CPP) {
  const B = V.makeBuilder(); B.add('UNO', 12, 14, 0, { code }); const r = V.runProject(B.S, { time: .3, events: send ? [{ t: .05, send, to: 'UNO1' }] : [] }), out = ((r.serial || {}).UNO1 || '');
  const ok = !(r.errors || []).length && out.includes(want);
  if (unsupported) { const flagged = V.analyzeCompat(code, 'cpp', 'UNO').some(f => f.level === 'error' && /پشتیبانی نمی‌شود/.test(f.msg)); check('C++ (known unsupported) ' + name + ': fails loudly and is flagged by the analyzer', !ok && ((r.errors || []).length > 0) && flagged, [r.errors, out, flagged]); }
  else check('C++ ' + name, ok, [r.errors, out]);
}
const PY = [
 ['class', "class C:\n    def __init__(self):\n        self.n=0\n    def inc(self):\n        self.n+=1\nc=C()\nc.inc(); c.inc()\nprint(c.n)", '2'],
 ['list comprehension', "print(sum([x*x for x in range(4)]))", '14'], ['dict', "d={'a':1,'b':2}\nd['c']=3\nprint(len(d), d['b'])", '3 2'], ['f-string', "x=5\nprint(f'v={x}')", 'v=5'],
 ['try/except ZeroDivisionError', "try:\n    x = 1/0\nexcept ZeroDivisionError:\n    print('zde')", 'zde'], ['modulo by zero', "try:\n    x = 5 % 0\nexcept ZeroDivisionError:\n    print('mod0')", 'mod0'],
 ['global', "n=0\ndef f():\n    global n\n    n+=1\nf(); f()\nprint(n)", '2'], ['tuple unpacking', "a,b=1,2\na,b=b,a\nprint(a,b)", '2 1'], ['slices', "s='abcdef'\nprint(s[1:4], s[-2:])", 'bcd ef'],
 ['% formatting', "print('%d-%s' % (7,'x'))", '7-x'], ['range with step', "print(list(range(0,10,3)))", '[0, 3, 6, 9]'], ['nested function', "def o():\n    def i(x):\n        return x+1\n    return i(1)\nprint(o())", '2'],
 ['while/break (single-line if)', "i=0\nwhile True:\n    i+=1\n    if i>=3: break\nprint(i)", '3'], ['lambda (2 params)', "f=lambda a,b:a+b\nprint(f(2,3))", '5'], ['lambda with call body', "f=lambda x: abs(x)+1\nprint(f(-4))", '5'],
 ['str methods', "print('a,b'.split(','), 'Hi'.upper(), ' x '.strip())", "['a', 'b'] HI x"], ['// % ** /', "print(7//2, 7%3, 2**5, 7/2)", '3 1 32 3.5'], ['bytearray', "b=bytearray([1,2,3])\nb[0]=9\nprint(b[0], len(b))", '9 3'],
 ['enumerate(zip()) nested unpack', "for i,(a,b) in enumerate(zip([1,2],[3,4])):\n    print(i,a+b)", '0 4'], ['sorted/min/max', "print(sorted([3,1,2]), min(4,2), max([1,9]))", '[1, 2, 3] 2 9'], ['time.ticks_ms', "import time\nt=time.ticks_ms()\nprint(t>=0)", 'True'],
 ['ternary inside call', "v=5\nprint('hi' if v > 3 else 'lo')", 'hi'], ['generator (known unsupported)', "def g():\n    for i in range(3):\n        yield i\nprint(list(g()))", '[0, 1, 2]', true],
];
for (const [name, code, want, unsupported] of PY) {
  const B = V.makeBuilder(); B.add('PICO', 12, 14, 0, { code, lang: 'py' }); const r = V.runProject(B.S, { time: .2 }), out = ((r.serial || {}).PICO1 || '');
  const ok = !(r.errors || []).length && out.includes(want);
  if (unsupported === true) check('MicroPython (known unsupported) ' + name + ': fails and is flagged', !ok && V.analyzeCompat(code, 'py', 'PICO').some(f => /پشتیبانی نمی‌شود/.test(f.msg)), [r.errors, out]); else check('MicroPython ' + name, ok, [r.errors, out]);
}
summary('transpiler corpus');
