# VoltaLab — شبیه‌ساز مدار الکترونیک (Arduino / ESP32 / Pico)

Browser circuit simulator with firmware execution, analysis tools and an AI-friendly JSON/CLI interface.

```bash
python3 build.py            # → dist/voltalab.html + dist/voltalab-cli.js   (core + all plugins)
python3 build.py --no-plugins
node tests/run-all.js       # regression + plugin tests
node dist/voltalab-cli.js --help
```
* Architecture: `docs/ARCHITECTURE.md` · Plugins: `docs/PLUGIN_API.md` · Custom parts: `src/plugins/parts/docs/PART_FORMAT.md`
* Python wrapper: `voltalab.py` (calls the CLI) · Project JSON format: `VOLTALAB_FORMAT.md` · Roadmap: `ROADMAP.md`

## Tests
```bash
node tests/run-all.js            # examples + unit tests + (optional) browser tests
python3 tests/browser/run.py     # browser regression only (pip install playwright && playwright install chromium)
```
