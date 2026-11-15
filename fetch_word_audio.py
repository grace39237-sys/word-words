"""Fetch the live word audio folder from the InfinityFree FTP server into
./audio/ so it can be committed to this repo.

Why a manifest (not a directory listing):
  The FTP directory listing (MLSD/LIST) is truncated at ~5,000 entries on
  this server, so a listing-based download silently misses most files
  (the first fetch got only 4,998 of ~21,000). Instead this script reads
  audio_manifest.txt — the full list of audio filenames referenced by
  data/words.json + data/class_words.json — and tries each one by name.
  A 550 error means the file truly does not exist on the server.

- Source: /word.totalh.net/htdocs/audio/ on the FTP server.
- Destination: ./audio/ in the repo checkout.
- Resumable: files that already exist locally with a matching size are
  skipped, so a re-run after an interruption only fetches what's missing.
- Read-only on the server: downloads only, no uploads/deletes.
- Prints a summary: downloaded, skipped, missing-on-server, failed,
  total bytes, and the local ./audio/ count afterwards.

Run by .github/workflows/fetch-word-audio.yml (workflow_dispatch).
"""

import ftplib
import os
import sys

HOST = os.environ["FTP_SERVER"]
USER = os.environ["FTP_USERNAME"]
PW = os.environ["FTP_PASSWORD"]

REMOTE_DIR = "/word.totalh.net/htdocs/audio"
LOCAL_DIR = "audio"
MANIFEST = "audio_manifest.txt"

downloaded = 0
skipped = 0
missing = 0
failed = []
total_bytes = 0


def main():
    global downloaded, skipped, missing, total_bytes
    with open(MANIFEST) as f:
        names = [line.strip() for line in f if line.strip()]
    print(f"Manifest: {len(names)} expected files.", flush=True)
    print(f"Connecting to {HOST} as {USER} ...", flush=True)
    ftp = ftplib.FTP(HOST, USER, PW, timeout=60)
    print("WELCOME:", ftp.getwelcome(), flush=True)
    ftp.cwd(REMOTE_DIR)
    os.makedirs(LOCAL_DIR, exist_ok=True)
    for i, name in enumerate(names, 1):
        local_path = os.path.join(LOCAL_DIR, name)
        # Skip if local file exists with matching size.
        try:
            remote_size = ftp.size(name)
        except Exception:
            remote_size = None
        if remote_size is None:
            # size() failed: the file may not exist. Try RETR anyway;
            # a 550 confirms it is missing.
            pass
        elif os.path.exists(local_path) and os.path.getsize(local_path) == remote_size:
            skipped += 1
            continue
        try:
            with open(local_path, "wb") as f:
                ftp.retrbinary("RETR " + name, f.write)
            downloaded += 1
            total_bytes += os.path.getsize(local_path)
        except ftplib.error_perm as e:
            # 550 = file does not exist on the server.
            missing += 1
            try:
                os.remove(local_path)
            except OSError:
                pass
        except Exception as e:
            failed.append((name, str(e)))
            print(f"  FAILED {name}: {e}", flush=True)
            try:
                os.remove(local_path)
            except OSError:
                pass
        if i % 1000 == 0:
            print(f"  ... {i}/{len(names)} checked "
                  f"(downloaded {downloaded}, skipped {skipped}, "
                  f"missing {missing}, failed {len(failed)})", flush=True)
    try:
        ftp.quit()
    except Exception:
        pass
    print("=== SUMMARY ===")
    print(f"expected: {len(names)}")
    print(f"downloaded: {downloaded} files, {total_bytes / 1024 / 1024:.1f} MB")
    print(f"skipped (already present, size matches): {skipped}")
    print(f"missing on server: {missing}")
    print(f"failed: {len(failed)}")
    for name, err in failed[:20]:
        print(f"  FAILED {name}: {err}")
    count = 0
    size = 0
    for root, _dirs, files in os.walk(LOCAL_DIR):
        for fn in files:
            count += 1
            size += os.path.getsize(os.path.join(root, fn))
    print(f"local ./audio/ now: {count} files, {size / 1024 / 1024:.1f} MB")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
