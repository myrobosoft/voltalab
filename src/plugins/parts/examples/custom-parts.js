/* مثال افزونه */
EXAMPLES.push(  {
    id: 'custom-parts', name: 'قطعه‌ی سفارشی: تریگر اشمیت + شمارنده‌ی ۴بیتی', note: 'دو قطعه‌ی ساخته‌شده با «قطعه‌ساز» (JSON): SCHMITT (آستانه‌ی ۳V/۲V با حافظه) و COUNTER4. موج سینوسی ۲Hz به لبه‌ی دیجیتال و سپس شمارش تبدیل می‌شود؛ LEDها بیت‌های Q0 و Q1 را نشان می‌دهند. JSON قطعه‌ها را با دکمه‌ی «🧩 قطعه‌ساز» ببینید و ویرایش کنید.', scope: { t: 2, v: 2 },
    build() { for (const id of ['schmitt', 'counter4']) registerPart(PART_TEMPLATES.find(t => t.id === id).part);
      const B = makeBuilder(), { add, L } = B; add('V', 2, 4, 0, { value: '5' }); add('ACV', 2, 14, 0, { wave: 'sine', amp: '2.5', offset: '2.5', freq: '2' }); add('SCHMITT', 18, 10, 0, {}); add('COUNTER4', 38, 10, 0, {});
      add('R', 54, 8, 0, { value: '330' }); add('LED', 59, 10, 1, { color: 'red' }); add('R', 54, 12, 0, { value: '330' }); add('LED', 59, 14, 1, { color: 'green' }); add('GND', 2, 22); add('GND', 59, 18);
      L('V1.+', 'U1.VCC'); L('V1.+', 'U2.VCC'); L('V1.−', 'GND1.GND'); L('U1.GND', 'GND1.GND'); L('U2.GND', 'GND1.GND'); L('FG1.+', 'U1.IN'); L('FG1.−', 'GND1.GND'); L('U1.OUT', 'U2.CLK'); L('U2.RST', 'GND1.GND');
      L('U2.Q0', 'R1.1'); L('R1.2', 'LED1.A'); L('LED1.K', 'GND2.GND'); L('U2.Q1', 'R2.1'); L('R2.2', 'LED2.A'); L('LED2.K', 'GND2.GND'); B.probe('U1.IN'); B.probe('U1.OUT');
      B.S.meta.tests = [{ name: 'شمارش لبه‌ها', checks: [{ t: 3.2, partstate: 'U2', var: 'cnt', min: 5, max: 7 }] }]; return B.done(); }
  });
