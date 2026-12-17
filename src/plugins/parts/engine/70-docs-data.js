/* ---------------- G) طرح ، مستند ، الگوها (از فایل‌های داده ساخته می‌شود) ---------------- */
//@text PART_DOC docs/PART_FORMAT.md
//@text PART_AI_GUIDE docs/PART_AI_GUIDE.md
//@json PART_SCHEMA schema/part.schema.json
//@jsondir PART_TEMPLATES templates
function partTemplates() { return PART_TEMPLATES.map(t => ({ id: t.id, name: t.name, description: t.description, part: JSON.parse(JSON.stringify(t.part)) })); }
