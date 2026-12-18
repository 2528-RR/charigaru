import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf8"))


languages = {x["locale"]: x for x in read("packages/languages/registry.json")}
pairs = read("content/pairs.json")


def retrieve(t):
    lang = languages[t.target]
    lesson = (
        read(f"content/{t.target}/lessons.json")[t.scenario]
        if lang["curriculum"]
        else ""
    )
    return dict(
        lesson=lesson,
        example=lang["phrases"][t.scenario],
        tip=pairs.get(t.native[:2] + "-" + lang["iso"], ""),
    )
