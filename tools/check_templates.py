"""Syntax-check every Jinja template (parse + compile, no rendering)."""
import sys
from pathlib import Path

from jinja2 import Environment, FileSystemLoader

env = Environment(loader=FileSystemLoader("templates"), autoescape=True)
bad = []
for path in sorted(Path("templates").glob("*.html")):
    name = path.name
    try:
        env.get_template(name)
    except Exception as exc:
        bad.append((name, exc))

if bad:
    for name, exc in bad:
        print(f"FAIL {name}: {exc}")
    sys.exit(1)
print(f"all {len(list(Path('templates').glob('*.html')))} templates compile")
