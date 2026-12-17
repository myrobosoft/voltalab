# Plugin: parts — Custom Part Builder (قطعه‌ساز)

Adds user-defined components described by JSON (`voltalab-part` v1): netlist macro-models, behavioural analog sources, digital logic with state, I²C register devices; SPICE `.subckt/.model` import; automatic self-tests; builder dialog; AI-friendly API/CLI.

* Format specification: `docs/PART_FORMAT.md` (also `VoltaLab.partDoc()` / `--part-doc`), JSON Schema: `schema/part.schema.json`, templates: `templates/*.json`.
* Engine files: `10-expression` safe expression language · `20-model` validation/layout/registration · `30-subckt` flattening · `40-runtime` behavioural elements & I²C · `50-selftest` · `60-spice-import` · `70-docs-data` · `80-wiring` (all host connections).
* UI files: `10-builder` symbol drawing, library persistence, builder dialog · `20-wiring` toolbar button, palette group, API.
* Host points used: hooks `project.expand`, `build.component`, `project.export`, `project.import`, `cli.after`, `ui.beforeInit`; elements `BS`, `CL`; check `partstate`; CLI flags `--part --validate-part --test-part --spice-import --part-schema --part-doc --part-templates`; palette group `custom`.
* Tests: `tests/*.test.js` (expression engine, models, I²C, templates, SPICE import).
