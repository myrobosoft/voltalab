"""Thin Python wrapper around voltalab-cli.js (needs Node >= 18).

    from voltalab import run, test
    report = run(project_dict, time=1.0)
    print(report["nodes"], report["serial"])

Custom parts (JSON, see VOLTALAB_PART_FORMAT.md) — ideal for AI-generated parts:

    from voltalab import validate_part, test_part, spice_import
    v = validate_part(part_dict)          # {"ok":..., "errors":[{"path","msg"}], "warnings":[...]}
    t = test_part(part_dict)              # runs the part's own "tests"
    parts = spice_import(open("lib.cir").read())["parts"]
    report = run(project_dict, time=1.0, parts=[part_dict])   # project may use {"type": part_dict["type"]}
"""
import json, os, subprocess, tempfile

CLI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "voltalab-cli.js")


def _tmp(obj, suffix=".json"):
    with tempfile.NamedTemporaryFile("w", suffix=suffix, delete=False, encoding="utf-8") as f:
        if isinstance(obj, str):
            f.write(obj)
        else:
            json.dump(obj, f, ensure_ascii=False)
        return f.name


def _call(project, *args, parts=None):
    path = _tmp(project)
    pf = [_tmp(x) for x in (parts or [])]
    extra = [a for q in pf for a in ("--part", q)]
    try:
        p = subprocess.run(["node", CLI, path, *extra, *map(str, args)], capture_output=True, text=True, encoding="utf-8")
    finally:
        for q in [path, *pf]:
            os.unlink(q)
    if p.returncode not in (0, 1):
        raise RuntimeError(p.stderr.strip() or "voltalab-cli failed")
    return json.loads(p.stdout)


def run(project, time=1.0, dt=None, parts=None):
    args = ["--run", time] + (["--dt", dt] if dt else [])
    return _call(project, *args, parts=parts)


def test(project, parts=None):
    return _call(project, "--test", parts=parts)


def route(project):
    """Auto place + route a netlist-style project; returns the full project JSON with wires."""
    return _call(project, "--route")


def catalog():
    p = subprocess.run(["node", CLI, "--catalog"], capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(p.stdout)


def _cli(*args):
    p = subprocess.run(["node", CLI, *map(str, args)], capture_output=True, text=True, encoding="utf-8")
    if p.returncode not in (0, 1):
        raise RuntimeError(p.stderr.strip() or "voltalab-cli failed")
    return json.loads(p.stdout)


def validate_part(part):
    """Validate a custom part dict/JSON-string. Returns {"ok", "errors":[{"path","msg"}], "warnings", "type", "pins"}."""
    path = _tmp(part)
    try:
        return _cli("--validate-part", path)
    finally:
        os.unlink(path)


def test_part(part):
    """Run the self-tests (\"tests\" key) of a custom part. Returns {"ok", "tests":[{"name","pass","checks":[...]}]}."""
    path = _tmp(part)
    try:
        return _cli("--test-part", path)
    finally:
        os.unlink(path)


def spice_import(text):
    """Convert SPICE .subckt/.model text to part dicts: {"ok", "parts":[...types], "results", "warnings"}; use out_dir via CLI for files."""
    path = _tmp(text, ".cir")
    outdir = tempfile.mkdtemp()
    try:
        r = _cli("--spice-import", path, "--out", outdir)
        r["parts"] = [json.load(open(os.path.join(outdir, t + ".json"), encoding="utf-8")) for t in r["parts"]]
        return r
    finally:
        os.unlink(path)


def part_templates():
    return _cli("--part-templates")


def part_schema():
    return _cli("--part-schema")
