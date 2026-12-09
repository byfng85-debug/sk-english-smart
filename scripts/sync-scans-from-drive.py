#!/usr/bin/env python3
"""
Pull additional Basic Grammar in Use (3rd Ed.) scan pages from Google Drive
using the connected `gdrive` CLI.

Usage:
  python3 scripts/sync-scans-from-drive.py --units 6-15
  python3 scripts/sync-scans-from-drive.py --pages 19-30
"""
import argparse
import concurrent.futures
import json
import os
import subprocess

# Subfolders under Google Drive folder `grammar in use/` (1imBO1rtJIOxadA6fkh1MkDHnoXQvD0bH)
DRIVE_SUBFOLDERS = {
    (1, 100): "1_Fk2Dbv976pwwYCrCCL7BefTNR7WM0op",
    (101, 200): "14zRUpK7jsXBSZcBo_nGpJQUJ_cF6AyEG",
    (201, 300): "1FkM1OmBBPFoh1D6-vmTb25MwTw7Mw9if",
    (301, 318): "1xbl7_divbXRRt5YE0TyQ2gmjkfYMheBl",
}


def parse_range(spec: str):
    if "-" in spec:
        a, b = spec.split("-", 1)
        return list(range(int(a), int(b) + 1))
    return [int(x.strip()) for x in spec.split(",") if x.strip()]


def unit_to_pages(unit: int):
    # Basic Grammar in Use 3e: Unit N => left odd page (2N+7), right even page (2N+8)
    return [2 * unit + 7, 2 * unit + 8]


def main():
    parser = argparse.ArgumentParser(description="Download textbook scans from Google Drive.")
    parser.add_argument("--units", help="Unit range or list, e.g. 6-15 or 6,7,8")
    parser.add_argument("--pages", help="Page range or list, e.g. 19-38")
    parser.add_argument("--out", default="reference_scans", help="Local authoring reference directory (not deployed)")
    args = parser.parse_args()

    pages = set()
    if args.units:
        for u in parse_range(args.units):
            pages.update(unit_to_pages(u))
    if args.pages:
        pages.update(parse_range(args.pages))

    if not pages:
        parser.error("Provide --units or --pages")

    os.makedirs(args.out, exist_ok=True)
    needed_names = {f"page_{p:04d}.jpg" for p in pages}

    folder_ids = set()
    for p in pages:
        for (lo, hi), fid in DRIVE_SUBFOLDERS.items():
            if lo <= p <= hi:
                folder_ids.add(fid)

    matches = []
    for fid in folder_ids:
        raw = subprocess.check_output(["gdrive", "readonly", "ls", fid, "--json"])
        for item in json.loads(raw):
            if item["name"] in needed_names:
                matches.append(item)

    def download_one(item):
        dest = os.path.join(args.out, item["name"])
        if os.path.exists(dest):
            return f"Skipped (exists): {item['name']}"
        subprocess.check_call(["gdrive", "readonly", "download", item["id"], "--out", dest])
        return f"Downloaded: {item['name']}"

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        for msg in pool.map(download_one, sorted(matches, key=lambda x: x["name"])):
            print(msg)


if __name__ == "__main__":
    main()
