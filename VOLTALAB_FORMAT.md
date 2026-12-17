# VoltaLab project format (JSON v2)

VoltaLab is a browser circuit simulator (analog MNA + Arduino Uno / ESP32 firmware simulation). Projects are plain JSON so that
humans **and AI agents** can create, run and test circuits.

Interfaces
- Browser: `VoltaLab.catalog() / export() / import(json) / run({time}) / test() / setProp / setCode / autoRoute()` (console), buttons *JSON / AI* and *Projects*.
- Node: `node voltalab-cli.js project.json --run 1 --test` (also `--route`, `--example <id>`, `--catalog`).
- Python: `voltalab.py` (`run`, `test`, `route`) wraps the CLI.
- Settings travel with the project: `sim`: {dt:"auto"|seconds, integrator:"be"|"trap", temp, speed: 0.01|0.1|1|10|100|"max"}, `scope`: {t: s/div, v: V/div|"auto", trig:"off"|"rise"|"fall", level}, `ui`: {tab:"scope"|"code"|"serial"|"meas"|"ana"|"net"}. They are applied when the project is opened (examples define their own).
- Wires: two wires crossing in their interiors are NOT connected; connections exist only at component pins and wire ends (T-junctions). VoltaLab.autoRoute uses perpendicular crossings.
- Power parts: XFMR (coupled inductors, props n=N2/N1, lp, k, rp, rs; works in transient, DC (winding resistances) and AC sweep), BRIDGE (4 diodes), TSENS (LM35/TMP36 analog output, prop temp), JOY (joystick; props x,y in %, SW pressed by UI).
- Digital parts: SR595 (74HC595; SER/SRCLK/RCLK edges are event-driven so shiftOut and bit-banging are exact, chains via SQH), SEG7 / SEG7X4 (LED segments with kind cc/ca; brightness = average current), KEYPAD (16 mouse/touch keys; Keypad library scans rows/cols), ENC (KY-040; quadrature + Encoder library). Interactive parts are driven by the UI (c.keysDown, c.encQ) and are not scriptable from tests yet.
- Custom parts: add `"parts":[{...voltalab-part...}]` to the project (see VOLTALAB_PART_FORMAT.md); components then use `"type":"<part type>"`. Parts used by a project are exported automatically. API: VoltaLab.validatePart / registerPart / testPart / spiceImport / partTemplates / partSchema / partDoc; CLI: --validate-part --test-part --part --spice-import.
- Boards: UNO, NANO, MEGA (pins D0–D53, A0–A15 = 54–69, Serial1–3), PICO (pins GP0–GP28, A0–A2 = GP26–28, Serial1/2), ESP32. Pin names in links: MEGA1.D22, MEGA1.A15, PICO1.GP26.
- Boards: UNO, NANO, MEGA (54 digital pins, A0-A15 = pins 54-69, Serial1-3, SDA/SCL=20/21), PICO (GP0-GP28, ADC GP26-28, LED_BUILTIN=GP25, 3.3V logic), ESP32. Pin names: D13/A0 (AVR), GP15 (Pico), G4 (ESP32).
- Virtual network: optional project key `"network": {"networks":[{"ssid":"SimNet","password":"12345678"}],"http":{"sim.local/hello":{"a":1}},"feeds":[{"topic":"t","every":2,"payload":"{rand:20-30}"}],"latency":0.03}`; all boards in a project share one simulated MQTT broker; WiFi.begin with a wrong password gives WL_CONNECT_FAILED; HTTP to unknown hosts returns -1.
- ESP32 FreeRTOS (xTaskCreate/vTaskDelay/mutex) and hardware timers (timerBegin/timerAlarmWrite, Timer1) run cooperatively in simulated time. Compile errors report an approximate line number.
- Multi-board & buses: boards link by wiring TX pin to RX pin (SoftwareSerial / Serial1 / Serial2, same baud, else bytes become "?"). I2C devices (MPU6050 0x68/0x69, BMP280 0x76/0x77) have real registers behind Wire; stepper: type STEPPER + L298N; test checks `{"stepper":"STP1","min":190,"max":205}` (full steps), `{"serial":"ESP1","contains":"..."}` per board.
- Noise: `VoltaLab.noise({out,fstart,fstop,inp})` → density[V/√Hz], inputReferred, totalRms, contributors[{name,kind,rms,share}]; CLI `--noise out,fstart,fstop[,in]`; test check `{"t":0,"noise":"P2","fstart":1,"fstop":1e8,"max":2.2e-7}` (total rms in V).
- Board languages: props.lang = "cpp" | "py" (MicroPython on ESP32: class, kwargs, Timer, I2C, ssd1306, dht, neopixel, network) | "js". TFT displays: type TFT (model st7735|ili9341) with Adafruit_ST7735/ILI9341; test check `{"tft":"TFT1","litMin":2000}`.
- FFT/THD: `VoltaLab.fft({out,time,fund,settle,harmonics})` → f0, a1, dc, harmonics[{h,f,amp,dbc}], thdPct, thdDb, freq[], mag[]; CLI `--fft out,time,fund[,settle]`. Test check: `{"t":0.02,"thd":"P2","fund":1000,"max":1}` (THD in %).
- Parametric / temperature sweep: `VoltaLab.paramSweep({param:"R1.value"|"temp", values:["470","1k"] | from,to,steps,scale, analysis:"ac"|"tran"|"dc", out})`; CLI `--ps` / `--psv`. Ambient temperature: project `"sim":{"temp":85}` (°C; diode/BJT/MOS temperature model, resistor `tc` ppm/°C).
- Monte Carlo: `VoltaLab.monteCarlo({metric:"f3db",out:"P2",runs:200,tol:5})`; CLI `--mc metric,out,runs[,tol]`; every R/C/L has a `tol` (%) prop.
- Analyses: `VoltaLab.ac({fstart,fstop,ppd,out,inp})` (Bode: magDb, phaseDeg, f3db, peak, bandwidth), `VoltaLab.dcSweep({ref,prop,from,to,points,out})`, `VoltaLab.spice()`; CLI: `--ac f1,f2,ppd,out[,in]`, `--dc ref,prop,from,to,points,out`, `--spice`.
- Test check for AC gain: `{"t":0,"ac":"P2","f":1592,"min":-6.5,"max":-5.5}` (dB, relative to the AC source).

## Schema

```json
{
  "format": "voltalab", "version": 2, "name": "...", "description": "...",
  "components": [ { "ref": "R1", "type": "R", "x": 16, "y": 10, "rot": 0, "props": { "value": "330" } } ],
  "wires":  [ { "from": [x,y], "to": [x,y] } ],            // physical wire on the 20px grid (optional)
  "links":  [ ["R1.2", "LED1.A"] ],                         // connection by pin name, no coordinates (optional)
  "nets":   [ { "name": "VCC", "pins": ["V1.+", "R1.1"] } ],  // netlist style (optional)
  "sim":    { "dt": "auto", "integrator": "be" },
  "tests":  [ { "name": "...", "checks": [ { "t": 0.5, "v": "R1.2", "min": 1.8, "max": 2.2 } ], "events": [ { "t": 0.2, "set": { "ref": "S1", "prop": "closed", "value": true } } ] } ]
}
If x/y are omitted the tool auto-places components. Probe: { "type":"PROBE", "at":"R1.2" }.
Board code: props.code and props.lang ("cpp" | "py" | "js").
```

Rules
- `ref` is the unique reference name (R1, LED1, UNO1 ...). Pins are addressed as `REF.PIN` (case-insensitive; `−` and `-` are equal; for ESP32 `GPIO4`/`G4`/`4`; for Uno `D9`/`9`).
- Grid unit = 20 px; coordinates are integers. Omit x/y to let the tool auto-place; omit wires and use `links`/`nets` to let it auto-route (unrouted links still simulate).
- Any pin of type GND (GND symbol, board GND, module GND) is the global 0 V node. At least one is required.
- Component shortcuts: `"value"` for R/C/L/V/I; `"code"`, `"lang"` for boards (`cpp` | `py` | `js`; Uno: cpp/js, ESP32: cpp/py/js).
- Values accept SI suffixes: 4.7k, 100n, 10u, 2.2Meg, 5m.

## Tests

```json
{ "name": "LED lights", "time": 1,
  "events": [ {"t":0.1, "set":{"ref":"S1","prop":"closed","value":true}}, {"t":0.2,"press":"SB1","down":true}, {"t":0.3,"send":"hello\n","to":"UNO1"} ],
  "checks": [
    {"t":0.5,"v":"R1.2","min":1.8,"max":2.2},
    {"t":0.5,"vdiff":["R1.1","R1.2"],"min":2},
    {"t":0.5,"i":"R1","max":0.03},
    {"t":0.5,"led":"LED1","on":true},
    {"t":0.5,"pin":"UNO1.D13","state":"high"},
    {"t":1,"serial":"UNO1","contains":"text"},
    {"t":1,"lcd":"LCD1","row":0,"contains":"Hello"},
    {"t":1,"servo":"SV1","min":80,"max":100},
    {"t":1,"oled":"OLED1","litMin":100},
    {"t":1,"motor":"M1","min":1000},
    {"t":1,"relay":"K1","engaged":true},
    {"t":1,"neopixel":"NP1","index":0,"minSum":50},
    {"t":2,"probe":"P1","field":"freq","min":1.5,"max":3} ] }
```

`probe` fields: last, min, max, vpp, avg, rms, freq. Run report (`--run`): nodes, pins, probes, leds, serial, lcds, servos, motors, relays, warnings, checks.

## Component catalog (types, pins, properties)

| type | label | pins | props |
|---|---|---|---|
| R | مقاومت | 1, 2 | value="1k", tol="0", tc="0" |
| C | خازن | 1, 2 | value="100n", tol="0" |
| L | سلف | 1, 2 | value="10m", tol="0" |
| POT | پتانسیومتر | A, B, W | value="10k", pos=50 |
| LDR | مقاومت نوری LDR | 1, 2 | light=50 |
| NTC | ترمیستور NTC | 1, 2 | temp=25, r25="10k", beta="3950" |
| V | منبع ولتاژ DC | +, − | value="5" |
| ACV | ژنراتور سیگنال | +, − | wave[sine/square/tri/saw]="sine", amp="5", freq="1k", offset="0", duty="50" |
| I | منبع جریان DC | +, − | value="10m" |
| GND | زمین (GND) | GND |  |
| D | دیود | A, K | model[si/schottky]="si" |
| LED | LED | A, K | color[red/green/yellow/blue/white]="red", rated="20m" |
| NPN | ترانزیستور NPN | B, C, E | beta="100" |
| PNP | ترانزیستور PNP | B, C, E | beta="100" |
| NMOS | ماسفت N | G, D, S | vth="2", k="0.5" |
| PMOS | ماسفت P | G, D, S | vth="2", k="0.5" |
| OPAMP | آپ‌امپ | +, −, OUT | vmax="12", vmin="-12" |
| SW | کلید (سوییچ) | 1, 2 | closed=false |
| BTN | شاسی (لحظه‌ای) | 1, 2 |  |
| PROBE | پراب اسکوپ | P |  |
| UNO | Arduino Uno | VIN, 5V, 3V3, GND, GND, A0, A1, A2, A3, A4, A5, D13, D12, D11, D10, D9, D8, D7, D6, D5, D4, D3, D2, D1, D0 | code=… |
| MEGA | Arduino Mega 2560 | VIN, 5V, 3V3, GND, GND, A0, A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13, A14, A15, D13, D12, D11, D10, D9, D8, D7, D6, D5, D4, D3, D2, D1, D0, D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27, D28, D29, D30, D31, D32, D33, D34, D35, D36, D37, D38, D39, D40, D41, D42, D43, D44, D45, D46, D47, D48, D49, D50, D51, D52, D53 | code=… |
| PICO | Raspberry Pi Pico | GP0, GP1, GND, GP2, GP3, GP4, GP5, GND, GP6, GP7, GP8, GP9, GND, GP10, GP11, GP12, GP13, GND, GP14, GP15, VBUS, VSYS, GND, 3V3_EN, 3V3, ADC_VREF, GP28, GND, GP27, GP26, RUN, GP22, GND, GP21, GP20, GP19, GP18, GND, GP17, GP16 | code=… |
| NANO | Arduino Nano | VIN, 5V, 3V3, GND, GND, A0, A1, A2, A3, A4, A5, A6, A7, D13, D12, D11, D10, D9, D8, D7, D6, D5, D4, D3, D2, D1, D0 | code=… |
| ESP32 | ESP32 DevKit | 3V3, G36, G39, G34, G35, G32, G33, G25, G26, G27, G14, G12, G13, GND, 5V, G23, G22, G21, G19, G18, G5, G17, G16, G4, G0, G2, G15, GND | code=… |
| ZENER | دیود زنر | A, K | vz="5.1" |
| RGB | LED رنگی RGB | R, G, B, K |  |
| MOTOR | موتور DC | +, − | vr="6", rpm="8000", r="8", l="2m", j="2u" |
| RELAY | رله | C1, C2, NC, COM, NO | vcoil="5", rcoil="70" |
| BUZZER | بیزر | +, − |  |
| NOT | گیت NOT | A, Y | vcc="5" |
| AND | گیت AND | A, B, Y | vcc="5" |
| OR | گیت OR | A, B, Y | vcc="5" |
| NAND | گیت NAND | A, B, Y | vcc="5" |
| NOR | گیت NOR | A, B, Y | vcc="5" |
| XOR | گیت XOR | A, B, Y | vcc="5" |
| T555 | تایمر NE555 | GND, TRIG, OUT, RST, VCC, DIS, THR, CTRL |  |
| VREG | رگولاتور خطی | IN, OUT, GND | vout="5", drop="2" |
| SERVO | سروو SG90 | SIG, V+, GND |  |
| LCD | LCD 16×2 (موازی) | GND, VCC, RS, E, D4, D5, D6, D7 |  |
| LCDI2C | LCD 16×2 (I2C) | GND, VCC, SDA, SCL | addr="0x27" |
| DHT | حسگر دما/رطوبت DHT | VCC, DATA, GND | temp=25, hum=50 |
| HCSR04 | سنسور فاصله HC-SR04 | VCC, TRIG, ECHO, GND | dist=100 |
| NEOPIXEL | نوار NeoPixel ×8 | 5V, DIN, GND |  |
| TFT | نمایشگر رنگی TFT (SPI) | VCC, LED, MOSI, SCK, CS, DC, RST, GND | model[st7735/ili9341]="st7735" |
| STEPPER | موتور پله‌ای دوقطبی | A+, A−, B+, B− | spr="200", r="3.5", l="3m", maxrate="1500" |
| L298N | درایور موتور L298N | IN1, IN2, IN3, IN4, ENA, ENB, OUT1, OUT2, OUT3, OUT4, VS, GND |  |
| DS3231 | ساعت واقعی DS3231 | VCC, GND, SDA, SCL, SQW, 32K | start="2026-01-01 12:00:00", temp=25 |
| SEG7 | نمایشگر ۷-سگمنتی (۱ رقم) | a, b, c, d, e, f, g, dp, COM | kind[cc/ca]="cc", color[red/green/yellow/blue/white]="red", rated="10m" |
| SEG7X4 | نمایشگر ۷-سگمنتی ۴ رقمی | D1, D2, D3, D4, a, b, c, d, e, f, g, dp | kind[cc/ca]="cc", color[red/green/yellow/blue/white]="red", rated="10m" |
| SR595 | ثبات انتقالی 74HC595 | VCC, SER, SRCLK, RCLK, SRCLR, OE, GND, SQH, QA, QB, QC, QD, QE, QF, QG, QH |  |
| KEYPAD | کی‌پد ماتریسی ۴×۴ | R1, R2, R3, R4, C1, C2, C3, C4 |  |
| ENC | انکودر چرخشی KY-040 | CLK, DT, SW, +, GND |  |
| XFMR | ترانسفورمر | P1, P2, S1, S2 | n="0.1", lp="5", k="0.99", rp="50", rs="1" |
| BRIDGE | پل دیود | AC1, AC2, +, − | model[si/schottky]="si" |
| TSENS | حسگر دمای LM35 / TMP36 | +Vs, OUT, GND | model[lm35/tmp36]="lm35", temp=25 |
| JOY | جوی‌استیک آنالوگ | GND, 5V, VRx, VRy, SW | x=50, y=50 |
| MPU6050 | شتاب‌سنج/ژیروسکوپ MPU6050 | VCC, GND, SCL, SDA, AD0 | ax="0", ay="0", az="1", gx="0", gy="0", gz="0", temp=25 |
| BMP280 | فشار/دما BMP280 | VCC, GND, SCL, SDA, CSB, SDO | addr[0x76/0x77]="0x76", temp=24, pres=1013 |
| OLED | OLED SSD1306 (I2C) | GND, VCC, SCL, SDA | addr="0x3C", color[white/blue/green/yellow]="white" |

## Minimal example (netlist style, no coordinates)

```json
{ "format":"voltalab","version":2,"name":"LED",
  "components":[ {"ref":"V1","type":"V","value":"5"}, {"ref":"R1","type":"R","value":"220"}, {"ref":"LED1","type":"LED","props":{"color":"green"}}, {"ref":"G1","type":"GND"}, {"ref":"P1","type":"PROBE","at":"R1.2"} ],
  "nets":[ {"name":"VCC","pins":["V1.+","R1.1"]}, {"name":"N1","pins":["R1.2","LED1.A"]}, {"name":"GND","pins":["LED1.K","V1.-","G1.GND"]} ],
  "tests":[ {"name":"LED on","checks":[{"t":0.05,"led":"LED1","on":true}]} ] }
```
