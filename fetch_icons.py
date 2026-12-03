"""Download the live icons/ folder (app icon, home-screen icon) from the
InfinityFree FTP server into ./icons/ so it can be committed to this repo.

- Source: /word.totalh.net/htdocs/icons/ on the FTP server.
- Destination: ./icons/ in the repo checkout.
- Read-only on the server: downloads only, no uploads/deletes.
- The copies are byte-identical to the live files (they are the live files),
  so the next deploy re-uploads exactly what is already there.
- Prints name, size and SHA-256 of every file so the run log can be checked.

Run by .github/workflows/fetch-icons.yml (workflow_dispatch).
"""

import ftplib
import hashlib
import os
import sys

HOST = os.environ["FTP_SERVER"]
USER = os.environ["FTP_USERNAME"]
PW = os.environ["FTP_PASSWORD"]

REMOTE_DIR = "/word.totalh.net/htdocs/icons"
LOCAL_DIR = "icons"
EXPECTED = ["icon-192.png", "icon-512.png"]  # referenced by index.html + manifest.webmanifest


def main():
    ftp = ftplib.FTP(HOST, USER, PW, timeout=60)
    try:
        ftp.cwd(REMOTE_DIR)
    except ftplib.error_perm as e:
        print(f"Remote folder {REMOTE_DIR} not found: {e}")
        sys.exit(1)
    names = [n for n in ftp.nlst() if n not in (".", "..")]
    print(f"Found {len(names)} entries in {REMOTE_DIR}: {names}", flush=True)
    os.makedirs(LOCAL_DIR, exist_ok=True)
    got = []
    for name in names:
        local_path = os.path.join(LOCAL_DIR, os.path.basename(name))
        try:
            with open(local_path, "wb") as f:
                ftp.retrbinary("RETR " + name, f.write)
        except ftplib.error_perm:
            # a sub-folder or unreadable entry: skip it, nothing to download
            try:
                os.remove(local_path)
            except OSError:
                pass
            print(f"  skipped (not a file): {name}")
            continue
        with open(local_path, "rb") as f:
            digest = hashlib.sha256(f.read()).hexdigest()
        size = os.path.getsize(local_path)
        got.append(os.path.basename(name))
        print(f"  {name}: {size} bytes  sha256={digest}", flush=True)
    try:
        ftp.quit()
    except Exception:
        pass
    missing = [n for n in EXPECTED if n not in got]
    print("=== SUMMARY ===")
    print(f"downloaded: {len(got)} files")
    if missing:
        print(f"MISSING on server (referenced by the app): {missing}")
        sys.exit(1)
    print("All referenced icons were downloaded.")


if __name__ == "__main__":
    main()
