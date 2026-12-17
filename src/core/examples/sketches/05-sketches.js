/* نمونه‌کدها (بخش 5 از 5) */
SK.queue = `// FreeRTOS Queue: تولیدکننده و مصرف‌کننده
QueueHandle_t q;

void producer(void *p) {
  int v = 0;
  for (;;) {
    v += 5;
    xQueueSend(q, &v, portMAX_DELAY);
    vTaskDelay(pdMS_TO_TICKS(200));
  }
}

void consumer(void *p) {
  int got;
  for (;;) {
    if (xQueueReceive(q, &got, pdMS_TO_TICKS(1000)) == pdTRUE) {
      Serial.printf("دریافت %d (در صف: %d)\\n", got, uxQueueMessagesWaiting(q));
    }
  }
}

void setup() {
  Serial.begin(115200);
  q = xQueueCreate(10, sizeof(int));
  xTaskCreate(producer, "prod", 2048, NULL, 1, NULL);
  xTaskCreate(consumer, "cons", 2048, NULL, 1, NULL);
}

void loop() {
  delay(1000);
}
`;
SK.rtc = `// ساعت DS3231 با RTClib (SDA=A4 ، SCL=A5) — در ثانیه‌ی ۵ ساعت تنظیم می‌شود
#include <Wire.h>
#include <RTClib.h>

RTC_DS3231 rtc;

void setup() {
  Serial.begin(9600);
  if (!rtc.begin()) {
    Serial.println("DS3231 پیدا نشد!");
    while (1) delay(10);
  }
}

void loop() {
  DateTime now = rtc.now();
  char buf[] = "YYYY-MM-DD hh:mm:ss";
  Serial.print(now.toString(buf));
  Serial.print("  روز هفته=");
  Serial.print(now.dayOfTheWeek());
  Serial.print("  T=");
  Serial.println(rtc.getTemperature());
  if (now.second() == 5) {
    rtc.adjust(DateTime(2030, 6, 15, 8, 30, 0));
  }
  delay(1000);
}
`;
SK.mega_uart = `// Arduino Mega: چهار UART — Serial1 (TX1=18) به Serial2 (RX2=17) سیم‌کشی شده؛ سه LED روی پایه‌های ۲۲ و ۴۰ و ۵۳
const int leds[] = {22, 40, 53};
int idx = 0;

void setup() {
  Serial.begin(9600);
  Serial1.begin(9600);
  Serial2.begin(9600);
  for (int i = 0; i < 3; i++) pinMode(leds[i], OUTPUT);
}

void loop() {
  for (int i = 0; i < 3; i++) digitalWrite(leds[i], i == idx);
  Serial1.print("LED ");
  Serial1.println(leds[idx]);
  idx = (idx + 1) % 3;
  delay(300);
  while (Serial2.available() > 0) {
    char c = Serial2.read();
    Serial.print(c);
  }
}
`;
SK.pico_py = `# Raspberry Pi Pico (MicroPython): پتانسیومتر روی GP26 ، روشنایی LED روی GP15 با PWM ، LED داخلی GP25
from machine import Pin, PWM, ADC
import time

led = Pin(25, Pin.OUT)
pot = ADC(Pin(26))
pwm = PWM(Pin(15))
pwm.freq(1000)

while True:
    raw = pot.read_u16()
    pwm.duty_u16(raw)
    led.toggle()
    print("pot=%d  duty=%.0f%%" % (raw, raw * 100 / 65535))
    time.sleep(0.25)
`;
SK.pico_cpp = `// Raspberry Pi Pico (Arduino-Pico): خواندن GP26 و نمایش روی PWM پایه‌ی GP15
const int POT = A0;     // GP26
const int LED = 15;

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  int raw = analogRead(POT);              // ۰ تا ۱۰۲۳
  analogWrite(LED, map(raw, 0, 1023, 0, 255));
  digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN));
  Serial.printf("raw=%d\\n", raw);
  delay(250);
}
`;
SK.sr595 = `// 74HC595: ۸ LED با shiftOut — الگوی چشمک (Knight Rider)
const int DATA = 4;    // SER
const int CLK = 3;     // SRCLK
const int LATCH = 2;   // RCLK
int pos = 0, dir = 1;

void setup() {
  pinMode(DATA, OUTPUT);
  pinMode(CLK, OUTPUT);
  pinMode(LATCH, OUTPUT);
}

void loop() {
  digitalWrite(LATCH, LOW);
  shiftOut(DATA, CLK, MSBFIRST, 1 << pos);
  digitalWrite(LATCH, HIGH);
  pos += dir;
  if (pos == 7 || pos == 0) dir = -dir;
  delay(80);
}
`;
SK.seg7 = `// ۷-سگمنتی یک‌رقمی (کاتد مشترک) با 74HC595: شمارش ۰ تا ۹ ، A ، b ، C ، d ، E ، F
const int DATA = 4, CLK = 3, LATCH = 2;
// ترتیب بیت‌ها: QA=a ... QG=g ، QH=dp
const byte digits[16] = {
  0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07,
  0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71
};
int n = 0;

void show(byte v) {
  digitalWrite(LATCH, LOW);
  shiftOut(DATA, CLK, MSBFIRST, v);     // بیت ۰ (سگمنت a) به QA می‌رسد
  digitalWrite(LATCH, HIGH);
}

void setup() {
  Serial.begin(9600);
  pinMode(DATA, OUTPUT);
  pinMode(CLK, OUTPUT);
  pinMode(LATCH, OUTPUT);
}

void loop() {
  show(digits[n]);
  Serial.println(n, HEX);
  n = (n + 1) % 16;
  delay(500);
}
`;
SK.seg4 = `// نمایشگر ۴ رقمی مالتی‌پلکس (کاتد مشترک): شمارنده‌ی ثانیه با اسکن رقم‌ها
const int segPins[8] = {9, 8, 7, 6, 5, 4, 3, 2};      // a b c d e f g dp
const int digPins[4] = {13, 12, 11, 10};              // D1..D4 (کاتد هر رقم)
const byte font[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};
int value = 1234;
unsigned long lastTick = 0;

void setup() {
  for (int i = 0; i < 8; i++) pinMode(segPins[i], OUTPUT);
  for (int i = 0; i < 4; i++) { pinMode(digPins[i], OUTPUT); digitalWrite(digPins[i], HIGH); }
}

void showDigit(int d, int num) {
  for (int i = 0; i < 4; i++) digitalWrite(digPins[i], HIGH);   // همه خاموش
  byte pat = font[num];
  for (int i = 0; i < 8; i++) digitalWrite(segPins[i], (pat >> i) & 1);
  digitalWrite(digPins[d], LOW);                                 // فعال‌کردن رقم
}

void loop() {
  if (millis() - lastTick >= 1000) { lastTick = millis(); value = (value + 1) % 10000; }
  int v = value;
  int digs[4] = {v / 1000, (v / 100) % 10, (v / 10) % 10, v % 10};
  for (int d = 0; d < 4; d++) { showDigit(d, digs[d]); delay(2); }
}
`;
SK.keypad = `// کی‌پد ۴×۴ و کتابخانه‌ی Keypad
#include <Keypad.h>

const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte rowPins[ROWS] = {9, 8, 7, 6};
byte colPins[COLS] = {5, 4, 3, 2};
Keypad pad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);
String entered = "";

void setup() {
  Serial.begin(9600);
  Serial.println("کد را وارد کنید (# = تأیید ، * = پاک)");
}

void loop() {
  char k = pad.getKey();
  if (k) {
    if (k == '#') {
      Serial.println("کد: " + entered + (entered == "1234" ? "  ✔ صحیح" : "  ✘ غلط"));
      entered = "";
    } else if (k == '*') {
      entered = "";
      Serial.println("پاک شد");
    } else {
      entered += k;
      Serial.println("کلید " + String(k));
    }
  }
}
`;
SK.encoder = `// انکودر چرخشی KY-040: شمارنده و کلید (روش دستی لبه‌ی CLK)
const int CLK = 4, DT = 3, SW = 2;
int counter = 0;
int lastClk;

void setup() {
  Serial.begin(9600);
  pinMode(CLK, INPUT);
  pinMode(DT, INPUT);
  pinMode(SW, INPUT_PULLUP);
  lastClk = digitalRead(CLK);
}

void loop() {
  int clk = digitalRead(CLK);
  if (clk != lastClk && clk == LOW) {
    if (digitalRead(DT) != clk) counter++; else counter--;
    Serial.print("شمارنده: ");
    Serial.println(counter);
  }
  lastClk = clk;
  if (digitalRead(SW) == LOW) {
    counter = 0;
    Serial.println("ریست");
    delay(300);
  }
}
`;
SK.sensors = `// LM35 روی A0 و جوی‌استیک روی A1/A2 و کلید روی D2
const int LM35 = A0, JX = A1, JY = A2, JSW = 2;

void setup() {
  Serial.begin(9600);
  pinMode(JSW, INPUT_PULLUP);
}

void loop() {
  int raw = analogRead(LM35);
  float tempC = raw * 5.0 / 1023.0 * 100.0;
  int x = analogRead(JX), y = analogRead(JY);
  Serial.print("T=");
  Serial.print(tempC, 1);
  Serial.print(" C  X=");
  Serial.print(x);
  Serial.print(" Y=");
  Serial.print(y);
  Serial.print("  SW=");
  Serial.println(digitalRead(JSW) ? "up" : "DOWN");
  delay(500);
}
`;

SK.uln_28byj = `// موتور 28BYJ-48 با ULN2003 و کتابخانه‌ی Stepper — ۲۰۴۸ گام در هر دور
#include <Stepper.h>

const int stepsPerRevolution = 2048;
Stepper myStepper(stepsPerRevolution, 8, 10, 9, 11);   // IN1, IN3, IN2, IN4

void setup() {
  Serial.begin(9600);
  myStepper.setSpeed(10);   // ۱۰ دور بر دقیقه
}

void loop() {
  Serial.println("ساعتگرد: ربع دور");
  myStepper.step(stepsPerRevolution / 4);
  delay(500);
  Serial.println("پادساعتگرد: ربع دور");
  myStepper.step(-stepsPerRevolution / 4);
  delay(500);
}
`;
SK.a4988_accel = `// A4988 با AccelStepper: STEP=3 ، DIR=4 ؛ MS1..3 به 5V (ریزگام 1/16 = 3200 پالس در دور)
#include <AccelStepper.h>

AccelStepper stepper(AccelStepper::DRIVER, 3, 4);

void setup() {
  Serial.begin(9600);
  stepper.setMaxSpeed(2000);       // ریزگام بر ثانیه
  stepper.setAcceleration(4000);   // ریزگام بر ثانیه²
  stepper.moveTo(3200);            // یک دور کامل
}

void loop() {
  if (stepper.distanceToGo() == 0) {
    Serial.print("pos=");
    Serial.println(stepper.currentPosition());
    delay(1000);
    stepper.moveTo(stepper.currentPosition() == 0 ? 3200 : 0);
  }
  stepper.run();
}
`;

SK.stm_blink = `// STM32 Blue Pill (هسته‌ی Arduino_Core_STM32): LED داخلی PC13 فعال‌پایین است + LED خارجی روی PA0
const int extLed = PA0;

void setup() {
  Serial.begin(115200);          // USB (کنسول)
  pinMode(LED_BUILTIN, OUTPUT);  // PC13
  pinMode(extLed, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, LOW);   // LOW = روشن
  digitalWrite(extLed, HIGH);
  Serial.println("ON");
  delay(500);
  digitalWrite(LED_BUILTIN, HIGH);
  digitalWrite(extLed, LOW);
  Serial.println("OFF");
  delay(500);
}
`;
SK.stm_hal = `/* STM32 Blue Pill — کد C با HAL (مثل خروجی CubeMX): چشمک LED داخلی PC13 و خارجی PA0 */
#include "main.h"

GPIO_InitTypeDef GPIO_InitStruct = {0};

void Error_Handler(void) {
  __disable_irq();
  while (1) { }
}

void SystemClock_Config(void) {
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};
  RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSE;
  RCC_OscInitStruct.HSEState = RCC_HSE_ON;
  RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
  if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK) { Error_Handler(); }
  RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK | RCC_CLOCKTYPE_SYSCLK;
  if (HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_2) != HAL_OK) { Error_Handler(); }
}

static void MX_GPIO_Init(void) {
  __HAL_RCC_GPIOC_CLK_ENABLE();
  __HAL_RCC_GPIOA_CLK_ENABLE();
  HAL_GPIO_WritePin(GPIOC, GPIO_PIN_13, GPIO_PIN_SET);
  GPIO_InitStruct.Pin = GPIO_PIN_13;
  GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOC, &GPIO_InitStruct);
  GPIO_InitStruct.Pin = GPIO_PIN_0;
  HAL_GPIO_Init(GPIOA, &GPIO_InitStruct);
}

int main(void) {
  HAL_Init();
  SystemClock_Config();
  MX_GPIO_Init();
  while (1) {
    HAL_GPIO_TogglePin(GPIOC, GPIO_PIN_13);
    HAL_GPIO_TogglePin(GPIOA, GPIO_PIN_0);
    HAL_Delay(500);
  }
}
`;
SK.nucleo_adc = `// Nucleo-F401RE: پتانسیومتر روی A0 (ADC ۱۲بیتی) → PWM روی D9 (PC7)
const int potPin = A0;
const int ledPin = D9;

void setup() {
  Serial.begin(115200);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  int raw = analogRead(potPin);          // 0..4095
  int duty = map(raw, 0, 4095, 0, 255);
  analogWrite(ledPin, duty);
  Serial.printf("adc=%d duty=%d\\n", raw, duty);
  delay(500);
}
`;
SK.avr_regs = `/* Arduino Uno — C خالص با ثبات‌های AVR (بدون setup/loop): PB5 = D13 */
#define F_CPU 16000000UL
#include <avr/io.h>
#include <util/delay.h>

int main(void) {
  DDRB |= (1 << DDB5);          // PB5 خروجی
  DDRD &= ~(1 << DDD2);         // PD2 ورودی
  PORTD |= (1 << PORTD2);       // پول‌آپ داخلی
  while (1) {
    if (!(PIND & (1 << PIND2))) {
      PORTB |= (1 << PORTB5);   // دکمه فشرده → روشن ثابت
    } else {
      PORTB ^= (1 << PORTB5);   // وگرنه چشمک
    }
    _delay_ms(250);
  }
}
`;

SK.stm_py = `# STM32 Blue Pill با MicroPython: نام پایه به‌صورت رشته (Pin('PC13') ، Pin('A0') ، Pin('LED'))
from machine import Pin, ADC, PWM
import time

led = Pin('PC13', Pin.OUT)          # LED داخلی (فعال‌پایین)
ext = PWM(Pin('PA6'), freq=1000)    # PWM روی PA6
pot = ADC(Pin('A0'))                # PA0

while True:
    v = pot.read_u16()
    ext.duty_u16(v)
    led.value(0 if v > 32768 else 1)
    print(v)
    time.sleep(0.2)
`;
SK.stm_hal_adc = `/* STM32 Blue Pill — HAL: ADC کانال 0 (PA0) → PWM تایمر 3 کانال 1 (PA6) */
ADC_HandleTypeDef hadc1;
TIM_HandleTypeDef htim3;

int main(void) {
  HAL_Init();
  ADC_ChannelConfTypeDef sConfig = {0};
  hadc1.Instance = ADC1;
  sConfig.Channel = ADC_CHANNEL_0;
  sConfig.Rank = ADC_REGULAR_RANK_1;
  HAL_ADC_ConfigChannel(&hadc1, &sConfig);
  htim3.Instance = TIM3;
  htim3.Init.Prescaler = 71;
  htim3.Init.Period = 999;
  HAL_TIM_PWM_Start(&htim3, TIM_CHANNEL_1);
  while (1) {
    HAL_ADC_Start(&hadc1);
    HAL_ADC_PollForConversion(&hadc1, 10);
    uint32_t raw = HAL_ADC_GetValue(&hadc1);
    __HAL_TIM_SET_COMPARE(&htim3, TIM_CHANNEL_1, raw * 1000 / 4096);
    printf("adc=%d\\n", raw);
    HAL_Delay(200);
  }
}
`;
