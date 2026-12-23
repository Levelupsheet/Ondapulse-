"""Verify the local SheeTy Abyss Web review pack with Python 3.8+."""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXPECTED = {"R01", "R02", "R03", "R04", "R02a", "R04a"}


def check_file(info, folder, ext):
    path = (ROOT / info["path"]).resolve()
    if path.parent != ROOT / folder or path.suffix != ext:
        raise ValueError("unexpected media path")
    if path.stat().st_size != info["bytes"]:
        raise ValueError("wrong byte count for " + path.name)
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != info["sha256"]:
        raise ValueError("SHA-256 mismatch for " + path.name)
    return path


def main():
    try:
        data = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
        rows = data["references"]
        if data["version"] != "1.8" or len(rows) != len(EXPECTED) or {r["id"] for r in rows} != EXPECTED:
            raise ValueError("expected V1.8 with four primary clips and two openings")
        paths = set()
        for row in rows:
            video = check_file(row["clip"], "videos", ".mp4")
            sheet = check_file(row["sheet"], "frames", ".jpg")
            if video in paths or sheet in paths:
                raise ValueError("duplicate media path")
            paths.update((video, sheet))
            print("OK  {:4}  {}  {}".format(row["id"], video.name, sheet.name))
    except (OSError, KeyError, ValueError, TypeError) as error:
        print("FAIL  {}".format(error), file=sys.stderr)
        return 1
    print("Verified 6 MP4s and 6 contact sheets. Visual review is a separate step.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
