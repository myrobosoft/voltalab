/* =====================================================================
   موتور قطعه‌ی سفارشی (Custom Part Engine)
   A) زبان عبارت امن  B) اعتبارسنجی/ثبت/چیدمان  C) بسط زیرمدار
   D) المان‌های رفتاری  E) واردکردن SPICE  F) تست قطعه  G) طرح و مستند
   ===================================================================== */
registerPlugin({ id: 'parts', name: 'قطعه‌ساز (Custom Parts)', version: '1.0.0', description: 'ساخت قطعه‌ی سفارشی با JSON (زیرمدار، منبع رفتاری، منطقی، I2C) + واردکردن SPICE + تست خودکار' });
const PART_GROUPS = ['mcu', 'periph', 'src', 'passive', 'semi', 'logic', 'load', 'ctl', 'tool', 'custom'];
let PARTS_HOOK = null;
const PARTS = new Map();           // type → { raw, part }
const BUILTIN_TYPES = () => Object.keys(DEFS).filter(t => !DEFS[t].custom);
