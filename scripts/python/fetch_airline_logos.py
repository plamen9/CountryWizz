#!/usr/bin/env python3
"""Download the curated set of airline logos into assets/images/airlines."""

from __future__ import annotations

import argparse
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[2]
AIRLINES_DIR = PROJECT_ROOT / "assets" / "images" / "airlines"
USER_AGENT = "CountryWizzLogoFetcher/2.0"
DEFAULT_SPECIAL_FILEPATH_BASE = "https://commons.wikimedia.org/wiki/Special:FilePath/"

try:
    import certifi  # type: ignore

    SSL_CONTEXT = ssl.create_default_context(cafile=certifi.where())
except Exception:  # pragma: no cover - certifi optional
    SSL_CONTEXT = ssl.create_default_context()

from airline_catalog import CURATED_AIRLINES  # noqa: E402


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "airline"


def infer_extension(url: str) -> str:
    suffix = Path(urllib.parse.urlparse(url).path).suffix
    return suffix or ".svg"


def download_logo(urls: Sequence[str], destination: Path) -> bool:
    for url in urls:
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(request, context=SSL_CONTEXT) as response:  # type: ignore[arg-type]
                destination.write_bytes(response.read())
                return True
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                continue
            print(f"Failed to download {url}: {exc}", file=sys.stderr)
            if destination.exists():
                destination.unlink()
            return False
        except urllib.error.URLError as exc:
            print(f"Failed to download {url}: {exc}", file=sys.stderr)
            if destination.exists():
                destination.unlink()
            return False
    return False


def build_filename(country: str, airline: str, extension: str) -> str:
    return f"{slugify(country)}-{slugify(airline)}{extension}"


def determine_special_base(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    parts = [segment for segment in parsed.path.split("/") if segment]
    try:
        idx = parts.index("wikipedia")
        wiki_segment = parts[idx + 1]
    except (ValueError, IndexError):
        return DEFAULT_SPECIAL_FILEPATH_BASE

    if wiki_segment == "commons":
        return DEFAULT_SPECIAL_FILEPATH_BASE

    return f"https://{wiki_segment}.wikipedia.org/wiki/Special:FilePath/"


def iter_airlines() -> Iterable[Dict[str, str]]:
    for entry in CURATED_AIRLINES:
        name = entry.get("name")
        url = entry.get("logo")
        if not name or not url:
            continue
        yield entry


def fetch_logos(force: bool = False) -> None:
    AIRLINES_DIR.mkdir(parents=True, exist_ok=True)

    for entry in iter_airlines():
        airline = entry["name"]
        country = entry.get("country", "unknown") or "unknown"
        logo_url = entry["logo"]
        extension = infer_extension(logo_url)
        target_path = AIRLINES_DIR / build_filename(country, airline, extension)

        if target_path.exists() and not force:
            print(f"Skipping {airline} (already exists)")
            continue

        print(f"Downloading {airline} ...")
        file_name = Path(urllib.parse.urlparse(logo_url).path).name
        special_base = determine_special_base(logo_url)
        candidate_urls = [logo_url]
        if file_name:
            variants = {file_name}
            lower_variant = file_name.lower()
            if lower_variant != file_name:
                variants.add(lower_variant)

            for variant in variants:
                quoted = urllib.parse.quote(variant)
                fallbacks = [
                    f"{special_base}{quoted}",
                    f"{special_base}File:{quoted}",
                ]
                for fallback in fallbacks:
                    if fallback not in candidate_urls:
                        candidate_urls.append(fallback)

        if not download_logo(candidate_urls, target_path):
            print(f"  -> Failed to download {airline} from {candidate_urls[-1]}")


def parse_args(argv: Optional[List[str]] = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Download curated airline logos.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download files even if they already exist.",
    )
    return parser.parse_args(argv)


def main(argv: Optional[List[str]] = None) -> None:
    args = parse_args(argv)
    fetch_logos(force=args.force)


if __name__ == "__main__":
    main()
