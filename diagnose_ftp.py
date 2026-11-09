"""One-time diagnostic: list the FTP directory tree (read-only) to find
where the live site actually serves from. No uploads, no deletes.
Delete this file and its workflow after the diagnosis."""

import ftplib
import os

host = os.environ["FTP_SERVER"]
user = os.environ["FTP_USERNAME"]
pw = os.environ["FTP_PASSWORD"]

ftp = ftplib.FTP(host, user, pw, timeout=30)
print("WELCOME:", ftp.getwelcome())
print("PWD after login:", ftp.pwd())

paths = [
    "/",
    "/htdocs",
    "/htdocs/bible",
    "/htdocs/data",
    "/htdocs/word.totalh.net",
    "/htdocs/word.totalh.net/htdocs",
    "/htdocs/word.totalh.net/htdocs/bible",
    "/htdocs/word.totalh.net/htdocs/data",
    "/htdocs/htdocs",
    "/htdocs/htdocs/word.totalh.net/htdocs/bible",
    "/htdocs/totalh.net",
    "/htdocs/totalh.net/htdocs",
    "/htdocs/totalh.net/htdocs/bible",
    "/htdocs/totalh.net/htdocs/data",
    "/word.totalh.net",
    "/word.totalh.net/htdocs",
    "/word.totalh.net/htdocs/data",
    "/word.totalh.net/htdocs/bible",
    "/word.totalh.net/htdocs/js",
]

for p in paths:
    print("\n=== " + p + " ===")
    try:
        items = []
        ftp.cwd(p)
        ftp.retrlines("LIST", items.append)
        for it in items:
            print(it)
        if not items:
            print("(empty)")
    except Exception as e:
        print("ERROR:", e)

ftp.quit()
print("\nDONE")
