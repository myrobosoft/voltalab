const V = require('../../../../tests/lib.js'), { check, summary } = V, A = V.PLUGIN_API;
const tpls = A.partTemplates(); check('at least 8 templates', tpls.length >= 8);
for (const t of tpls) { const v = A.validatePart(t.part); check(t.id + ' valid', v.ok, v.errors); const r = A.testPart(t.part); check(t.id + ' self-tests pass', r.ok, r.tests); }
check('schema has model property', !!A.partSchema().properties.model); check('doc mentions subckt/sources/logic/i2c', ['subckt', 'sources', 'logic', 'i2c'].every(k => A.partDoc().includes('`' + k + '`') || A.partDoc().includes(k)));
summary('plugin parts / templates');
