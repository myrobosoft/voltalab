const SK = {};
SK.blink = `// چشمک‌زن ساده — LED روی پایه ۱۳ (و LED روی برد)
const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
  Serial.println("Blink شروع شد");
}

void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("LED روشن");
  delay(500);
  digitalWrite(ledPin, LOW);
  Serial.println("LED خاموش");
  delay(500);
}
`;
SK.button = `// شاسی روی D2 با مقاومت داخلی Pull-up ؛ LED روی D13
const int buttonPin = 2;
const int ledPin = 13;
int pressCount = 0;
bool lastState = HIGH;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  bool state = digitalRead(buttonPin);
  digitalWrite(ledPin, !state);          // با فشردن شاسی LED روشن می‌شود
  if (lastState == HIGH && state == LOW) {
    pressCount++;
    Serial.print("تعداد فشار: ");
    Serial.println(pressCount);
  }
  lastState = state;
  delay(10);
}
`;
SK.pot = `// خواندن پتانسیومتر (A0) و کنترل روشنایی LED با PWM (D9)
const int potPin = A0;
const int ledPin = 9;

void setup() {
  Serial.begin(9600);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  int raw = analogRead(potPin);              // 0..1023
  int duty = map(raw, 0, 1023, 0, 255);
  analogWrite(ledPin, duty);
  float volt = raw * 5.0 / 1023.0;
  Serial.print("ADC=");  Serial.print(raw);
  Serial.print("  V=");  Serial.print(volt);
  Serial.print("  PWM="); Serial.println(duty);
  delay(250);
}
`;
SK.fade = `// محو شدن نرم LED با PWM (پایه ۹)
const int ledPin = 9;
int brightness = 0;
int step = 5;

void setup() {
  pinMode(ledPin, OUTPUT);
}

void loop() {
  analogWrite(ledPin, brightness);
  brightness += step;
  if (brightness <= 0 || brightness >= 255) step = -step;
  delay(20);
}
`;
SK.millis = `// چشمک‌زدن بدون delay با millis() — دو کار هم‌زمان
const int led1 = 13;
unsigned long t1 = 0;
unsigned long interval = 300;
bool s1 = false;
int counter = 0;

void setup() {
  pinMode(led1, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  unsigned long now = millis();
  if (now - t1 >= interval) {
    t1 = now;
    s1 = !s1;
    digitalWrite(led1, s1);
    counter++;
    Serial.printf("t=%lu ms  تعداد=%d\\n", now, counter);
  }
}
`;
SK.irq = `// وقفه‌ی خارجی روی D2 (Arduino Uno)
const int btn = 2;
const int led = 13;
volatile int count = 0;

void onPress() {
  count++;
}

void setup() {
  pinMode(btn, INPUT_PULLUP);
  pinMode(led, OUTPUT);
  Serial.begin(9600);
  attachInterrupt(digitalPinToInterrupt(btn), onPress, FALLING);
}

void loop() {
  digitalWrite(led, count % 2);
  Serial.println(count);
  delay(500);
}
`;
SK.esp = `// ESP32: خواندن ADC 12 بیتی (GPIO34) و PWM روی GPIO4
const int potPin = 34;
const int ledPin = 4;

void setup() {
  Serial.begin(115200);
  pinMode(ledPin, OUTPUT);
  analogReadResolution(12);
}

void loop() {
  int raw = analogRead(potPin);              // 0..4095
  int duty = map(raw, 0, 4095, 0, 255);
  analogWrite(ledPin, duty);
  Serial.printf("ADC=%d  V=%.2f  duty=%d\\n", raw, raw * 3.3 / 4095.0, duty);
  delay(200);
}
`;
SK.ledc = `// ESP32: PWM با ledc (API جدید) و خروجی DAC
const int pwmPin = 4;

void setup() {
  Serial.begin(115200);
  ledcAttach(pwmPin, 5000, 8);               // 5kHz, 8bit
}

void loop() {
  for (int d = 0; d <= 255; d += 5) {
    ledcWrite(pwmPin, d);
    delay(15);
  }
  for (int d = 255; d >= 0; d -= 5) {
    ledcWrite(pwmPin, d);
    delay(15);
  }
  Serial.println("یک دوره کامل شد");
}
`;
SK.echo = `// اکو: هرچه در سریال مانیتور بفرستید برگردانده می‌شود
String line = "";

void setup() {
  Serial.begin(9600);
  Serial.println("متن بفرستید...");
}

void loop() {
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\\n') {
      Serial.print("دریافت شد: ");
      Serial.println(line);
      line = "";
    } else {
      line += c;
    }
  }
  delay(5);
}
`;
SK.servo = `// سروو SG90 روی پایه‌ی ۹ — جاروب ۰ تا ۱۸۰ درجه
#include <Servo.h>
Servo myservo;
int pos = 0;

void setup() {
  Serial.begin(9600);
  myservo.attach(9);
}

void loop() {
  for (pos = 0; pos <= 180; pos += 5) {
    myservo.write(pos);
    delay(30);
  }
  Serial.println("به ۱۸۰ درجه رسید");
  for (pos = 180; pos >= 0; pos -= 5) {
    myservo.write(pos);
    delay(30);
  }
  Serial.println("به ۰ درجه رسید");
}
`;
