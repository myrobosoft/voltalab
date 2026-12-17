# From datasheet to VoltaLab part — playbook for an AI assistant

> راهنمای هوش مصنوعی: از دیتاشیت یک قطعه‌ی دقیق (پایه‌بندی، ظاهر، رفتار، حدود مجاز، تست) بسازید. این فایل را همراه `VOLTALAB_PART_FORMAT.md` (مرجع کامل فرمت) به مدل بدهید.

You are given a component name or a datasheet (text, table, or image). Produce **one JSON object** (`voltalab-part` v1) that matches the datasheet **pin for pin**, looks like the real package, behaves like the real part where the simulator can express it, enforces the datasheet limits and carries self-tests. Then validate and test it with the API and fix every message until both are clean.

## 0. Work loop (always)
```
1. read the datasheet  →  2. write JSON  →  3. VoltaLab.validatePart(json)   (fix every error/warning by its `path`)
                                         →  4. VoltaLab.testPart(json)       (fix until ok:true)
                                         →  5. VoltaLab.registerPart(json)   (now usable: {"type":"YOUR_TYPE"})
```
CLI equivalent: `node voltalab-cli.js --validate-part p.json` and `--test-part p.json`. Never invent pins: if the datasheet is ambiguous, say so in `doc.notes` and choose the most common variant.

## 1. Collect from the datasheet (in this order)
| need | where in the datasheet | goes to |
|---|---|---|
| exact part number, manufacturer, revision | cover page / footer | `source` |
| package + pin count | "Ordering information", "Package outline" | `symbol.package` |
| **pin number → name → type → description** | "Pin configuration / Pin functions" table | `pins[]` |
| top-view drawing (pin 1 marker) | "Pin configuration" figure | check numbering direction |
| device marking text | "Package marking" | `symbol.marking` |
| supply range, absolute maximums | "Recommended operating conditions", "Absolute maximum ratings" | `ratings` |
| function / equations / truth table | "Functional description", "Application information" | `model` |
| register map & I²C address | "Register map" / "Serial interface" | `model.i2c` |
| typical values (output level, gain, Vref, tpd) | "Electrical characteristics" | props defaults, `tests` |

## 2. Pins
* One object per **physical** pin: `{"num":1,"n":"VCC","type":"power","desc":"…","alt":["…"]}`. Use `"kind":"nc"` for no-connect pins — a package part must list **all** N pins.
* **Names**: keep the datasheet name; make it a legal token (≤ 12 chars, `A-Z a-z 0-9 _ + - #`): overbar/active-low `/OE`, `~OE` → `OE_N` or `nOE`; `QH'` → `QH_`; `I/O` → `IO`; `V+`/`V-` fine; duplicates get a suffix (`GND`, `GND2`, `VCC2`).
* **Ground**: every ground pin gets `"kind":"gnd"` (they are tied to the global ground). A supply **input** is `"kind":"pwr"`. Only boards/modules with an on-board regulator **output** use `"v5"`/`"v33"`.
* **Numbering direction** (top view, counter-clockwise from the pin-1 dot/notch): the app places the pins for you from `num`. Do not guess coordinates for standard packages.
* **TO-92 / TO-220 / SOT-23**: datasheets show them from the *front* (printed face for TO-92); use that numbering. Variants order E-B-C differently (PN2222A: 1=E 2=B 3=C; BC547: 1=C 2=B 3=E) — copy the variant you are given.

## 3. Pick the package (`symbol.package`)
`DIP8/14/16/20/28/40` (through-hole), `SOIC8/14/16`, `TSSOP14/16/20/28`, `SIP6/8`, `SOT23-3/5/6`, `TO92`, `TO220`, `TQFP32/44/48/64/100`, `QFN16/20/24/32/48`, `AXIAL` (diode/resistor), `MODULE` (breakout board: set `side` per pin, `pcb.color`, `pcb.silk`, `decor`). If the real package is not listed choose the closest one with the same pin count and say so in `doc.notes`.

## 4. Choose the model (decision table)
| the real part is… | use | notes |
|---|---|---|
| passive network / simple analog circuit you can draw with R C L D Q M OPAMP | `model.subckt` | most accurate when a standard equivalent circuit exists (diode `is`,`n`; BJT `beta`,`is`; MOS `vth`,`k`) |
| amplifier/comparator/regulator/sensor described by an equation | `model.sources` | `V`-source: `out` = f(inputs); `I`-source for transconductors/resistors; `clamp()` for rails, `table(x,"x:y,…")` for curves |
| gate, flip-flop, counter, shift register, decoder, FSM, small ROM | `model.logic` | `vdd/gnd` pins, `state`, `on:[{when,do}]`, `outputs`, `tpd` from the datasheet |
| digital-interface sensor/ADC/RTC/EEPROM with registers | `model.i2c` | 7-bit address; `regWidth:2` for 16-bit register chips; values from `V(PIN)` for analog inputs |
| SPI chip (ADC, thermocouple, memory, display driver) | `model.spi` | describe the datasheet **bit frame**: `in` fields, `out` segments, `on` actions; check mode (CPOL/CPHA) and CS polarity |
| serial module (GPS, Bluetooth/AT, CO₂, fingerprint) | `model.uart` | `emit` for periodic data, `on` for command → reply; checksums via `{cs}` or expressions; baud from the datasheet |
| microcontroller / dev board | `model.mcu` | pins + `gpio` numbers + peripherals mapping; firmware runs on it; add `supply` (VCC pin, minimum voltage) for bare chips so an unpowered chip is off |
| a built-in type already is the part (555, regulator…) | wrap it in `subckt` with the **datasheet pin numbers** | see NE555 example |
Combine models when needed. Behaviour the engine cannot express (thermal runaway, EMI, exact timing diagrams) → say so in `doc.notes`.

## 5. Datasheet numbers → fields
* **Recommended operating range** → `ratings[].min/max`; **absolute maximum** → `ratings[].abs` (number = upper limit, `[lo,hi]` for both). Use `pin` (to ground) or `between:[A,B]`. One entry per limit that matters (VCC, inputs, outputs, VCE/VEB…).
* **Equations** → expressions (`V(IN)*gain`, `ln`, `exp`, `table()`); SI suffixes: `4.7k 10u 100n 2meg`.
* **Typical value** (gain, Vref, hFE, resistances) → a `props` entry with that default so the user can change it.
* **Propagation delay** → `logic.tpd` (e.g. `"20n"`). **Output resistance** → `rout`.
* **Logic thresholds** → `logic.threshold` (fraction of supply; CMOS 0.5).

## 6. Appearance
`symbol`: `kind:"package"`, `package`, `title` (short name), `marking` (printed text lines), optional `bodyColor`. For modules add `pcb.color` (green `#1f6f3f`, blue `#173f73`, red `#a3202b`, purple `#4b2a7a`, black `#15171c`) and `decor` shapes (main chip, connectors, LEDs). Keep `label` in the user's language and `title` identical to the printed name.

## 7. Tests (at least 2) — derive them from the datasheet
`tests:[{ "name":"…", "drive":{PIN:value|{waveform}}, "ground":[…], "loads":{PIN:"10k"}, "props":{…}, "time":0.01, "checks":[…] }]`
* nominal operating point (typical output level, gain, regulation value ± datasheet tolerance),
* one limit/edge case (saturation, input at the threshold, enable low),
* for logic: a clock + data sequence and `{"state":"var","approx":…}`,
* for `mcu` parts: `props.code` + `{"serial":"text"}` / `{"pin":"PB5","approx":5,"tol":0.3}`.
Tolerances: datasheet min/max when present, otherwise ±2 % (analog) or ±0.2 V (logic levels).

## 8. Checklist before you answer
- [ ] `source` filled (part number, datasheet id, revision, package).
- [ ] pin count = package count; all numbers 1…N present; every ground pin `gnd`; NC pins listed.
- [ ] names follow the datasheet; active-low names marked (`_N`/`n`).
- [ ] `ratings` contain at least supply min/max/abs; units are volts.
- [ ] model matches the datasheet table (truth table / equation / register map) — re-read one row against your JSON.
- [ ] props have defaults with SI strings; no reserved words as keys.
- [ ] `validatePart` → `ok:true`, no unjustified warnings; `testPart` → `ok:true`.
- [ ] `doc.summary` (one sentence) and `doc.notes` for limitations/assumptions.
Common mistakes: wrong numbering direction; forgetting NC pins; marking GND as `io`; `V()` on a pin that is not in `pins`; negative numbers in unsigned registers; mixing 3.3 V and 5 V logic (`vddDefault`); `table()` with a non-literal string.

## 9. Worked example — NE555 (DIP-8)
Datasheet pin table: 1 GND · 2 TRIGGER · 3 OUTPUT · 4 RESET · 5 CONTROL · 6 THRESHOLD · 7 DISCHARGE · 8 VCC; VCC 4.5–16 V, abs max 18 V.
```json
{ "format":"voltalab-part","version":1,"type":"NE555_DIP8","label":"NE555 timer (DIP-8)","prefix":"U",
  "source":{"manufacturer":"Texas Instruments","partNumber":"NE555","datasheet":"SLFS022I","revision":"I","package":"PDIP-8"},
  "symbol":{"kind":"package","package":"DIP8","title":"NE555","marking":["NE555P","TI 2145"]},
  "pins":[
    {"num":1,"n":"GND","kind":"gnd","type":"power"},{"num":2,"n":"TRIG","type":"input"},
    {"num":3,"n":"OUT","type":"output"},{"num":4,"n":"RESET","type":"input","desc":"active low"},
    {"num":5,"n":"CTRL","type":"analog"},{"num":6,"n":"THR","type":"input"},
    {"num":7,"n":"DIS","type":"open-drain"},{"num":8,"n":"VCC","type":"power"} ],
  "ratings":[{"pin":"VCC","min":4.5,"max":16,"abs":18}],
  "model":{"subckt":{"components":[{"ref":"X1","type":"T555","pins":{"GND":"GND","TRIG":"TRIG","OUT":"OUT","RST":"RESET","VCC":"VCC","DIS":"DIS","THR":"THR","CTRL":"CTRL"}}]}},
  "tests":[{"name":"TRIG low → OUT high","drive":{"VCC":5,"TRIG":0,"RESET":5,"THR":0},"loads":{"OUT":"10k"},"checks":[{"pin":"OUT","min":3}]}] }
```
More complete examples: `VoltaLab.partTemplates()` (NE555, LM358, 74HC595, L7805, PN2222A, 1N4148, ATmega328P DIP-28/TQFP-32, ESP32-C3 SuperMini module, INA219 module with datasheet register formulas).

## 10. Prompt to give the AI
```
You create VoltaLab parts from datasheets. Read VOLTALAB_PART_FORMAT.md and this playbook.
Input: <part number / datasheet text / pinout table>.
Output: ONE JSON object only (voltalab-part v1) with: source, symbol (package+marking), every pin with num/name/type,
ratings from the absolute-maximum and recommended-operating tables, the most faithful model, props, doc, and >= 2 tests.
Then run VoltaLab.validatePart and VoltaLab.testPart (or the CLI) and fix every reported path until both pass.
Do not invent pins or values; write assumptions in doc.notes.
```
