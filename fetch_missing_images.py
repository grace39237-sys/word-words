"""Fetch the server-only word pictures into this repo so GitHub holds the
full set Won asked for ("check what is missing from GitHub and upload it",
2026-11-27).

What is missing (verified 2026-11-27 from data/*.json references vs repo):
  - images_5000_exclusive/: 1,850 referenced, 67 in repo -> 1,783 missing
  - compare/: 3,762 referenced, 749 in repo -> 3,013 missing
  - images_3000/: 2,890 referenced, 2,890 in repo -> complete, untouched
  Total missing: 4,796 files, ~180 MB estimated
  (67-file sample: 4.9 MB; 749-file sample: 12 MB)

Why a manifest (not a directory listing): the FTP listing (MLSD/LIST) is
truncated at ~5,000 entries on this server, so a listing-based download
silently misses files (the first word-audio fetch got only 4,998 of
~21,000). This script builds the manifest from data/*.json instead — the
same pattern as fetch_word_audio.py / audio_manifest.txt — and tries each
name; a 550 error means the file truly does not exist on the server.

- Sources: /word.totalh.net/htdocs/images_5000_exclusive/ and
  /word.totalh.net/htdocs/compare/ on the FTP server.
- Destinations: ./images_5000_exclusive/ and ./compare/ in the repo.
- Resumable: files already present locally with a matching size are
  skipped, so a re-run after an interruption only fetches what's missing.
- Read-only on the server: downloads only, no uploads/deletes.
- Prints a summary: downloaded, skipped, missing-on-server, failed,
  total bytes, and the local counts afterwards.

Run by .github/workflows/fetch-missing-images.yml (workflow_dispatch).
"""

import ftplib
import glob
import os
import re
import sys

REMOTE_BASE = "/word.totalh.net/htdocs"
TARGETS = ("images_5000_exclusive", "compare")
PAT = re.compile(
    r"(images_5000_exclusive|compare)/([A-Za-z0-9_\-./]+?\.(?:jpg|jpeg|png|gif|webp))"
)


def build_manifest():
    wanted = {d: set() for d in TARGETS}
    for f in glob.glob("data/*.json"):
        with open(f, encoding="utf-8") as fh:
            txt = fh.read()
        for m in PAT.finditer(txt):
            if m.group(1) in wanted:
                wanted[m.group(1)].add(m.group(1) + "/" + m.group(2))
    return wanted


def fetch_folder(ftp, folder, names):
    downloaded = skipped = missing = 0
    failed = []
    total_bytes = 0
    ftp.cwd(f"{REMOTE_BASE}/{folder}")
    for name in sorted(names):
        local_path = name  # manifest paths are repo-relative already
        if os.path.exists(local_path):
            try:
                remote_size = ftp.size(os.path.basename(local_path))
            except Exception:
                remote_size = None
            if remote_size is not None and os.path.getsize(local_path) == remote_size:
                skipped += 1
                continue
        os.makedirs(os.path.dirname(local_path) or ".", exist_ok=True)
        try:
            with open(local_path, "wb") as fh:
                ftp.retrbinary(f"RETR {os.path.basename(local_path)}", fh.write)
            downloaded += 1
            total_bytes += os.path.getsize(local_path)
        except ftplib.error_perm as e:
            if os.path.exists(local_path):
                os.remove(local_path)
            if "550" in str(e):
                missing += 1
            else:
                failed.append((name, str(e)))
        except Exception as e:  # noqa: BLE001 - report and continue
            failed.append((name, str(e)))
    print(
        f"[{folder}] downloaded={downloaded} skipped={skipped} "
        f"missing-on-server={missing} failed={len(failed)} "
        f"bytes={total_bytes}",
        flush=True,
    )
    for name, err in failed:
        print(f"  FAILED {name}: {err}", flush=True)
    return downloaded, skipped, missing, failed


def main():
    host = os.environ["FTP_SERVER"]
    user = os.environ["FTP_USERNAME"]
    pw = os.environ["FTP_PASSWORD"]
    wanted = build_manifest()
    for folder, names in wanted.items():
        print(f"Manifest {folder}: {len(names)} expected files.", flush=True)
    print(f"Connecting to {host} as {user} ...", flush=True)
    ftp = ftplib.FTP(host, user, pw, timeout=60)
    print("WELCOME:", ftp.getwelcome(), flush=True)
    all_failed = []
    for folder in TARGETS:
        _, _, _, failed = fetch_folder(ftp, folder, wanted[folder])
        all_failed.extend(failed)
        ftp.cwd("/")
    ftp.quit()
    for folder in TARGETS:
        count = sum(len(files) for _, _, files in os.walk(folder))
        print(f"Local ./{folder}/ now holds {count} files.", flush=True)
    if all_failed:
        print(f"{len(all_failed)} files failed (not 550s); see above.", flush=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
