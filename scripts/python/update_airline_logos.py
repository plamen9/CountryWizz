#!/usr/bin/env python3
"""Download real airline logos referenced in data/countries.json for offline play.

The script inspects every airline listed in data/countries.json, guesses the most
likely Wikimedia logo URLs, and stores the files underneath
assets/images/airlines. It reuses the curated mapping from fetch_airline_logos.py
when available, and falls back to best-effort guesses based on the airline name.

Example usage:
    python3 scripts/python/update_airline_logos.py --limit 20 --overwrite
"""

from __future__ import annotations

import argparse
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = ROOT / "data" / "countries.json"
AIRLINES_DIR = ROOT / "assets" / "images" / "airlines"
PLACEHOLDER_REL = "assets/images/airlines/placeholder.svg"
BASE_FILEPATH_URL = "https://commons.wikimedia.org/wiki/Special:FilePath/"
COMMON_SUFFIXES = [
    "logo.svg",
    "Logo.svg",
    "logo.png",
    "Logo.png",
    "logo.jpg",
    "Logo.jpg",
    "logo.jpeg",
    "Logo.jpeg",
]
DEFAULT_USER_AGENT = "CountryWizzAirlineFetcher/1.0 (offline@countrywizz.app)"

try:
    from fetch_airline_logos import AIRLINE_DATA  # type: ignore
except Exception:  # pragma: no cover - optional dependency
    AIRLINE_DATA = []

try:
    import certifi
except ImportError:  # pragma: no cover - optional dependency
    certifi = None


def build_ssl_context() -> ssl.SSLContext:
    if certifi:
        return ssl.create_default_context(cafile=certifi.where())
    return ssl.create_default_context()


def load_countries() -> Dict:
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Unable to find {DATA_PATH}")
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "airline"


def ensure_airline_dir() -> None:
    AIRLINES_DIR.mkdir(parents=True, exist_ok=True)


def build_logo_source_index() -> Dict[str, str]:
    index: Dict[str, str] = {}
    for entry in AIRLINE_DATA:
        airline = entry.get("airline")
        url = entry.get("logo_url")
        if airline and url:
            index[airline.lower()] = url
    return index


MANUAL_LOGO_SOURCES = build_logo_source_index()


def sanitize_variant(name: str) -> str:
    cleaned = re.sub(r"[&,+/]+", " and ", name)
    cleaned = re.sub(r"[()\[\]{}]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or name


def build_candidate_filenames(airline: str) -> List[str]:
    variants = {
        airline.strip(),
        airline.replace("Airlines", "Airline").strip(),
        airline.replace("Airways", "Airway").strip(),
        airline.replace("&", "and").strip(),
        sanitize_variant(airline),
    }
    filenames: List[str] = []
    for variant in variants:
        if not variant:
            continue
        slug = variant.replace(" ", "_")
        for suffix in COMMON_SUFFIXES:
            filenames.append(f"{slug}_{suffix}")
            filenames.append(f"{slug}{suffix}")
    return filenames


def build_candidate_urls(airline: str) -> List[str]:
    candidates: List[str] = []
    manual = MANUAL_LOGO_SOURCES.get(airline.lower())
    if manual:
        candidates.append(manual)
        manual_filename = Path(urllib.parse.urlparse(manual).path).name
        if manual_filename:
            manual_fp = BASE_FILEPATH_URL + urllib.parse.quote(manual_filename)
            candidates.append(manual_fp)
    for filename in build_candidate_filenames(airline):
        url = BASE_FILEPATH_URL + urllib.parse.quote(filename)
        candidates.append(url)
    deduped: List[str] = []
    seen: set[str] = set()
    for url in candidates:
        if url and url not in seen:
            seen.add(url)
            deduped.append(url)
    return deduped


def infer_extension(url: str) -> str:
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower()
    if suffix in {".svg", ".png", ".jpg", ".jpeg"}:
        return suffix
    return ".svg"


def download_first_success(urls: Sequence[str], user_agent: str, ssl_context: ssl.SSLContext) -> Tuple[bytes, str] | Tuple[None, None]:
    for url in urls:
        request = urllib.request.Request(url, headers={"User-Agent": user_agent})
        try:
            with urllib.request.urlopen(request, context=ssl_context, timeout=30) as response:
                data = response.read()
                final_url = response.geturl()
                return data, final_url
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                continue
            print(f"[WARN] HTTP error for {url}: {exc}")
            return None, None
        except urllib.error.URLError as exc:
            print(f"[WARN] Network error for {url}: {exc.reason}")
            return None, None
    return None, None


def airline_entries(data: Dict) -> Iterable[Tuple[str, str]]:
    for country in data.get("countries", []):
        country_name = country.get("name", "Unknown")
        for airline in country.get("airlines", []):
            name = airline.get("name")
            if not name:
                continue
            yield country_name, name


def process_airlines(limit: Optional[int], overwrite: bool, delay: float, user_agent: str) -> None:
    ensure_airline_dir()
    payload = load_countries()
    ssl_context = build_ssl_context()

    processed = 0
    downloaded = 0
    skipped = 0
    failures: List[str] = []

    seen_pairs: set[Tuple[str, str]] = set()

    for country, airline in airline_entries(payload):
        pair = (country, airline)
        if pair in seen_pairs:
            continue
        seen_pairs.add(pair)

        prefix = f"{slugify(country)}-{slugify(airline)}"
        existing = sorted(AIRLINES_DIR.glob(f"{prefix}.*"))
        if existing and not overwrite:
            skipped += 1
            continue

        if limit is not None and processed >= limit:
            break

        candidate_urls = build_candidate_urls(airline)
        data_blob, final_url = download_first_success(candidate_urls, user_agent, ssl_context)
        if data_blob:
            extension = infer_extension(final_url or candidate_urls[0])
            destination = AIRLINES_DIR / f"{prefix}{extension}"
            destination.write_bytes(data_blob)
            downloaded += 1
            print(f"[INFO] Saved {airline} -> {destination.relative_to(ROOT)}")
        else:
            failures.append(airline)
            print(f"[WARN] Unable to find a logo for {airline}")

        processed += 1
        time.sleep(delay)

    print("\n=== Airline logo summary ===")
    print(f"Downloaded: {downloaded}")
    print(f"Skipped (already present): {skipped}")
    print(f"Failures: {len(failures)}")
    if failures:
        preview = ", ".join(sorted(set(failures))[:20])
        if len(failures) > 20:
            preview += ", ..."
        print(f"  Missing logos: {preview}")
    print("Run scripts/python/update_airline_assets.py afterwards to point countries.json at the new files.")


def parse_args(argv: List[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=None, help="Only process the first N airlines (useful for testing).")
    parser.add_argument("--overwrite", action="store_true", help="Re-download even if a logo already exists.")
    parser.add_argument("--delay", type=float, default=0.4, help="Delay (seconds) between network calls to stay polite.")
    parser.add_argument("--user-agent", type=str, default=DEFAULT_USER_AGENT, help="Custom User-Agent header for Wikimedia requests.")
    return parser.parse_args(argv)


def main(argv: List[str]) -> int:
    args = parse_args(argv)
    try:
        process_airlines(args.limit, args.overwrite, args.delay, args.user_agent)
    except KeyboardInterrupt:
        print("\nInterrupted by user.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
