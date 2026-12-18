# VoltaLab — شبیه‌ساز مدار و میکروکنترلر

**VoltaLab** یک شبیه‌ساز مدار الکترونیک با رابط فارسی است که در مرورگر و Node اجرا می‌شود و کد میکروکنترلر (C++ آردوینو، MicroPython، جاوااسکریپت) را روی مدار آنالوگ/دیجیتال واقعاً اجرا می‌کند.
*A browser/Node circuit simulator with a Persian UI that runs Arduino C++, MicroPython and JavaScript firmware against an analog + digital circuit model.*

## شروع سریع / Quick start
```bash
python3 build.py                     # → dist/voltalab.html (باز کنید) و dist/voltalab-cli.js
node tests/run-all.js                # مثال‌ها + تست‌ها (+ تست مرورگر اگر Playwright نصب باشد)

node dist/voltalab-cli.js --list-examples
node dist/voltalab-cli.js --example uno-blink --run 2          # شبیه‌سازی ۲ ثانیه، خروجی JSON
node dist/voltalab-cli.js project.json --ac 10,1e6,20,P1       # نمودار بُده (AC)
node dist/voltalab-cli.js project.json --compat                # سازگاری کد با بُرد واقعی
node dist/voltalab-cli.js --ai-guide                           # راهنمای کامل برای هوش مصنوعی
```
فقط هسته (بدون قطعه‌ساز و افزونه‌ها): `python3 build.py --no-plugins`.

## امکانات
- **تحلیل مدار:** MNA/نیوتن با گام زمانی خودکار از ثابت‌های زمانی مدار، AC (بُده)، DC sweep، نویز، FFT/THD، Monte-Carlo، sweep پارامتری، اسیلوسکوپ، خروجی SPICE.
- **بردها:** Arduino Uno / Nano / Mega، ESP32، Raspberry Pi Pico، STM32 (Blue Pill، Nucleo-F401RE).
- **کد:** C++ آردوینو (شامل اشاره‌گر/ارجاع، lambda، اشاره‌گر به تابع، template تابعی، namespace)، MicroPython، جاوااسکریپت؛ HAL/CubeMX و رجیسترهای AVR؛ چندفایلی با `#include`.
- **قطعه‌ساز** (`voltalab-part` v1): پکیج واقعی با شماره‌ی پایه، مدل زیرمدار/منبع/منطق/I²C/SPI/UART/MCU سفارشی، واردکردن SPICE، ۲۷ الگو (ESP32 QFN48، STM32F103 LQFP48، ATmega328P، MAX31855، MCP3008 …).
- **بررسی‌ها:** حدود الکتریکی پایه‌ها (ولتاژ/جریان/مجموع گروه پورت)، گزارش سازگاری کد با بُرد واقعی.
- **رابط ماشینی:** JSON، CLI، `VoltaLab` API در صفحه (خطای ساختاریافته)، wrapper پایتون `voltalab.py`.

## اعتماد به نتیجه / How far to trust it
- **تحلیل AC دقیق است؛ گذرا با خطای حدود ≤۱٫۵٪** روی پله‌ی RC/RL (تست تحلیلی: `tests/accuracy.test.js`، ۲۳ بررسی).
- **تطبیق با دیتاشیت:** ATmega328P/2560، ESP32، STM32F103، RP2040 و MAX31855 با PDF رسمی مقایسه شده‌اند؛ باقی هنوز نه. فهرست کامل: [`docs/DATASHEET_VERIFICATION.md`](docs/DATASHEET_VERIFICATION.md).
- **اجرای کد منطقی است، نه زمان‌بندی چرخه‌ای:** مفسر جاوااسکریپت است، نه کامپایلر و CPU واقعی؛ زمان‌بندی دقیق ISR، حافظه و سرعت ساعت مدل نمی‌شود.
- **امنیت:** فرمور سایه‌پوشی و اسکن می‌شود و اجرای کد واردشده تأیید می‌خواهد، ولی **سندباکس کامل نیست**؛ پروژه‌ی ناشناس را اجرا نکنید.
- **هنوز نیست:** `union`، class template، حساب اشاره‌گر (`*p++`)، generator در MicroPython (خطای رسا می‌دهند و `--compat` پرچم می‌زند). مرجع: [`ROADMAP.md`](ROADMAP.md).

## ساختار / Layout
```
src/core/        هسته: engine (حل‌گر، MCU، مبدل‌ها)، ui، examples، docs
src/plugins/parts/   قطعه‌ساز، الگوها (templates/*.json)، تست‌ها
tests/           run-all.js، accuracy/limits/transpiler/…، browser/run.py (Playwright)
docs/            ARCHITECTURE · PLUGIN_API · DATASHEET_VERIFICATION
build.py         ساخت dist/ (--plugins / --no-plugins / --check)
```
مستندات: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/PLUGIN_API.md`](docs/PLUGIN_API.md) · [`src/plugins/parts/docs/PART_FORMAT.md`](src/plugins/parts/docs/PART_FORMAT.md) · [`VOLTALAB_FORMAT.md`](VOLTALAB_FORMAT.md)

## تست / Tests
```bash
node tests/run-all.js            # ۶۵ مثال + تست‌های واحد/تحلیلی/مبدل/افزونه
python3 tests/browser/run.py     # تست مرورگر (pip install playwright && playwright install chromium)
```
CI در GitHub Actions (`.github/workflows/ci.yml`) همین‌ها را روی هر push اجرا می‌کند.

## مجوز / License
[Apache License 2.0](LICENSE) — استفاده، تغییر و توزیع (حتی تجاری) آزاد است؛ باید متن مجوز و اعلان حق نشر را نگه دارید و تغییرات را مشخص کنید. *Licensed under the Apache License, Version 2.0.*

دیتاشیت‌هایی که الگوها و حدود پایه‌ها از آن‌ها استخراج شده‌اند متعلق به سازندگانشان هستند؛ فقط مقدارهای واقعیِ (شماره‌ی پایه، حدود الکتریکی) در `docs/DATASHEET_VERIFICATION.md` و الگوها ثبت شده است.
