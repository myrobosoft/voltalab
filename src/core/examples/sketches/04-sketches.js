/* نمونه‌کدها (بخش 4 از 5) */
SK.uart_esp = `// ESP32: دریافت از Serial2 (RX=GPIO16 ، TX=GPIO17) و ارسال پاسخ
String line = "";

void setup() {
  Serial.begin(115200);
  Serial2.begin(9600, SERIAL_8N1, 16, 17);
}

void loop() {
  while (Serial2.available() > 0) {
    char c = Serial2.read();
    if (c == '\\n') {
      Serial.println("got: " + line);
      Serial2.println("pong " + line.substring(5));
      line = "";
    } else {
      line += c;
    }
  }
}
`;
SK.mpu_raw = `// MPU6050 با Wire خام (آدرس 0x68): بیدارکردن و خواندن شتاب/دما/ژیرو
#include <Wire.h>
const int MPU = 0x68;
int16_t ax, ay, az, tmp, gx, gy, gz;

void setup() {
  Serial.begin(9600);
  Wire.begin();
  Wire.beginTransmission(MPU);
  Wire.write(0x6B);       // PWR_MGMT_1
  Wire.write(0);          // بیدار شدن از حالت sleep
  Wire.endTransmission(true);
}

void loop() {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);       // ACCEL_XOUT_H
  Wire.endTransmission(false);
  Wire.requestFrom(MPU, 14, true);
  ax = Wire.read() << 8 | Wire.read();
  ay = Wire.read() << 8 | Wire.read();
  az = Wire.read() << 8 | Wire.read();
  tmp = Wire.read() << 8 | Wire.read();
  gx = Wire.read() << 8 | Wire.read();
  gy = Wire.read() << 8 | Wire.read();
  gz = Wire.read() << 8 | Wire.read();
  Serial.print("AcX = "); Serial.print(ax);
  Serial.print(" | AcY = "); Serial.print(ay);
  Serial.print(" | AcZ = "); Serial.print(az);
  Serial.print(" | Tmp = "); Serial.print(tmp / 340.00 + 36.53);
  Serial.print(" | GyX = "); Serial.println(gx);
  delay(500);
}
`;
SK.mpu_lib = `// MPU6050 با کتابخانه‌ی Adafruit_MPU6050 (ESP32 ، SDA=21 ، SCL=22)
#include <Adafruit_MPU6050.h>
#include <Wire.h>

Adafruit_MPU6050 mpu;

void setup() {
  Serial.begin(115200);
  if (!mpu.begin()) {
    Serial.println("MPU6050 پیدا نشد!");
    while (1) { delay(10); }
  }
  mpu.setAccelerometerRange(MPU6050_RANGE_8_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
}

void loop() {
  sensors_event_t a, g, temp;
  mpu.getEvent(&a, &g, &temp);
  Serial.printf("a=(%.2f, %.2f, %.2f) m/s2  g=(%.2f, %.2f, %.2f) rad/s  T=%.1f C\\n",
    a.acceleration.x, a.acceleration.y, a.acceleration.z,
    g.gyro.x, g.gyro.y, g.gyro.z, temp.temperature);
  delay(500);
}
`;
SK.bmp = `// BMP280 (دما/فشار/ارتفاع) با Adafruit_BMP280 — ESP32 ، آدرس 0x76
#include <Wire.h>
#include <Adafruit_BMP280.h>

Adafruit_BMP280 bmp;

void setup() {
  Serial.begin(115200);
  if (!bmp.begin(0x76)) {
    Serial.println("BMP280 پیدا نشد! آدرس/سیم‌کشی را بررسی کنید");
    while (1) { delay(10); }
  }
}

void loop() {
  Serial.print("T = ");
  Serial.print(bmp.readTemperature());
  Serial.print(" C   P = ");
  Serial.print(bmp.readPressure() / 100.0);
  Serial.print(" hPa   h = ");
  Serial.print(bmp.readAltitude(1013.25));
  Serial.println(" m");
  delay(1000);
}
`;
SK.rtos = `// FreeRTOS روی ESP32: دو تسک مستقل با ریتم متفاوت (200ms و 500ms)
const int LED_A = 4;
const int LED_B = 16;

void TaskBlinkA(void *pv) {
  pinMode(LED_A, OUTPUT);
  for (;;) {
    digitalWrite(LED_A, HIGH);
    vTaskDelay(200 / portTICK_PERIOD_MS);
    digitalWrite(LED_A, LOW);
    vTaskDelay(200 / portTICK_PERIOD_MS);
  }
}

void TaskBlinkB(void *pv) {
  pinMode(LED_B, OUTPUT);
  int n = 0;
  for (;;) {
    digitalWrite(LED_B, n % 2);
    Serial.printf("[B] tick %d\\n", n++);
    vTaskDelay(pdMS_TO_TICKS(500));
  }
}

void setup() {
  Serial.begin(115200);
  xTaskCreate(TaskBlinkA, "A", 2048, NULL, 1, NULL);
  xTaskCreatePinnedToCore(TaskBlinkB, "B", 2048, NULL, 1, NULL, 1);
}

void loop() {
  delay(1000);
}
`;
SK.hwtimer = `// تایمر سخت‌افزاری ESP32: وقفه‌ی هر ۱۰۰ms برای چشمک‌زدن LED
hw_timer_t *timer = NULL;
volatile int ticks = 0;

void IRAM_ATTR onTimer() {
  ticks++;
  digitalWrite(4, !digitalRead(4));
}

void setup() {
  Serial.begin(115200);
  pinMode(4, OUTPUT);
  timer = timerBegin(0, 80, true);          // پیش‌تقسیم ۸۰ → ۱MHz
  timerAttachInterrupt(timer, &onTimer, true);
  timerAlarmWrite(timer, 100000, true);     // ۱۰۰٬۰۰۰ µs
  timerAlarmEnable(timer);
}

void loop() {
  delay(500);
  Serial.println(ticks);
}
`;
SK.timer1 = `// TimerOne روی Uno: وقفه‌ی هر ۲۵۰ms
#include <TimerOne.h>
volatile int n = 0;

void isr() {
  n++;
  digitalWrite(13, !digitalRead(13));
}

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
  Timer1.initialize(250000);
  Timer1.attachInterrupt(isr);
}

void loop() {
  delay(1000);
  Serial.println(n);
}
`;
SK.http = `// WiFi مجازی + HTTPClient: دریافت زمان از سرور شبیه‌سازی‌شده (sim.local)
#include <WiFi.h>
#include <HTTPClient.h>

void setup() {
  Serial.begin(115200);
  WiFi.begin("Wokwi-GUEST", "");           // یا "SimNet" / "12345678"
  Serial.print("اتصال به WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("IP: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  HTTPClient http;
  http.begin("http://sim.local/time");
  int code = http.GET();
  Serial.printf("HTTP %d\\n", code);
  if (code > 0) {
    Serial.println(http.getString());
  }
  http.end();
  delay(3000);
}
`;
SK.mqtt_pub = `// MQTT منتشرکننده: خواندن پتانسیومتر (GPIO34) و انتشار روی voltalab/demo/pot
#include <WiFi.h>
#include <PubSubClient.h>

WiFiClient espClient;
PubSubClient client(espClient);

void setup() {
  Serial.begin(115200);
  WiFi.begin("SimNet", "12345678");
  while (WiFi.status() != WL_CONNECTED) delay(100);
  client.setServer("broker.hivemq.com", 1883);
  while (!client.connected()) {
    if (!client.connect("pub-esp32")) delay(300);
  }
  Serial.println("MQTT وصل شد");
}

void loop() {
  client.loop();
  int raw = analogRead(34);
  client.publish("voltalab/demo/pot", String(raw).c_str());
  Serial.printf("publish pot=%d\\n", raw);
  delay(1000);
}
`;
SK.mqtt_sub = `// MQTT مشترک: دریافت voltalab/demo/pot و کنترل روشنایی LED (GPIO4) با PWM
#include <WiFi.h>
#include <PubSubClient.h>

WiFiClient espClient;
PubSubClient client(espClient);

void callback(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.println(String(topic) + " = " + msg);
  if (String(topic) == "voltalab/demo/pot") {
    int duty = map(msg.toInt(), 0, 4095, 0, 255);
    analogWrite(4, duty);
    Serial.printf("duty=%d\\n", duty);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(4, OUTPUT);
  WiFi.begin("SimNet", "12345678");
  while (WiFi.status() != WL_CONNECTED) delay(100);
  client.setServer("broker.hivemq.com", 1883);
  client.setCallback(callback);
  while (!client.connected()) {
    if (client.connect("sub-esp32")) client.subscribe("voltalab/demo/#");
    else delay(300);
  }
}

void loop() {
  client.loop();
  delay(10);
}
`;
