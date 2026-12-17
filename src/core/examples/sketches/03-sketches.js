/* نمونه‌کدها (بخش 3 از 5) */
SK.js_blink = `// JavaScript روی برد (setup/loop مثل Arduino) — ESP32
let on = false;

function setup() {
  pinMode(2, OUTPUT);
  console.log("JavaScript روی ESP32");
}

function loop() {
  on = !on;
  digitalWrite(2, on);
  console.log("LED =", on ? "ON" : "OFF");
  delay(500);
}
`;
SK.wifi = `// ESP32: شبیه‌سازی WiFi (اتصال مجازی) و ارسال داده‌ی ADC
#include <WiFi.h>
const char* ssid = "SimNet";
const char* password = "12345678";

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) { delay(200); }
  Serial.print("وصل شد — IP: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  int raw = analogRead(34);
  Serial.printf("ارسال به سرور: adc=%d  RSSI=%d dBm\\n", raw, WiFi.RSSI());
  delay(1000);
}
`;
SK.oled = `// OLED SSD1306 128x64 با I2C (آدرس 0x3C) — Uno: SDA=A4 ، SCL=A5
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

int x = 10, y = 30, dx = 2, dy = 1;
int counter = 0;

void setup() {
  Serial.begin(9600);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("SSD1306 allocation failed");
    for (;;);
  }
  display.clearDisplay();
}

void loop() {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("VoltaLab OLED");
  display.setCursor(0, 10);
  display.print("count: ");
  display.println(counter++);
  display.drawRect(0, 20, 128, 44, SSD1306_WHITE);
  display.fillCircle(x, y, 4, SSD1306_WHITE);
  x += dx;
  y += dy;
  if (x < 6 || x > 121) dx = -dx;
  if (y < 26 || y > 57) dy = -dy;
  display.display();
  delay(30);
}
`;
SK.cls = `// کلاس C++ : یک «چشمک‌زن» غیرمسدودکننده با constructor ، لیست مقداردهی و متد
class Blinker {
 public:
  Blinker(int p, unsigned long ms) : pin(p), interval(ms) {}
  void begin() {
    pinMode(pin, OUTPUT);
  }
  void update() {
    unsigned long now = millis();
    if (now - last >= interval) {
      last = now;
      state = !state;
      digitalWrite(pin, state);
      count++;
    }
  }
  int getCount() { return count; }
 private:
  int pin;
  unsigned long interval;
  unsigned long last = 0;
  bool state = false;
  int count = 0;
};

Blinker fast(13, 150);
Blinker slow(12, 700);

void setup() {
  Serial.begin(9600);
  fast.begin();
  slow.begin();
}

void loop() {
  fast.update();
  slow.update();
  if (fast.getCount() % 10 == 0 && fast.getCount() > 0) {
    Serial.print("fast=");
    Serial.println(fast.getCount());
    delay(160);
  }
}
`;
SK.tft = `// نمایشگر رنگی TFT ST7735 (128x160) با SPI سخت‌افزاری ESP32: MOSI=23 ، SCK=18
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include <SPI.h>

#define TFT_CS  5
#define TFT_RST 4
#define TFT_DC  16

Adafruit_ST7735 tft = Adafruit_ST7735(TFT_CS, TFT_DC, TFT_RST);
int bar = 0;

void setup() {
  Serial.begin(115200);
  tft.initR(INITR_BLACKTAB);
  tft.setRotation(0);
  tft.fillScreen(ST77XX_BLACK);
  tft.setTextWrap(false);
  tft.setTextSize(1);
  tft.setTextColor(ST77XX_YELLOW);
  tft.setCursor(6, 6);
  tft.println("VoltaLab TFT");
  tft.drawRect(4, 20, 120, 60, ST77XX_CYAN);
  tft.fillCircle(30, 50, 12, ST77XX_RED);
  tft.fillRect(50, 38, 24, 24, ST77XX_GREEN);
  tft.fillTriangle(90, 62, 104, 36, 118, 62, ST77XX_ORANGE);
}

void loop() {
  uint16_t col = tft.color565(bar * 2, 255 - bar * 2, 128);
  tft.fillRect(4, 100, bar, 12, col);
  tft.drawRect(4, 100, 120, 12, ST77XX_WHITE);
  tft.setTextColor(ST77XX_WHITE, ST77XX_BLACK);
  tft.setCursor(6, 120);
  tft.print("progress: ");
  tft.print(bar * 100 / 120);
  tft.println("%  ");
  bar = (bar + 4) % 121;
  delay(50);
}
`;
SK.py_timer = `# MicroPython: چشمک با Timer (بدون مسدودکردن برنامه) و شمارش
from machine import Pin, Timer
import time

led = Pin(2, Pin.OUT)
count = 0

def blink(t):
    global count
    led.value(not led.value())
    count += 1

tim = Timer(0)
tim.init(period=250, mode=Timer.PERIODIC, callback=blink)

while True:
    print("blinks:", count)
    time.sleep(1)
`;
SK.py_oled = `# MicroPython: نمایشگر OLED با ssd1306 و I2C (SCL=22 ، SDA=21)
from machine import Pin, I2C
import ssd1306
import time

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)
print("I2C devices:", i2c.scan())
oled = ssd1306.SSD1306_I2C(128, 64, i2c)

x, dx = 0, 3
while True:
    oled.fill(0)
    oled.text("MicroPython", 0, 0)
    oled.text("t=%d s" % (time.ticks_ms() // 1000), 0, 12)
    oled.rect(0, 24, 128, 40, 1)
    oled.fill_rect(x, 40, 12, 12, 1)
    oled.show()
    x += dx
    if x > 110 or x < 4:
        dx = -dx
    time.sleep_ms(30)
`;
SK.py_class = `# MicroPython: کلاس، وراثت و رشته‌ها
class Sensor:
    def __init__(self, name, offset=0):
        self.name = name
        self.offset = offset
    def read(self, raw):
        return raw * 3.3 / 4095 + self.offset
    def describe(self):
        return "{} offset={:+.2f}".format(self.name, self.offset)

class Calibrated(Sensor):
    def __init__(self, name):
        super().__init__(name, offset=0.05)
    def read(self, raw):
        v = super().read(raw)
        return round(v, 3)

s = Calibrated("ADC1")
print(s.describe())
for raw in (0, 1024, 2048, 4095):
    print("raw=%4d -> %.3f V" % (raw, s.read(raw)))
`;
SK.stepper = `// موتور پله‌ای ۲۰۰ گامی با درایور L298N و کتابخانه‌ی Stepper
#include <Stepper.h>

const int stepsPerRev = 200;
Stepper myStepper(stepsPerRev, 8, 9, 10, 11);

void setup() {
  Serial.begin(9600);
  myStepper.setSpeed(60);   // دور بر دقیقه
}

void loop() {
  Serial.println("ساعتگرد: یک دور");
  myStepper.step(stepsPerRev);
  delay(500);
  Serial.println("پادساعتگرد: یک دور");
  myStepper.step(-stepsPerRev);
  delay(500);
}
`;
SK.uart_uno = `// Uno: ارسال «ping n» با SoftwareSerial و چاپ پاسخ — RX=D10 ، TX=D11
#include <SoftwareSerial.h>
SoftwareSerial link(10, 11);
int n = 0;

void setup() {
  Serial.begin(9600);
  link.begin(9600);
}

void loop() {
  link.print("ping ");
  link.println(n);
  n++;
  delay(200);
  while (link.available() > 0) {
    char c = link.read();
    Serial.print(c);
  }
  delay(300);
}
`;
