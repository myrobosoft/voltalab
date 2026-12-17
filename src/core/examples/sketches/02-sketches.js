/* نمونه‌کدها (بخش 2 از 5) */
SK.lcd = `// نمایشگر LCD 16x2 با ماژول I2C (آدرس 0x27) — Uno: SDA=A4 ، SCL=A5
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
unsigned long last = 0;
int count = 0;

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("VoltaLab  LCD");
}

void loop() {
  if (millis() - last >= 500) {
    last = millis();
    count++;
    lcd.setCursor(0, 1);
    lcd.print("t=");
    lcd.print(millis() / 1000);
    lcd.print("s  n=");
    lcd.print(count);
    lcd.print("   ");
  }
}
`;
SK.dht = `// ESP32 + DHT22 روی GPIO4
#include <DHT.h>
#define DHTPIN 4
#define DHTTYPE DHT22

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
}

void loop() {
  delay(2000);
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  if (isnan(h) || isnan(t)) {
    Serial.println("خطا در خواندن DHT!");
    return;
  }
  Serial.printf("دما = %.1f C   رطوبت = %.0f %%\\n", t, h);
}
`;
SK.sr04 = `// سنسور فاصله HC-SR04 : Trig=D9 ، Echo=D10 ، LED=D13 ، بیزر=D6
const int trigPin = 9, echoPin = 10, led = 13, buzzer = 6;
long duration;
int distance;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(led, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  duration = pulseIn(echoPin, HIGH);
  distance = duration * 0.034 / 2;
  Serial.print("فاصله: ");
  Serial.print(distance);
  Serial.println(" cm");
  digitalWrite(led, distance < 30);
  if (distance < 15) tone(buzzer, 1000, 100);
  delay(200);
}
`;
SK.neo = `// نوار NeoPixel هشت‌تایی روی D6 — رنگین‌کمان
#include <Adafruit_NeoPixel.h>
#define PIN 6
#define N 8

Adafruit_NeoPixel strip(N, PIN, NEO_GRB + NEO_KHZ800);
uint16_t hue = 0;

void setup() {
  strip.begin();
  strip.setBrightness(60);
  strip.show();
}

void loop() {
  for (int i = 0; i < N; i++) {
    strip.setPixelColor(i, strip.ColorHSV(hue + i * 8192, 255, 255));
  }
  strip.show();
  hue += 512;
  delay(30);
}
`;
SK.melody = `// نواختن گام ماژور با بیزر (D8) — برای شنیدن صدا دکمه‌ی 🔊 را بزنید
const int buzzer = 8;
int melody[] = {262, 294, 330, 349, 392, 440, 494, 523};
int dur = 250;

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < 8; i++) {
    Serial.println(melody[i]);
    tone(buzzer, melody[i], dur);
    delay(dur * 1.3);
  }
  noTone(buzzer);
  delay(1500);
}
`;
SK.rgb = `// LED رنگی با PWM — ESP32 (R=GPIO23 ، G=GPIO22 ، B=GPIO21)
const int R = 23, G = 22, B = 21;
float hue = 0;

void setColor(int r, int g, int b) {
  analogWrite(R, r);
  analogWrite(G, g);
  analogWrite(B, b);
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  int r = (int)(127 + 127 * sin(hue));
  int g = (int)(127 + 127 * sin(hue + 2.094));
  int b = (int)(127 + 127 * sin(hue + 4.188));
  setColor(r, g, b);
  hue += 0.05;
  delay(20);
}
`;
SK.relay = `// کنترل رله با ترانزیستور روی D7 — هر ۲ ثانیه وصل/قطع
const int relayPin = 7;
bool state = false;

void setup() {
  pinMode(relayPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  state = !state;
  digitalWrite(relayPin, state);
  Serial.println(state ? "رله وصل" : "رله قطع");
  delay(2000);
}
`;
SK.motor = `// کنترل سرعت موتور DC با ماسفت (PWM روی D9) و پتانسیومتر A0
const int pwmPin = 9;
const int potPin = A0;

void setup() {
  Serial.begin(9600);
  pinMode(pwmPin, OUTPUT);
}

void loop() {
  int raw = analogRead(potPin);
  int duty = map(raw, 0, 1023, 0, 255);
  analogWrite(pwmPin, duty);
  Serial.print("duty=");
  Serial.println(duty);
  delay(300);
}
`;
SK.py_blink = `# MicroPython روی ESP32 — LED روی GPIO2 و PWM نرم روی GPIO4
from machine import Pin, PWM
import time

led = Pin(2, Pin.OUT)
pwm = PWM(Pin(4), freq=1000, duty=0)

print("MicroPython شروع شد")
while True:
    for d in range(0, 1024, 64):
        pwm.duty(d)
        time.sleep_ms(40)
    led.value(not led.value())
    print("LED:", led.value())
`;
SK.py_adc = `# MicroPython: خواندن ADC (GPIO34) و کنترل PWM (GPIO4)
from machine import Pin, ADC, PWM
import time

adc = ADC(Pin(34))
pwm = PWM(Pin(4), freq=1000)

while True:
    raw = adc.read()
    pwm.duty(raw // 4)
    volt = raw * 3.3 / 4095
    print(f"ADC={raw}  V={volt:.2f}")
    time.sleep(0.25)
`;
