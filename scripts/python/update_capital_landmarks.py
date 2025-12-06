#!/usr/bin/env python3
"""Download landmark photos for each capital city into the local assets folder.

This script calls the public Wikipedia REST API for every capital listed in
``data/countries.json`` and saves the returned "originalimage" (or thumbnail)
into the corresponding ``assets/images/capitals`` file. Re-run the script any
whenever you want to refresh the imagery or pull in new countries.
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
from typing import Dict, Optional

try:
    import certifi
except ImportError:  # pragma: no cover - optional dependency
    certifi = None

ROOT = Path(__file__).resolve().parents[2]
COUNTRIES_PATH = ROOT / "data" / "countries.json"
DEFAULT_USER_AGENT = "CountryWizzCapitalFetcher/1.0 (offline@countrywizz.app)"
SUMMARY_ENDPOINT = (
    "https://en.wikipedia.org/api/rest_v1/page/summary/{title}?redirect=true"
)
SPECIAL_FILEPATH_BASE = "https://commons.wikimedia.org/wiki/Special:FilePath/"
COMMONS_API_ENDPOINT = "https://commons.wikimedia.org/w/api.php"


def load_countries() -> Dict:
    if not COUNTRIES_PATH.exists():
        raise FileNotFoundError(f"Cannot find {COUNTRIES_PATH}")
    return json.loads(COUNTRIES_PATH.read_text(encoding="utf-8"))


def determine_target_width(media: Dict, max_width: Optional[int]) -> Optional[int]:
    if not max_width or max_width <= 0:
        return None
    width = media.get("width")
    if width and width <= max_width:
        return None
    return max_width


def extract_filename(url: str) -> str:
    if not url:
        return ""
    return Path(urllib.parse.urlparse(url).path).name


def adjust_wikimedia_url(
    url: str,
    target_width: Optional[int],
    original_url: Optional[str],
) -> str:
    if not target_width or target_width <= 0:
        return url

    parsed = urllib.parse.urlparse(url)
    if "/thumb/" in parsed.path:
        return re.sub(r"/(\d+)px-", f"/{target_width}px-", url, count=1)

    filename_source = original_url or url
    filename = extract_filename(filename_source)
    if filename:
        quoted = urllib.parse.quote(filename)
        return f"{SPECIAL_FILEPATH_BASE}{quoted}?width={target_width}"
    return url


def resolve_image_url(summary: Dict, max_width: Optional[int]) -> Optional[str]:
    original = summary.get("originalimage") or {}
    thumbnail = summary.get("thumbnail") or {}

    image_url = original.get("source") or thumbnail.get("source")
    if not image_url:
        return None

    width_source = original or thumbnail
    target_width = determine_target_width(width_source, max_width)
    original_url = original.get("source") or image_url
    return adjust_wikimedia_url(image_url, target_width, original_url)


def fetch_json(url: str, user_agent: str, ssl_context: ssl.SSLContext) -> Optional[Dict]:
    request = urllib.request.Request(url, headers={"User-Agent": user_agent})
    try:
        with urllib.request.urlopen(request, timeout=20, context=ssl_context) as response:
            if response.status != 200:
                return None
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        print(f"[WARN] Commons request failed: HTTP {exc.code} -> {url}")
    except urllib.error.URLError as exc:
        print(f"[WARN] Commons network error: {exc.reason}")
    except json.JSONDecodeError:
        print("[WARN] Invalid Commons JSON response")
    return None


def commons_search_terms(capital: str, country: str) -> list[str]:
    base_terms = [capital.strip()]
    extras = [
        f"{capital} skyline",
        f"{capital} city",
        f"{capital} downtown",
        f"{capital} {country}",
        f"{capital} capital",
    ]
    return [term for term in base_terms + extras if term]


def search_commons_image(
    capital: str,
    country: str,
    max_width: Optional[int],
    user_agent: str,
    ssl_context: ssl.SSLContext,
) -> tuple[Optional[str], bool]:
    queries = commons_search_terms(capital, country)
    attempted = False
    for term in queries:
        params = {
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrlimit": 1,
            "gsrnamespace": 6,
            "gsrsearch": term,
            "prop": "imageinfo",
            "iiprop": "url|size",
        }
        if max_width and max_width > 0:
            params["iiurlwidth"] = max_width
        url = COMMONS_API_ENDPOINT + "?" + urllib.parse.urlencode(params)
        attempted = True
        payload = fetch_json(url, user_agent, ssl_context)
        if not payload:
            continue
        pages = payload.get("query", {}).get("pages")
        if not pages:
            continue
        entries = pages.values() if isinstance(pages, dict) else pages
        for page in entries:
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            thumb = info.get("thumburl")
            if thumb:
                return thumb, True
            direct = info.get("url")
            if direct:
                return adjust_wikimedia_url(direct, max_width, direct), True
    return None, attempted


def build_ssl_context() -> ssl.SSLContext:
    if certifi:
        return ssl.create_default_context(cafile=certifi.where())
    return ssl.create_default_context()


def fetch_summary(title: str, user_agent: str, ssl_context: ssl.SSLContext) -> Optional[Dict]:
    encoded_title = urllib.parse.quote(title)
    url = SUMMARY_ENDPOINT.format(title=encoded_title)
    request = urllib.request.Request(url, headers={"User-Agent": user_agent})
    try:
        with urllib.request.urlopen(request, timeout=15, context=ssl_context) as response:
            if response.status != 200:
                return None
            data = response.read()
            return json.loads(data)
    except urllib.error.HTTPError as exc:
        print(f"[WARN] Failed to fetch summary for {title}: HTTP {exc.code}")
    except urllib.error.URLError as exc:
        print(f"[WARN] Network error for {title}: {exc.reason}")
    except json.JSONDecodeError:
        print(f"[WARN] Invalid JSON for {title}")
    return None


def download_image(
    url: str,
    destination: Path,
    user_agent: str,
    ssl_context: ssl.SSLContext,
) -> bool:
    request = urllib.request.Request(url, headers={"User-Agent": user_agent})
    try:
        with urllib.request.urlopen(request, timeout=30, context=ssl_context) as response:
            data = response.read()
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
            return True
    except urllib.error.HTTPError as exc:
        print(f"[WARN] Failed to download image {url}: HTTP {exc.code}")
    except urllib.error.URLError as exc:
        print(f"[WARN] Network error downloading {url}: {exc.reason}")
    except OSError as exc:
        print(f"[WARN] Filesystem error for {destination}: {exc}")
    return False


def process_capitals(
    limit: Optional[int],
    overwrite: bool,
    delay: float,
    user_agent: str,
    max_width: Optional[int],
) -> None:
    payload = load_countries()
    countries = payload.get("countries", [])
    ssl_context = build_ssl_context()

    processed = 0
    downloaded = 0
    skipped = 0
    failures: list[str] = []
    commons_attempts = 0
    commons_successes = 0

    for country in countries:
        capital = (country.get("capital") or "").strip()
        if not capital or capital.lower() == "n/a":
            continue

        capital_image = country.get("capitalImage")
        if not capital_image:
            continue

        dest_path = ROOT / capital_image
        if dest_path.exists() and not overwrite:
            skipped += 1
            continue

        summary = fetch_summary(capital, user_agent, ssl_context)
        image_url = resolve_image_url(summary, max_width) if summary else None

        if not summary:
            print(f"[WARN] No summary available for {capital}; attempting Commons search...")

        if not image_url:
            alt_url, attempted = search_commons_image(
                capital,
                country.get("name", ""),
                max_width,
                user_agent,
                ssl_context,
            )
            if attempted:
                commons_attempts += 1
            if alt_url:
                image_url = alt_url
                commons_successes += 1

        if not image_url:
            print(f"[WARN] No image available for {capital} after all attempts")
            failures.append(capital)
            continue

        if download_image(image_url, dest_path, user_agent, ssl_context):
            downloaded += 1
            print(f"[INFO] Saved {capital} -> {dest_path.relative_to(ROOT)}")
        else:
            alt_url, attempted = search_commons_image(
                capital,
                country.get("name", ""),
                max_width,
                user_agent,
                ssl_context,
            )
            if attempted:
                commons_attempts += 1
            if alt_url and download_image(alt_url, dest_path, user_agent, ssl_context):
                downloaded += 1
                commons_successes += 1
                print(f"[INFO] Saved {capital} via Commons -> {dest_path.relative_to(ROOT)}")
            else:
                failures.append(capital)

        processed += 1
        if limit is not None and processed >= limit:
            break

        time.sleep(delay)

    print("\n=== Download summary ===")
    print(f"Downloaded: {downloaded}")
    print(f"Skipped (already up-to-date): {skipped}")
    if commons_attempts:
        print(f"Commons fallbacks: {commons_successes}/{commons_attempts} successful")
    print(f"Failures: {len(failures)}")
    if failures:
        print(
            "  " + ", ".join(sorted(set(failures))[:20]) +
            (" ..." if len(failures) > 20 else "")
        )


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Download only the first N capitals (useful for testing).",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Re-download images even if they already exist.",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.4,
        help="Delay (seconds) between API calls to stay polite.",
    )
    parser.add_argument(
        "--user-agent",
        type=str,
        default=DEFAULT_USER_AGENT,
        help="Custom User-Agent header for Wikipedia requests.",
    )
    parser.add_argument(
        "--max-width",
        type=int,
        default=1600,
        help=(
            "Maximum width (in pixels) for downloaded images. "
            "Set to 0 to keep the original resolution."
        ),
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    try:
        process_capitals(
            args.limit,
            args.overwrite,
            args.delay,
            args.user_agent,
            args.max_width,
        )
    except KeyboardInterrupt:
        print("\nInterrupted by user.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
