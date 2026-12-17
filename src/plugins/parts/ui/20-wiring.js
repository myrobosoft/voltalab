/* اتصال رابط افزونه به میزبان UI */
GROUPS.push(['custom', 'سفارشی (قطعه‌ساز)']);
hook('ui.beforeInit', () => loadPartLib());
$('#gFile').append(h('button', { class: 'btn', id: 'bParts', title: 'قطعه‌ساز: ساخت قطعه‌ی سفارشی با JSON (مناسب هوش مصنوعی) ، واردکردن SPICE', onclick: () => showPartBuilder() }, '🧩 قطعه‌ساز'));
registerApi({ openPartBuilder: p => showPartBuilder(p) });
