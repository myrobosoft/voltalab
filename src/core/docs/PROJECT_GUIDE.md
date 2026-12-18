# VoltaLab — project guide for AI assistants (prompt-only workflow)

> راهنمای طراحی/ویرایش/تست پروژه‌ی شبیه‌سازی با هوش مصنوعی (فقط با پرامپت). این متن را به مدل بدهید؛ مدل JSON پروژه را می‌نویسد یا ویرایش می‌کند و با API آن را اجرا و تست می‌کند.

VoltaLab simulates circuits and firmware in the browser. A **project is one JSON object** (`format:"voltalab"`, version 2). You can create it from scratch, change an existing one, run it, read the results and fix it — all through JSON and the `VoltaLab` API (browser console) or the CLI (`node voltalab-cli.js`).

## 1. The loop
```
describe → write/patch JSON → VoltaLab.import(json) → VoltaLab.run({time}) → read result / warnings
        → VoltaLab.test() (project "tests") → fix → repeat → VoltaLab.export() is the final answer
```
Rules: change the **minimum** needed, keep `ref`s stable, never put explanations inside the JSON, always add/refresh `tests` so the result is verifiable.

## 2. Project JSON (annotated)
```jsonc
{
  "format": "voltalab", "version": 2, "name": "LED + button", "description": "…",
  "components": [
    { "ref": "UNO1", "type": "UNO", "props": { "lang": "cpp", "code": "void setup(){…} void loop(){…}" } },
    { "ref": "R1",   "type": "R",   "props": { "value": "330" } },
    { "ref": "LED1", "type": "LED", "props": { "color": "red" } },
    { "ref": "SB1",  "type": "BTN" },
    { "ref": "GND1", "type": "GND" }
    // optional: "x":16,"y":10 (grid units, 20 px) and "rot":0|1|2|3 — omit them and the app lays out automatically
  ],
  "links": [ ["UNO1.D13","R1.1"], ["R1.2","LED1.A"], ["LED1.K","GND1.GND"] ],   // pin ↔ pin ("REF.PIN"); auto-routed wires
  "nets":  [ { "name":"VCC", "pins":["V1.+","R1.1"] } ],                         // alternative: a named net with several pins
  "wires": [ { "from":[16,10], "to":[20,10] } ],                                  // manual wires by grid coordinates (rare)
  "sim":   { "dt":"auto", "integrator":"be", "temp":27, "speed":1 },              // dt "auto" or seconds; integrator "be"|"trap"; temp °C
  "tests": [ { "name":"LED blinks", "checks":[ {"t":0.25,"led":"LED1","on":true} ], "events":[] } ],
  "parts": []                                                                      // custom parts (plugin) used by this project
}
```
Probes: add a component `{ "ref":"P1", "type":"PROBE", "props":{} }` and link it to a pin (`["P1.P","R1.2"]`), or use the UI.
* **Pins** are written `REF.PIN`. Names are case-insensitive; `VoltaLab.catalog()` lists the exact pin names and props of every type. Typical: `R/C/L` pins `1 2`; `LED/D/ZENER` `A K`; `NPN/PNP` `B C E`; `NMOS/PMOS` `G D S`; `V/ACV/I` `+ −` (ASCII `-` works); `POT` `A B W`; `OPAMP` `+ − OUT`; `SW/BTN` `1 2`; `GND` `GND`. Ref prefixes: `R C L D LED Q M V FG(ACV) SB(BTN) SW …` (the app names new parts automatically).
* **Ground**: every `GND` symbol and every pin of kind ground (board GND pins, `GND` of ICs) is the same global node. A circuit needs at least one.
* **Power**: `V` (DC, `props.value:"5"`), `ACV` function generator (`wave: sine|square|tri|saw`, `amp`, `freq`, `offset`, `duty`), `I` current source. Boards with `5V`/`3V3`/`VIN` pins supply those rails themselves.
* **Auto layout/route**: if `x`,`y` are missing the app places parts; `links/nets` are routed automatically (a few may stay "virtual" — electrically still connected). Use `VoltaLab.autoRoute()` to retry.
* `props.value` strings accept SI suffixes: `"4.7k"`, `"100n"`, `"1meg"`, `"2.2u"`. Numbers also work.

## 3. Boards and firmware
| type | pin names | logic | ADC | languages |
|---|---|---|---|---|
| `UNO`, `NANO` | `D0..D13`, `A0..A5` (Nano `A6,A7`), `5V 3V3 VIN GND` | 5 V | 10 bit | C++ (Arduino), JS (+ C with AVR registers) |
| `MEGA` | `D0..D53`, `A0..A15`, `Serial1..3` | 5 V | 10 bit | C++, JS |
| `PICO` | `GP0..GP28`, `3V3 VBUS VSYS GND` | 3.3 V | 10/16 bit | C++, MicroPython, JS |
| `ESP32` | `G0..G39` (alias `GPIOn`), `3V3 5V GND` | 3.3 V | 12 bit | C++, MicroPython, JS (virtual WiFi/MQTT) |
| `BLUEPILL` | `PA0..PA15 PB0..PB15 PC13..15`, `3V3 5V GND` | 3.3 V | 12 bit | C++ (STM32duino), C (HAL), MicroPython, JS |
| `NUCLEO_F401RE` | `D0..D15 A0..A5` (also `PA5`, `PB3`…) | 3.3 V | 12 bit | same as STM32 |
| custom MCU (plugin) | defined by the part | any | any | per part |

**Code** lives in `props.code` (text) with `props.lang`: `"cpp"` (default; Arduino-style or plain C), `"py"` (MicroPython), `"js"`. Additional files go in `props.files` — `{"motor.h":"…","util.cpp":"…"}`; `#include "motor.h"` is inlined and extra `.ino/.c/.cpp` files are appended (like Arduino tabs). In the UI: code tab → *وارد کردن…* imports `.ino .c .cpp .h .py .js` (the file containing `setup()` / `int main(` / `import machine` becomes the main program).

Supported styles of C/C++: `setup()/loop()` Arduino sketches; **`int main(void)`** programs without setup/loop (they run forever with `while(1)` and `delay`); **AVR bare-metal** on Uno/Nano (`DDRB |= (1<<DDB5); PORTB ^= (1<<PORTB5); _delay_ms(500);`, `PINx`, `_BV`); **STM32 HAL/CubeMX** (`HAL_GPIO_WritePin/TogglePin/ReadPin/Init`, `HAL_Delay`, `GPIOA->ODR/BSRR`, `GPIO_InitTypeDef`, `SystemClock_Config` stubs, **ADC** `HAL_ADC_ConfigChannel/Start/PollForConversion/GetValue` — channel n = PA0–7, PB0/1, PC0–5 — and **timer PWM** `HAL_TIM_PWM_Start` + `__HAL_TIM_SET_COMPARE` on the default CubeMX pins: TIM1 = PA8–11, TIM2 = PA0–3, TIM3 = PA6/PA7/PB0/PB1, TIM4 = PB6–9; no timer interrupts, DMA or encoder mode). `printf/puts/putchar` print to the serial console. Libraries: Serial/Serial1.. (UART devices of the parts plugin: GPS, AT modules …), Wire (real I²C devices), SPI (**real master**: `SPI.begin/transfer/transfer16/beginTransaction(SPISettings)`, modes 0–3, MSB/LSB; one byte ≈ 1 ms of simulated time — also bit-banged `shiftIn/shiftOut`), Servo, LiquidCrystal(+I2C), Adafruit SSD1306/GFX, ST7735/ILI9341, NeoPixel, DHT, MPU6050, BMP280, RTClib (DS3231), Stepper, AccelStepper, SoftwareSerial, EEPROM, WiFi/HTTPClient/PubSubClient (virtual network), FreeRTOS tasks/queues/semaphores, ESP32 hardware timers, TimerOne.
Timing is simulated: `delay(ms)` advances simulation time; busy loops are throttled. Interrupts (`attachInterrupt`, TimerOne, ESP32 hardware timers) work at simulation-step resolution (not cycle-accurate; the ISR runs between steps). Not supported: DMA, real clock accuracy, blocking `while(!Serial)` forever, STL containers, templates, dynamic memory (`malloc`).

**Simulator ≠ real board.** The firmware runs in a JavaScript interpreter: no real compiler, no real memory limits, ideal timing. Always read `run().compat` / `VoltaLab.checkCompat()` (static analysis of code-vs-board problems: wrong-board APIs, non-existent/flash/input-only pins, 16-bit `int` overflow on AVR, RAM estimate, `delay()` in an ISR, missing `Serial.begin`, 10- vs 12-bit ADC `map`) and the board limit warnings (`⚠ UNO1.D13: …` voltage above the pin's absolute maximum, current above 40 mA, 5 V on a 3.3 V pin). Treat the simulation as proof of logic and wiring, **not** as proof that the code compiles and runs on hardware.

**MicroPython pin names**: `Pin(25)` or by name — `Pin('LED')`, `Pin('GP15')`, `Pin('G4')`/`Pin('GPIO4')`, `Pin('PA5')`, `Pin('PC13')`, `Pin('A0')`, `Pin('D13')` (case-insensitive; an unknown name raises a clear error).

**Pin numbers in code**: Arduino boards use `13`, `A0`; Pico `25` (`LED_BUILTIN`), `26`; ESP32 `2`, `34`; STM32 `PA5`, `PC13`, `LED_BUILTIN` (Blue Pill LED is active-low: `LOW` = on). In `links` use the board's pin **label** (`UNO1.D13`, `ESP1.G4`, `BP1.PA0`, `NUC1.D9`).

Console output (`Serial.print`, `printf`, MicroPython `print`) appears in `run().serial["UNO1"]` and in the Serial Monitor tab.

## 4. Running and reading results
```js
VoltaLab.import(projectJson)          // loads; returns {components, wires, unroutedLinks, route:{…}}
const r = VoltaLab.run({ time: 2 });  // simulate 2 s
r.ok, r.errors[], r.warnings[]        // errors: compile/runtime/DC failures; warnings: convergence, datasheet limits, missing wiring…
r.nodes["R1.2"]                       // node voltage by pin ref;   r.pins  (board pin states)
r.probes[], r.leds["LED1"], r.serial["UNO1"], r.lcds, r.servos, r.motors     // device outputs
VoltaLab.test()                       // runs project "tests" → [{name, pass, checks:[…]}]
VoltaLab.export()                     // current project JSON (use as the final answer)
```
Other calls: `VoltaLab.ac({f1,f2,ppd,out})` Bode; `fft({out,time,fund})` spectrum/THD; `noise({out,fstart,fstop})`; `paramSweep({param,from,to,steps})`; `monteCarlo({metric,out,runs,tol})`; `spice()`; `setProp("R1","value","2k")`; `setCode("UNO1", code, "cpp")`; `autoRoute()`; `catalog()`; `plugins()`; `aiGuide()`; `checkCompat()`. CLI: `node voltalab-cli.js project.json --run 2 --test --route`; `--example <id>`; `--list-examples`; `--catalog`; `--format`; `--ai-guide`; `--compat` (code-vs-board report).

**API errors (in the page)**: `VoltaLab.import / run / setProp / setCode / ac / fft / noise / paramSweep / monteCarlo / dcSweep / netlist` never throw — a failure returns `{ "ok": false, "error": { "code": "bad_json" | "unknown_type" | "duplicate_ref" | "bad_link" | "unknown_ref" | "bad_format" | "error", "message": "…", "hint": "…" } }` and a success has `"ok": true`. Branch on `ok`, read `error.code`, fix the project and retry. (`run()` also reports firmware problems in `errors[]` with `ok:false`.)

**Security**: firmware is hardened (host globals such as `window/localStorage/fetch/process` are hidden; `constructor`, `__proto__`, `Function`, `eval`, `import()` are rejected with `محدودیت امنیتی`) and the app asks for confirmation before running code that came from an imported file. This is defence in depth, not a perfect sandbox — do not run projects from sources you do not trust.

**Supported C/C++ subset (what to write)**: variables, arrays (1-D/2-D), `struct`/`typedef struct` (also arrays of structs and brace initializers), `enum`, simple `class`es, `static` locals, `#define` macros (also with arguments), **pointers and references to plain variables** (`int *p = &a; *p = 3;`, `void f(int &x)`, `swap(&x,&y)`, `&arr[i]`, `&s.field`, pointer-to-struct with `->`, pointers to arrays with `p[i]`), **function pointers** (`int (*f)(int)`, `typedef int (*Op)(int,int)`, tables `void (*t[2])()`), **lambdas** (`[&](int k){…}`, also as interrupt/task callbacks; `delay()` inside is fine), **function templates** (`template <typename T> T mx(T a, T b)`; types are erased), **namespaces** (qualified use `N::f()`; `using namespace` is not supported), recursion, `switch`, `String`, writable `char` buffers with `strlen strcpy strcat strcmp sprintf snprintf dtostrf itoa atoi atof memset memcpy`, `printf/puts`. **Not supported** (rewrite before simulating; `checkCompat()` flags them): unions, class templates, pointer arithmetic (`*p++`, `p + 1`), `using namespace`. Writes made *through* a pointer/reference do not apply the 16-bit `int` wrap-around of AVR boards (the variable itself still does). **MicroPython**: classes, comprehensions, dict/list/tuple, f-strings, try/except (incl. `ZeroDivisionError`), lambdas, slices, `bytearray`, `enumerate/zip`; **not** generators (`yield`).

## 5. Tests (put them in `tests`)
`"tests":[{"name":"…","checks":[…],"events":[…]}]` — every check has `"t"` (seconds when evaluated) plus one measurement and optional `min`/`max`:
| check | meaning |
|---|---|
| `{"t":0.5,"v":"R1.2","min":1.8,"max":2.2}` | node voltage at a pin (`REF.PIN`) |
| `{"t":0.5,"vdiff":["R1.1","R1.2"],"min":…}` | voltage difference |
| `{"t":0.5,"i":"R1","min":…}` | current through a 2-terminal element |
| `{"t":0.5,"led":"LED1","on":true}` | LED visibly lit (brightness > 10 %); `"on":false` = dark. Without `on`, `min`/`max` apply to brightness 0…1 |
| `{"t":1,"serial":"UNO1","contains":"text"}` | firmware printed text (also `matches` regex) |
| `{"t":1,"lcd":"LCD1","row":0,"contains":"Hi"}` / `{"oled":"OLED1","litMin":100}` / `{"tft":"TFT1","litMin":2000}` / `{"neopixel":"NP1","index":0,"minSum":100}` | displays and LED strips |
| `{"t":1,"servo":"SV1","min":80,"max":100}` / `{"motor":"M1","max":10}` / `{"relay":"K1","engaged":true}` / `{"stepper":"STP1","min":190,"max":205}` | actuators (angle °, rpm, state, full steps) |
| `{"t":0.02,"probe":"P1","field":"vpp","min":6}` | scope measurement of probe `P1` over the time so far (`window`: seconds, optional). `field`: `last min max vpp avg rms freq` |
| `{"t":0,"ac":"P2","f":1592,"min":-6.5,"max":-5.5}` | gain in dB at a frequency |
| `{"t":0.02,"thd":"P2","fund":1000,"max":5}` / `{"t":0,"noise":"P2","fstart":1,"fstop":1e8,"max":2e-7}` | THD %, total output noise (V rms) |
| `{"t":3,"partstate":"U2","var":"cnt","min":5,"max":7}` | state variable of a custom logic/I²C part (plugin) |
`events` change something while running (each has `"t"`): `{"t":0.2,"set":{"ref":"S1","prop":"closed","value":true}}` (switch `closed`, potentiometer `pos` 0–100, LDR `light`, source `value`, …); `{"t":0.2,"press":"SB1"}` presses a push button and `{"t":0.4,"press":"SB1","down":false}` releases it; `{"t":0.3,"send":"on\n","to":"UNO1"}` types text into a board's serial input.
Guidelines: test **behaviour at 2–4 times** (initial, after an event, steady state); choose tolerances from the circuit (resistors ±5 % → ±8 %); check serial text for firmware, a voltage for analog; evaluate after settling (≥ 5 time constants).

**AVR ADC/PWM (ATmega328P datasheet)**: `analogRead` = ⌊Vin·1024/Vref⌋ (clipped at 1023); `analogReference(INTERNAL)` selects the 1.1 V reference (Mega also `INTERNAL2V56` = 2.56 V); `analogWrite` runs at 976.56 Hz on pins 5/6 (Mega: 4/13) and 490.20 Hz on the others.

**Numerical accuracy** (measured against closed-form results, `tests/accuracy.test.js`): AC analysis (`ac`) is exact (RC corner −3.01 dB, RLC skirts to ±0.05 dB). Transient analysis uses Backward Euler; with `"dt":"auto"` (the default) the step is chosen from the circuit's RC/RL/LC time constants and source frequencies, giving ≤ 1.5 % error on RC/RL step responses (a fixed 50 µs step gave 2–5 % on τ = 1 ms and +21 % on τ = 100 µs). Setting a numeric `sim.dt` disables this — keep it ≤ τ/50 of the fastest time constant. The error is largest right after a source edge. Diode/BJT/zener/op-amp operating points agree with hand calculations within the tolerances listed in that test.

## 6. Editing an existing project
1. `const p = VoltaLab.export()`.
2. Apply a **targeted patch**: add components (new unique `ref`), add `links`, change `props`, replace `props.code`; remove by deleting the component **and every link that mentions its ref**.
3. `VoltaLab.import(p)` → `run` → `test`. Never renumber refs of untouched parts.
4. To swap a part keep the same pin roles in the links.
Small changes without re-import: `setProp`, `setCode`.

## 7. Designing a circuit from a description — procedure
1. List parts with exact values (Ohm's law: LED 330 Ω @5 V ≈ 10 mA; base resistor `(Vsupply−0.7)/(Ic/β·0.2)`; pull-ups 10 kΩ).
2. Choose the board by logic level (3.3 V boards need 3.3 V sensors).
3. Write components + links (every net has ≥ 2 pins; every input pin is driven or pulled).
4. Write firmware that prints a status line you can test.
5. Add tests, run, read `warnings`, fix.

## 8. Errors and fixes
| message / symptom | cause → fix |
|---|---|
| `پایه‌ی نامعتبر در پیوند: X.Y` (invalid pin in link) | wrong ref/pin name → check `catalog()` |
| `توابع setup() و loop() یافت نشد` | the board has no code or neither setup/loop nor `main` → set `props.code` |
| `خطای کامپایل … (نزدیک خط N)` | syntax error near line N of the (inlined) code |
| `«x» تعریف نشده یا پشتیبانی نمی‌شود` | unsupported library/function → rewrite with supported API (§3) |
| `همگرایی ضعیف` / singular matrix / floating node | missing ground, a node with a single connection, ideal sources in a loop → add ground / resistor |
| LED never lights | polarity (A→K), resistor missing, pin not `OUTPUT`, active-low board LED |
| ADC reads 0 | floating input, wrong pin, 12 vs 10 bit scaling |
| `⚠ … حداکثر مطلق` / `⚠ UNO1.D5: ولتاژ …` / `⚠ …: جریان … mA` | a datasheet limit exceeded (custom part `ratings`, or a board pin's voltage/current) → fix the circuit (level shifter, series resistor) |
| `🔧 REF (خط N): …` | compatibility finding: the code would not compile or behave the same on the real board → fix the code (see `fix` in `checkCompat()`) |
| plugin flag / API missing | that plugin is not in this build (`VoltaLab.plugins()`) |

## 9. Accuracy checklist
- [ ] units (Ω, F, H, V) and SI suffixes correct; polarity of LEDs/diodes/electrolytics.
- [ ] logic levels compatible; level shifting stated when mixing 5 V and 3.3 V.
- [ ] current limited (LEDs, transistor bases, GPIO ≤ 20 mA in practice).
- [ ] I²C pull-ups are not modelled (devices work without them); addresses unique.
- [ ] firmware prints something testable; `delay` lengths consistent with `tests` times.
- [ ] every claim in the answer is backed by a passing test or a read `run()` value.

## 10. Prompt templates
**New project**
```
Design a VoltaLab project: <requirements>. Use board <type>. Output ONE JSON object (format "voltalab" v2) with
components, links, firmware in props.code and >= 3 tests (voltage/LED/serial). Then run VoltaLab.import / run / test
and fix everything until test() passes and warnings are empty. Return only the final JSON.
```
**Modify**
```
Here is the current project JSON: <json>. Change: <request>. Keep all other refs/links. Output the full updated JSON and
add or update tests for the change. Verify with run()/test() before answering.
```
**Convert a sketch**
```
Make a project that runs this code on <board>: <code>. Infer the circuit from the pins used (LEDs with resistors, buttons to
GND, sensors…). Put the code unchanged in props.code (or props.files for extra files). Add tests on serial output and pin effects.
```
**Review**
```
Review this project JSON against these requirements/datasheet values: <…>. List defects (wrong pins, values, polarity, levels),
fix them, run test(), and return the corrected JSON plus a short change list.
```
