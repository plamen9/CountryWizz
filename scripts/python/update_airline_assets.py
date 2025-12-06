#!/usr/bin/env python3
"""Update data/countries.json to only include airlines with downloaded logos."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = PROJECT_ROOT / "data" / "countries.json"
AIRLINES_DIR = PROJECT_ROOT / "assets" / "images" / "airlines"
PLACEHOLDER_REL = "assets/images/airlines/placeholder.jpg"
PLACEHOLDER_PATH = PROJECT_ROOT / PLACEHOLDER_REL

from airline_catalog import CURATED_AIRLINES  # noqa: E402


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "airline"


def find_logo(country: str, airline: str) -> Path | None:
    prefix = f"{slugify(country)}-{slugify(airline)}"
    matches = sorted(AIRLINES_DIR.glob(f"{prefix}.*"))
    return matches[0] if matches else None


def build_country_index() -> Dict[str, List[str]]:
    index: Dict[str, List[str]] = {}
    for entry in CURATED_AIRLINES:
        name = entry.get("name")
        country = entry.get("country")
        if not name or not country:
            continue
        index.setdefault(country, []).append(name)
    return index


def update_airlines() -> Dict[str, int]:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    stats = {"assigned": 0, "missing_country": 0, "logos_found": 0, "placeholders": 0}
    country_index = build_country_index()

    for country in data.get("countries", []):
        country_name = country.get("name", "")
        curated_names = country_index.get(country_name, [])
        if not curated_names:
            country["airlines"] = []
            continue

        curated_entries: List[Dict[str, str]] = []
        for airline_name in curated_names:
            entry = {"name": airline_name, "logo": PLACEHOLDER_REL}
            logo_path = find_logo(country_name, airline_name)
            if logo_path:
                entry["logo"] = f"assets/images/airlines/{logo_path.name}"
                stats["logos_found"] += 1
            else:
                stats["placeholders"] += 1
            curated_entries.append(entry)
            stats["assigned"] += 1

        country["airlines"] = curated_entries

    known_countries = {entry.get("country") for entry in CURATED_AIRLINES}
    existing_countries = {c.get("name") for c in data.get("countries", [])}
    stats["missing_country"] = len({c for c in known_countries if c and c not in existing_countries})

    DATA_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return stats


def main() -> None:
    if not AIRLINES_DIR.exists():
        raise SystemExit(f"Airline directory not found: {AIRLINES_DIR}")
    if not PLACEHOLDER_PATH.exists():
        raise SystemExit(f"Placeholder not found: {PLACEHOLDER_PATH}")

    stats = update_airlines()
    print(
        "Updated countries.json with curated airline logos. "
        f"Assigned: {stats['assigned']}, Logos found: {stats['logos_found']}, "
        f"Placeholders: {stats['placeholders']}, Missing countries: {stats['missing_country']}"
    )


if __name__ == "__main__":
    main()
