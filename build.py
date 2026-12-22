import json
import os
import shutil
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
TODAY = datetime.now(ZoneInfo("Europe/Istanbul")).date()
CHALLENGES = [
    ("keygenme", "KeygenMe", "K", 3, "2026-12-26", "KEYGENME_HINTS"),
    ("axionvm", "AxionVM KeygenMe", "VM", 4, "2026-12-26", "AXIONVM_HINTS"),
    ("axion-protector", "Axion Protector - KeygenMe", "A", 10, "2027-01-03", "AXION_PROTECTOR_HINTS"),
]


def build_challenge(config, today):
    identifier, name, symbol, difficulty, first_date, secret = config
    earliest = date.fromisoformat(first_date)
    try:
        entries = json.loads(os.environ.get(secret) or "[]")
        if not isinstance(entries, list) or len(entries) > 10:
            raise ValueError()
        result = {
            "id": identifier,
            "name": name,
            "symbol": symbol,
            "difficulty": difficulty,
            "hints": [],
            "schedule": [{"number": 1, "date": first_date}],
        }
        previous = earliest
        for number, entry in enumerate(entries, 1):
            if not isinstance(entry, dict):
                raise ValueError()
            raw_date = entry["date"]
            when = date.fromisoformat(raw_date)
            if raw_date != when.isoformat() or when < previous:
                raise ValueError()
            previous = when
            for lang in ("en", "tr"):
                if not isinstance(entry[lang], str) or not entry[lang].strip():
                    raise ValueError()
            if number == 1:
                result["schedule"][0]["date"] = raw_date
            else:
                result["schedule"].append({"number": number, "date": raw_date})
            if when <= today:
                result["hints"].append({"number": number, "date": raw_date, "en": entry["en"], "tr": entry["tr"]})
        return result
    except (ValueError, TypeError, KeyError):
        raise SystemExit(f"Invalid hint configuration: {secret}. Check the README format and dates.") from None


def main():
    output = {"challenges": [build_challenge(config, TODAY) for config in CHALLENGES]}
    dist = ROOT / "dist"
    if dist.exists():
        shutil.rmtree(dist)
    dist.mkdir()
    for name in ("index.html", "styles.css", "app.js", "visuals.js", "links.json"):
        shutil.copyfile(ROOT / "site" / name, dist / name)
    (dist / "hints.json").write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
