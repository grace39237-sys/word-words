"""One-time fetch: download the live word audio folder from the InfinityFree
FTP server into ./audio/ so it can be committed to this repo.

- Source: /word.totalh.net/htdocs/audio/ on the FTP server (the live site's
  word audio: Oxford _w/_e/_m + Class Word _w/_e).
- Destination: ./audio/ in the repo checkout.
- Resumable: files that already exist locally with a matching size are
  skipped, so a re-run after an interruption only fetches what's missing.
- Read-only on the server: downloads only, no uploads/deletes.
- Prints a summary: files downloaded, skipped, failed, total bytes.

Run by .github/workflows/fetch-word-audio.yml (workflow_dispatch).
Delete this script and its workflow after the one-time fetch, or keep them
for a future re-sync.
"""

import ftplib
import os
import sys

HOST = os.environ["FTP_SERVER"]
USER = os.environ["FTP_USERNAME"]
PW = os.environ["FTP_PASSWORD"]

REMOTE_DIR = "/word.totalh.net/htdocs/audio"
LOCAL_DIR = "audio"

downloaded = 0
skipped = 0
failed = []
total_bytes = 0


def ensure_local_dir(path):
    os.makedirs(path, exist_ok=True)


def download_file(ftp, remote_path, local_path):
    global downloaded, skipped, total_bytes
    # Skip if local file exists with matching size.
    try:
        remote_size = ftp.size(remote_path)
    except Exception:
        remote_size = None
    if os.path.exists(local_path) and remote_size is not None:
        if os.path.getsize(local_path) == remote_size:
            skipped += 1
            return
    ensure_local_dir(os.path.dirname(local_path))
    try:
        with open(local_path, "wb") as f:
            ftp.retrbinary("RETR " + remote_path, f.write)
        downloaded += 1
        total_bytes += os.path.getsize(local_path)
        if downloaded % 1000 == 0:
            print(f"  ... downloaded {downloaded} files so far", flush=True)
    except Exception as e:
        failed.append((remote_path, str(e)))
        print(f"  FAILED {remote_path}: {e}", flush=True)
        try:
            os.remove(local_path)
        except OSError:
            pass


def walk_and_download(ftp, remote_dir, local_dir):
    ensure_local_dir(local_dir)
    try:
        entries = list(ftp.mlsd(remote_dir))
    except Exception:
        # Fallback: LIST parsing (name only; assume files).
        names = []
        ftp.cwd(remote_dir)
        ftp.retrlines("LIST", lambda line: names.append(line.split()[-1]))
        entries = [(n, {"type": "file"}) for n in names if n not in (".", "..")]
    for name, facts in entries:
        if name in (".", ".."):
            continue
        remote_path = remote_dir.rstrip("/") + "/" + name
        local_path = os.path.join(local_dir, name)
        ftype = facts.get("type", "file")
        if ftype == "dir":
            walk_and_download(ftp, remote_path, local_path)
        else:
            download_file(ftp, remote_path, local_path)


def main():
    print(f"Connecting to {HOST} as {USER} ...", flush=True)
    ftp = ftplib.FTP(HOST, USER, PW, timeout=60)
    print("WELCOME:", ftp.getwelcome(), flush=True)
    print(f"Downloading {REMOTE_DIR} -> ./{LOCAL_DIR}/", flush=True)
    walk_and_download(ftp, REMOTE_DIR, LOCAL_DIR)
    try:
        ftp.quit()
    except Exception:
        pass
    print("=== SUMMARY ===")
    print(f"downloaded: {downloaded} files, {total_bytes / 1024 / 1024:.1f} MB")
    print(f"skipped (already present, size matches): {skipped}")
    print(f"failed: {len(failed)}")
    for path, err in failed[:20]:
        print(f"  FAILED {path}: {err}")
    # Count what we have locally now.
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
