# VoltaLab Custom Part Format (`voltalab-part` v1)

> فرمت JSON برای ساخت **قطعه‌ی سفارشی** در ولتالب. یک قطعه = پایه‌ها + نماد + ویژگی‌ها + **مدل رفتاری**. هوش مصنوعی می‌تواند این JSON را تولید کند، با `VoltaLab.validatePart()` اعتبارسنجی و با `VoltaLab.testPart()` تست کند و با `VoltaLab.registerPart()` به برنامه اضافه کند.

A custom part is a single JSON object. VoltaLab validates it, lays out the symbol automatically, adds it to the palette (group "سفارشی"/custom) and simulates it with the same MNA engine as built-in parts. **No JavaScript is ever executed from a part** — behaviour is described with data and a small safe expression language.

## 1. Minimal example

```json
{
  "format": "voltalab-part", "version": 1,
  "type": "RC_FILTER", "label": "RC low-pass", "prefix": "U",
  "pins": [ {"n":"IN","side":"L"}, {"n":"OUT","side":"R"}, {"n":"GND","side":"B","kind":"gnd"} ],
  "props": [
    {"key":"r","label":"R","type":"num","default":"1k","unit":"Ω"},
    {"key":"c","label":"C","type":"num","default":"100n","unit":"F"}
  ],
  "model": { "subckt": { "components": [
    {"ref":"R1","type":"R","props":{"value":"{r}"},"pins":{"1":"IN","2":"OUT"}},
    {"ref":"C1","type":"C","props":{"value":"{c}"},"pins":{"1":"OUT","2":"GND"}}
  ]}},
  "tests": [ {"name":"DC passes","drive":{"IN":5},"time":0.005,"checks":[{"v":"OUT","approx":5,"tol":0.1}]} ]
}
```

## 2. Top-level fields

| field | type | required | notes |
|---|---|---|---|
| `format` | `"voltalab-part"` | no | recommended |
| `version` | `1` | no | |
| `type` | string | **yes** | unique id: `^[A-Z][A-Z0-9_]{1,23}$`, must not equal a built-in type (`VoltaLab.catalog()`) |
| `label` | string | no | display name (any language) |
| `group` | string | no | palette group, default `"custom"` (`passive src semi logic load periph ctl` also accepted) |
| `prefix` | string | no | reference prefix, 1–4 capital letters (`U`, `IC`, `X`), default `U` → `U1`, `U2` |
| `description` | string | no | |
| `pins` | array | **yes** | 1–80 pins, see §3 |
| `symbol` | object | no | see §4 (default: auto box) |
| `props` | array | no | user-editable parameters, see §5 |
| `model` | object | no | behaviour, see §6. Without a model the part is only a placeholder |
| `source` | object | no | datasheet provenance `{manufacturer, partNumber, datasheet, revision, package}` — shown in the datasheet panel |
| `ratings` | array | no | datasheet limits checked while simulating, see §3.1 |
| `doc` | object | no | `{summary, notes:[...], pinout:{PIN:"text"}}` shown in the datasheet panel |
| `tests` | array | no | self-tests, see §9 |

## 3. Pins

```json
{"n":"VCC","side":"T","kind":"io","desc":"supply"}
```

| field | meaning |
|---|---|
| `n` | name, 1–12 chars of `A-Z a-z 0-9 _ + − #`. Case-insensitive unique. Used in links (`U1.VCC`), expressions (`V(VCC)`) and subckt mappings |
| `side` | `L R T B` – automatic layout on that side of the box (default: GND→B, VCC/VDD→T, OUT/Q/Y→R, else L) |
| `x`,`y` | explicit integer grid position (for `shapes` symbols). Omit when using `side` |
| `num` | **datasheet pin number** (integer ≥ 1). Required for every visible pin when `symbol.kind` is `"package"` (not MODULE): the pin is placed where the package puts that number (§4.1) |
| `type` | datasheet pin type, cosmetic/documentation: `power input output bidir analog passive nc open-drain clock` |
| `alt` | array of alternate-function names (`["SDA","ADC4"]`) shown in the datasheet panel |
| `gpio` | MCU parts only: GPIO number visible to firmware. Omit to auto-number in pin order; `false` = this pin is not a GPIO (reset, crystal…) |
| `kind` | `io` (default), `gnd` (**tied to the global ground net**, like the GND symbol; several allowed: `GND`, `GND2`…), `pwr` (supply input), `v5` / `v33` (the pin **drives** 5 V / 3.3 V — regulator outputs of boards/modules), `nc`, `in`, `out` (`in`/`out`/`nc` cosmetic) |
| `hidden` | `true` → internal net: no terminal on the schematic but usable in `model.sources/logic` and as a subckt net. Use it for internal nodes that behavioural sources must read or drive |
| `desc` | text for the datasheet |

Grid unit = 20 px. Pins are 1 grid apart (pitch). Rotation (R key) works automatically.

### 3.1 `ratings` — datasheet limits
```json
"ratings": [
  {"pin":"VCC", "min":4.5, "max":5.5, "abs":7, "note":"datasheet §6.1"},
  {"pin":"IN",  "abs":[-0.3, 18]},
  {"between":["C","E"], "abs":[-0.5, 40]}
]
```
* `pin` = voltage of that pin to ground; `between:[A,B]` = V(A)−V(B).
* `min`/`max` = recommended operating range → an **ℹ note** when left (only once per run).
* `abs` = absolute maximum (a number = upper limit, or `[lower, upper]`) → a **⚠ warning** ("the part would be damaged"). Warnings appear in the status bar and in `VoltaLab.run().warnings`.
* Transients in the first ~30 solver steps are ignored.

## 4. Symbol

```json
"symbol": { "kind":"box", "title":"AMP", "subtitle":"gain {gain}", "color":"#2b3a55", "width":6 }
```
* `kind: "box"` (default) – rectangle with pin labels; `"triangle"` – op-amp style triangle (use `L` inputs, `R` output).
* `title` – text in the middle (default = `type`). `subtitle` – small text under the title, `{prop}` is replaced by the current property value.
* `width` – optional even integer in grid units; `color` – fill.
### 4.1 `kind: "package"` — realistic physical package (recommended for ICs)
```json
"symbol": { "kind":"package", "package":"DIP8", "title":"NE555", "marking":["NE555P","TI 2145"], "bodyColor":"#1d2027" }
```
Pins are **positioned automatically from their `num`** following the datasheet convention (top view, pin 1 marked with a dot/notch, numbering counter-clockwise):

| `package` | pins | layout |
|---|---|---|
| `DIP8…DIP64`, `SOIC8…64`, `SSOP/TSSOP8…64` | even | left column 1…N/2 top→bottom, right column N/2+1…N bottom→top |
| `SIP2…SIP32` | n | one row, 1…N left→right (pins down) |
| `TO92`, `TO220`, `TO252` (2–5 pins) | n | pins down, 1…N left→right **seen from the front (flat/printed face)** |
| `SOT23` / `SOT23-3`,`-5`,`-6` | 3/5/6 | 3 pins: 1 bottom-left, 2 bottom-right, 3 top; 5/6 pins: 1-2-3 bottom left→right, then top right→left |
| `QFP`/`LQFP`/`TQFP`/`QFN` 16…144 (multiple of 4) | n | pin 1 top-left on the left side; left side top→bottom, bottom side left→right, right side bottom→top, top side right→left |
| `AXIAL` | 2 | horizontal body (diodes/resistors): 1 left, 2 right (cathode band on 2) |
| `MODULE` | any | breakout/dev board: pins use `side` (`L R T B`) in listed order; drawn as a coloured PCB with gold header pads. Extras: `"pcb": {"color":"#173f73", "silk":["USB-C","RST BOOT"]}` and `"decor": [ ...shapes... ]` (chips, connectors, LEDs drawn on the board; `visible/fillIf` expressions work) |

Rules: every one of the N package pins must be present (unused ones as `"kind":"nc"`), numbers unique and within 1…N, otherwise `validatePart` lists exactly which numbers are missing/duplicated. `marking` (≤ 4 lines) is the printed text; `bodyColor` overrides the body colour.

### 4.2 `kind: "shapes"` – draw your own schematic symbol in **grid units** (pins need explicit `x`,`y`):

```json
"symbol": { "kind":"shapes", "shapes":[
  {"t":"rect","x":-2,"y":-1,"w":4,"h":2,"r":0.3,"stroke":"#fff","fill":"#223"},
  {"t":"circle","x":0,"y":0,"r":0.6,"fillIf":[{"if":"V(IN)>2.5","color":"#ff4d4d"}],"fill":"#444"},
  {"t":"line","x1":-3,"y1":0,"x2":-2,"y2":0},
  {"t":"poly","pts":[[0,-1],[1,0],[0,1]],"closed":true},
  {"t":"arc","x":0,"y":0,"r":1,"a0":0,"a1":3.14},
  {"t":"text","x":0,"y":0,"s":"{gain}x","size":11,"align":"center"}
]}
```
Every shape accepts `stroke`, `fill`, `lw` (line width), `visible` (expression) and `fillIf` / `strokeIf` (`[{"if":"expr","color":"#hex"}]`, first true wins) – these expressions can read live pin voltages with `V(PIN)` and props, so symbols can animate (LED glow, needle…). With `"leads": true` (default) a short lead is drawn from each pin toward the symbol.

## 5. Props (user parameters)

```json
{"key":"gain","label":"Gain","type":"num","default":"10","unit":"V/V"}
{"key":"mode","label":"Mode","type":"sel","default":"a","options":["a","b"]}
{"key":"pos","label":"Position","type":"range","min":0,"max":100,"default":50}
{"key":"en","label":"Enable","type":"bool","default":true}
{"key":"note","label":"Note","type":"text","default":""}
```
* `key`: identifier (`^[A-Za-z_][A-Za-z0-9_]{0,23}$`), not a reserved word (`time t dt temp vdd e pi vt true false inf wr` or a function name).
* In expressions every prop is a **number**: `num` accepts SI suffixes (`4.7k`, `10u`, `1meg`), `range` is its value, `bool` is 0/1, `sel` is the option value (if numeric) else its index. `text` props are display-only.
* In subckt components use `"{key}"` (text substitution) or `"=expression"` (evaluated once, e.g. `"=gain*1000"`).

## 6. Model

`model` may combine any of: `subckt`, `sources`, `logic`, `i2c`.

### 6.1 `subckt` – build the part from existing components (macro-model)

```json
"subckt": { "components": [
  {"ref":"R1","type":"R","props":{"value":"{r}"},"pins":{"1":"IN","2":"n1"}},
  {"ref":"D1","type":"D","pins":{"A":"n1","K":"OUT"}},
  {"ref":"Q1","type":"NPN","props":{"beta":"=gain"},"pins":{"B":"n1","C":"OUT","E":"GND"}}
]}
```
* `type`: any built-in type except boards/probe, or another custom part (nesting ≤ 5 levels). Pin names are those of the child type (`VoltaLab.catalog()`; numeric `"1"`,`"2"` index also works).
* Net names in `pins` are: a **part pin name** (connects to that pin), `"0"` (global ground), or any other word = **internal net** (connect ≥ 2 pins to it).
* Children appear in tests/checks as `U1~R1` (e.g. `{"v":"U1~R1.2"}`).

### 6.2 `sources` – behavioural analog sources (like SPICE B-sources, E/G sources)

```json
"sources": [ {"type":"V","out":["OUT"],"expr":"clamp(gain*V(IN,GND), -vmax, vmax)","rout":0.001} ]
```
* `type`: `"V"` (voltage source in series with `rout`, default 1 mΩ) or `"I"` (current from `out[0]` to `out[1]`).
* `out`: 1 or 2 pin names. With one name the other terminal is ground.
* `expr`: expression (§7), may read `V(PIN)`, props, `time`. Nonlinear expressions are solved with Newton iteration (numerical derivative), so avoid discontinuities; use `tanh`, `clamp`.
* optional `min`,`max` clamp the result.
* Example – ideal VCCS / transconductor: `{"type":"I","out":["P","N"],"expr":"gm*V(INP,INN)"}`; resistor with table: `{"type":"I","out":["A","B"],"expr":"V(A,B)/table(celsius,\"-20:98000,25:10000,100:680\")"}`.

### 6.3 `logic` – digital behaviour with state (gates, flip-flops, counters, FSM, ROM)

```json
"logic": {
  "vdd":"VCC", "gnd":"GND", "vddDefault":5, "threshold":0.5, "rout":50, "tpd":"10n",
  "state": {"cnt":0, "mem":[0,0,0,0]},
  "on": [
    {"when":"init", "do":["cnt = 3"]},
    {"when":"rising(CLK)", "do":["cnt = (cnt + 1) % 16", "mem[cnt % 4] = in(D)"]},
    {"when":"in(RST)", "do":"cnt = 0"}
  ],
  "outputs": { "Q0":"bit(cnt,0)", "Q3":{"expr":"bit(cnt,3)","hiz":"!in(OE)"}, "AOUT":{"expr":"cnt*0.3","analog":true} }
}
```
* Evaluated once per simulation step (after the analog solve) – outputs take effect on the next step. With a very fast clock relative to the step (`dt`≈55 µs in auto mode) edges can be missed; keep clocks ≲ 1 kHz or lower `dt`.
* `vdd`/`gnd`: pin names of the supply (optional). Inputs are read as logic `1` when `V(pin) > gnd + threshold·(vdd-gnd)`. Without `vdd` the supply is `vddDefault` (5 V). If `vdd` is given and the supply is < 0.5 V all outputs go high-Z.
* `state`: numbers or numeric arrays (≤ 4096). Only state variables can be assigned.
* `on[]`: handlers run in order each step. `when`: `"always"` (default), `"init"` (first step), or an expression (true = non-zero). `do`: statement or array of statements.
* Statements: `name = expr`, `name += expr` (`-= *= /=`), `name++`, `name--`, `arr[i] = expr`. Several statements may be separated with `;`.
* `outputs`: map *pin → expression* (logic level: non-zero = high = vdd) or `{expr, analog:true, rout, hiz}` (analog: expression is the output voltage; `hiz`: expression, non-zero = disconnected). `tpd` = propagation delay (logic outputs only). Output resistance `rout` default 50 Ω.
* Pins that are outputs should not be driven by anything else (or they fight).

### 6.4 `i2c` – I²C slave device with registers (readable by `Wire` code on every board)

```json
"i2c": { "sda":"SDA", "scl":"SCL", "address":"0x48",
  "state": {"cfg":0, "writes":0},
  "registers": [
    {"addr":"0x00","bytes":2,"name":"TEMP","value":"(V(AIN)*100+offset)*16","signed":true},
    {"addr":"0x02","name":"CONFIG","store":"cfg","writable":true,"value":"cfg","onWrite":["writes += 1"]},
    {"addr":"0x0F","value":"0xA5"}
  ]}
```
* The host writes a register pointer byte, then reads/writes bytes with auto-increment (standard behaviour of Arduino `Wire`).
* `value`: expression evaluated on every read (may use `V(pin)`, props, state, `time`). It is rounded and split into `bytes` (1–4) big-endian (`"endian":"little"` to swap). Negative numbers are two's complement.
* `writable: true` registers can be written by the host: the assembled value is stored in the state variable named by `store` and `onWrite` statements run with the extra variable `wr` (the written value).
* `signed: true` → written values are interpreted as signed.
* Unmapped addresses read 0. A wrong device address gives NACK (`Wire.endTransmission()` returns 2).
* Register/address ranges must not overlap.
* `"regWidth": 2` — word-addressed devices (INA219, ADS1115, TMP117…): the pointer selects a *register*, each register is 2 bytes wide, so `addr` counts registers (`0x00,0x01,0x02…`) and `bytes` is 2. Default `1` = byte-addressed (EEPROM-style).

### 6.5 `mcu` — a microcontroller / board that runs firmware
```json
"model": { "mcu": {
  "family":"avr", "vcc":5, "adcBits":10, "pwmBits":8, "pwmFreq":490,
  "pwm":["PD3","PD5","PD6","PB1","PB2","PB3"],
  "led":{"pin":"PB5","activeLow":false},
  "i2c":{"sda":"PC4","scl":"PC5"}, "spi":{"mosi":"PB3","miso":"PB4","sck":"PB5"},
  "console":{"rx":"PD0","tx":"PD1"},
  "uarts":[{"name":"Serial1","tx":"PA9","rx":"PA10","baud":115200}],
  "adcChannels":["PC0","PC1","PC2","PC3","PC4","PC5"],
  "names":{"D13":"PB5","A0":"PC0"},
  "langs":["cpp","js"], "avrRegs":true, "hal":false } }
```
The part becomes a **board in the palette group "Microcontrollers"**: it gets a code editor (C/C++ Arduino, MicroPython, JavaScript — as allowed by `langs`), runs on the same runtime as Uno/ESP32/Pico/STM32, and can be wired, probed and tested like any board.
* `family`: `avr` (5 V, 10-bit ADC, `avrRegs`), `esp32` (WiFi/BLE/RTOS APIs), `rp2040`, `stm32` (`hal:true` enables HAL/CubeMX C code), `generic`.
* **GPIO numbers** seen by firmware: give a pin `"gpio": N` or leave it out (auto-numbered 0,1,2… in pin order). For Arduino-compatible chips use the Arduino numbering (PD0..PD7 = 0..7, PB0..PB5 = 8..13, PC0..PC5 = 14..19) so `pinMode(13, OUTPUT)` is PB5.
* All pin names that are valid identifiers are also constants in the code (`pinMode(PB5, OUTPUT)`, `PA0`, `GPIO4`…); `names` adds board-style aliases (`D13`, `A0`; `LED_BUILTIN` comes from `led`). `adcChannels` maps `analogRead(0..n-1)`.
* `"supply": {"pin":"VCC", "min":1.8}` — power gating: while the voltage on that pin is below `min` (or the pin is unconnected) the MCU is **off** (firmware stopped, all pins high-impedance, a note is shown); when power returns it **reboots** and runs `setup()` again. Without `supply` the part is always powered.
* Pins of `kind:"v5"/"v33"` are supply **outputs** (a board's regulator); a bare chip's VCC is `kind:"pwr"` and its supply is checked with `ratings`.
* Put test firmware in `tests[].props.code` and check `{ "serial": "text" }`, `{ "pin": "PB5", "approx": 5 }`.

### 6.6 `spi` — SPI slave device (works with hardware `SPI.transfer` **and** bit-banged `shiftIn/shiftOut`)
The device watches the real wires (`CS`, `SCK`, `MOSI`) and drives `MISO` bit by bit, so wiring mistakes behave like on a real board.
```json
"model": { "spi": {
  "mosi":"DIN", "miso":"DOUT", "sck":"CLK", "cs":"CS", "mode":0, "csActive":"low",
  "vdd":"VDD", "gnd":"DGND", "state":{"code":0},
  "in":  [ {"name":"sgl","bit":8,"len":1}, {"name":"ch","bit":9,"len":3} ],
  "on":  [ {"at":12, "do":["code = floor(limit(V(CH0),0,V(VREF))/V(VREF)*1023)"]} ],
  "out": [ {"from":14, "len":10, "value":"code"} ] } }
```
* The transaction is the bit stream between CS falling and rising edges (MSB first). **`in`** captures `len` bits starting at bit offset `bit` into a variable; **`on`** runs statements when `at` bits have been received (and `when` is true); **`out`** loads `value` into the shifter when bit `from` is reached and shifts `len` bits out on MISO (`from:0` = right after CS falls; for words wider than 31 bits use two segments). `begin` / `end` run at CS assert / release.
* `mode` 0–3 = CPOL/CPHA (sample edge: rising for 0/3, falling for 1/2). `csActive` `low` (default) or `high`. MISO is high-impedance while CS is inactive.
* Use `V(PIN)` for analog inputs. Bit masking: the expression `&` is **logical** — use `mod(x, 2^n)` for masks.
* Timing: the simulated master moves one bit per 2 solver steps (~1 byte per ms) — real MHz clocks are not modelled. Zero-width CS/latch pulses written back-to-back by firmware are preserved for one step.
* Examples: `VoltaLab.partTemplates()` → `mcp3008-dip16` (24-clock frame), `max31855-module` (32-bit read-only frame).

### 6.7 `uart` — serial device (GPS, Bluetooth/AT modules, CO₂ sensors …)
```json
"model": { "uart": {
  "rx":"RXD", "tx":"TXD", "baud":9600, "vdd":"VCC", "state":{"n":0},
  "emit":[ {"every":1, "after":0.3, "text":"$GPGGA,{floor(lat)*100+(lat-floor(lat))*60|4,9},N,…*{cs}\r\n"} ],
  "on":[ {"match":"AT\r\n", "do":["n = n + 1"], "reply":"OK\r\n"},
         {"matchBytes":[255,1,134,0,0,0,0,0,121], "replyBytes":[255,134,"floor(ppm/256)","mod(ppm,256)"]} ] } }
```
* `rx` = pin where the device **receives** (wire it to the MCU's TX), `tx` = pin where it **sends**; either may be omitted. `baud` must match the firmware (±3 %), otherwise `?` characters arrive. With `vdd` set the device is silent while that pin is below 1 V.
* `emit`: periodic output — `every` (seconds, expression) and `text` or `bytes`; `after` = delay before the first message.
* `on`: reacts when the received text **ends with** `match`, or matches `regex`, or equals the bytes `matchBytes`; runs `do` statements, then sends `reply` / `replyBytes`; the receive buffer is cleared (`"clear":false` keeps it).
* **Templates** inside `text`/`reply`: `{expr}` inserts a number; formats `{expr|2}` (2 decimals), `{expr|4,9}` (4 decimals, zero-padded to width 9), `{expr|x2}` (hex, width 2), `{expr|c}` (one character); `{cs}` = NMEA checksum (XOR of the characters between `$` and `*`). `bytes` entries are numbers or expressions (`"mod(ppm,256)"`).
* Examples: `neo6m-gps` (NMEA), `at-module`, `mhz19-co2` (binary protocol with checksum).

## 7. Expression language

Safe, deterministic, no JavaScript. Numbers: `1`, `2.5e-3`, `0x1F`, SI suffix `4.7k 10u 1meg 3m 100n 2p` (case-insensitive; `m`=milli, `meg`=mega) and optional unit letters (`10kohm`, `5V`).

| group | members |
|---|---|
| operators (high→low) | `^` or `**` power · unary `- + !` · `* / %` · `+ -` · `< > <= >= == !=` · `&&` `&` · `\|\|` `\|` · `c ? a : b` |
| constants | `pi`, `e`, `vt` (thermal voltage), `time` or `t`, `dt`, `temp` (°C), `vdd` (logic supply), `true`, `false`, `inf` |
| math | `abs sqrt exp ln log log10 sin cos tan asin acos atan atan2 sinh cosh tanh floor ceil round trunc sign step(x) hypot pow(a,b) mod(a,b) min(...) max(...) clamp(x,lo,hi) limit(x,lo,hi) if(c,a,b) rand() bit(n,i) xor(a,b) and(a,b) or(a,b) not(x)` |
| interpolation | `table(x,"x1:y1,x2:y2,...")` (alias `pwl`) – the table must be a string literal; linear interpolation, clamped at the ends |
| circuit | `V(PIN)` voltage of a pin (ground = 0) · `V(A,B)` difference · `in(PIN)` logic level 0/1 · `rising(PIN)` `falling(PIN)` `changed(PIN)` edge since the previous step (logic & i2c models) |

Division by zero returns 0, overflow is clamped – expressions never throw at run time.

## 8. Using parts

* **JSON project:** add `"parts":[ {...part...} ]` next to `components`; parts are registered when the project is loaded and exported automatically with it. Then use `"type":"RC_FILTER"` in `components` (pin names in `links` as usual: `["U1.IN","R1.2"]`).
* **API (browser):** `VoltaLab.validatePart(json)` → `{ok,errors:[{path,msg}],warnings}` · `VoltaLab.registerPart(json)` · `VoltaLab.testPart(json)` · `VoltaLab.parts()` · `VoltaLab.unregisterPart(type)` · `VoltaLab.partTemplates()` · `VoltaLab.partSchema()` · `VoltaLab.spiceImport(text)`.
* **CLI:** `node voltalab-cli.js --validate-part p.json` · `--test-part p.json` · `--part p.json project.json --run 1` · `--spice-import lib.cir [--out dir]` · `--part-schema` · `--part-doc` · `--part-templates`.
* **UI:** *Parts builder* button (قطعه‌ساز) – JSON editor with live validation, templates, test runner, SPICE import and one-click registration.

## 9. Self-tests

```json
"tests": [
  {"name":"gain", "props":{"gain":"20"},
   "drive":{"IN":0.1, "CLK":{"wave":"square","amp":2.5,"offset":2.5,"freq":1000}},
   "ground":["B"], "loads":{"OUT":"10k"}, "time":0.005,
   "checks":[ {"v":"OUT","approx":2,"tol":0.05}, {"t":0.004,"v":"OUT","min":1.9,"max":2.1}, {"state":"cnt","approx":6} ]}
]
```
A test builds a tiny circuit: your part `U1`, ideal sources on `drive` pins (number = DC volts; object = waveform `sine|square|tri|saw` with `amp offset freq duty`), resistors to ground on `loads` pins, pins listed in `ground` tied to ground (pins with `kind:"gnd"` are always grounded), optional `props` overrides; runs `time` seconds (default 10 ms) and evaluates `checks` (default time = 95 % of `time`). Checks: `{"v":"PIN"|"U1~R1.2","min","max"}` or `approx`+`tol` (also `{"pin":"PB5"}`; a measured pin with nothing attached gets a 1 GΩ load automatically), `{"state":"var"}` (logic/i2c state variable), `{"serial":"text"}` (MCU parts: serial output contains text — set the firmware with `"props":{"code":"…","lang":"cpp"}`).

## 10. SPICE import mapping

`.subckt NAME n1 n2 … [params: a=1]` → one part (ports → pins, params → props). Supported elements inside: `R C L` (values, `{expr}`, params) · `V I` (DC, `SIN`, `PULSE`→square) · `D` (`IS N RS BV`; `BV<100` → zener) · `Q` NPN/PNP (`BF IS`) · `M` NMOS/PMOS (`VTO KP W L`) · `E` (VCVS) `G` (VCCS) `B` (`V=`/`I=` expression) → behavioural sources · `X` nested subcircuits · `.param` · `.model`. A stand-alone `.model NAME D|NPN|PNP|NMOS|PMOS(...)` becomes a ready-to-use device part. Unsupported elements (switches `S W`, `T`, `K`, `F`, `H`, `J`) produce warnings in the report. Case-insensitive; internal nets used by `E/G/B` sources become hidden pins.

## 11. Prompt for an AI that writes parts

```
You write VoltaLab custom parts as ONE JSON object in format "voltalab-part" v1 (spec: VOLTALAB_PART_FORMAT.md).
Rules: 1) type is UPPER_SNAKE (e.g. "OPTO_4N25"). 2) Prefer `subckt` made from built-in types when a real circuit
exists (R C L D LED ZENER NPN PNP NMOS PMOS OPAMP SW GATE types…); use `sources` for ideal/behavioural analog blocks;
`logic` for digital ICs; `i2c` for I²C sensors. 3) Every pin used in an expression must exist in `pins`; internal
nodes needed by sources must be pins with "hidden":true. 4) Put a GND pin with "kind":"gnd" if the part needs ground.
5) Give `props` sensible defaults (with SI strings like "10k"). 6) Add at least one `tests` entry that checks the main
behaviour. 7) Output ONLY JSON. Then call VoltaLab.validatePart / testPart and fix every error message (each has a `path`).
```

## 12. Limits & notes
* Max: 80 pins, 200 subckt components, 50 sources, 4096-element state arrays, 400 symbol shapes.
* `logic`/`i2c` models are discrete-time (one evaluation per solver step); `sources` are continuous and iterate with the circuit.
* Parts do not execute scripts; JSON parts from untrusted sources are safe to load.
* Custom parts cannot override built-in types; re-registering a custom type replaces it (existing instances keep their props).
