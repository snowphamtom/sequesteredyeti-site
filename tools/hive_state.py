#!/usr/bin/env python3
"""Build the public Hive board data from in-repo hive/lanes/*.json.

Unchanged content leaves the file alone, including its updated_at time.
Python standard library only; no network access.
"""
import argparse
import json
import os
import re
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
LANES = ("kernel", "site", "data-intake", "visual", "distribution", "video", "drive")
FIELDS = {"lane", "perspective", "purpose", "finish_line", "public_shas", "exists", "absent", "updated_at"}
PUBLIC_REPOS = ("sequesteredyeti-site", "hall-looks")
COMMIT = re.compile(r"https://github\.com/snowphamtom/([A-Za-z0-9_.-]+)/commit/([0-9a-f]{40})")

# Recorded public board history that the required lane schema does not carry.
# An optional "waves" list in a lane file replaces that lane's recorded waves.
LANE_WAVES = {
    "kernel": ["W1"],
    "site": ["W1", "W2", "W3"],
    "data-intake": ["W1"],
    "distribution": ["W4"],
    "video": ["W4"],
    "drive": ["W1"],
}
WAVES = [
    {"wave": "W1", "wave_status": "merged"},
    {"wave": "W2", "wave_status": "planned"},
    {"wave": "W3", "wave_status": "planned"},
    {"wave": "W4", "wave_status": "planned"},
]
# Recorded results and public commits that were never assigned to a lane.
UNASSIGNED = {"EXISTS": 0, "ABSENT": 1}


def site(sha):
    return "https://github.com/snowphamtom/sequesteredyeti-site/commit/" + sha


UNASSIGNED_COMMITS = [site("c1155375dabd162448b95a54e855bbce6fba2285")]
RECORDED_ORDER = [
    site("2087b6f92777957ff58730fed50305288b1d2eb9"),
    site("4776f1547cb6c3794fb3dc5bb6421b55f6d6c6e3"),
    site("23553b75f21364e8cdefde7c18a9fdfce677e0f0"),
    "https://github.com/snowphamtom/hall-looks/commit/7e557f3c1abd84488e3a34ef76fe6874c18dfdeb",
    UNASSIGNED_COMMITS[0],
    site("159bd2aa35b92940bb787e665aea22a42651b5be"),
]

DENIED = re.compile("|".join([
    "0x48" + "A7", r"\bZ" + r"EP\b", "RFF" + "-1", "KRI" + "NO", "SRAT" + "-20",
    "residual" + r"[-_ ]?kernel", "overwatch" + "-reflection", "hive" + "-reflection",
    "cus" + "tody", "ho" + "ney", "oak" + "ley", "pat" + "ent", "cod" + "ec",
    "to" + "ken", "sec" + "ret", "pass" + "word", "pit" + "ch",
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
    "gh" + r"[pousr]_[A-Za-z0-9]{16,}", "github" + r"_pat_[A-Za-z0-9]+",
]), re.I)


def add_unique(items, value):
    if value not in items:
        items.append(value)


def public_commit(value):
    if isinstance(value, str):
        if re.fullmatch(r"[0-9a-f]{40}", value):
            return site(value)
        m = COMMIT.fullmatch(value)
        if m and m.group(1) in PUBLIC_REPOS:
            return value
    raise ValueError("Lane contains a commit that is not from an allowed public repository")


def load_lane(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Lane input must be a regular file")
    d = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(d, dict) or not FIELDS <= set(d) or set(d) - FIELDS - {"waves"}:
        raise ValueError("Invalid lane fields: " + path.name)
    if d["lane"] != path.stem or d["lane"] not in LANES:
        raise ValueError("Invalid lane name: " + path.name)
    for key in ("exists", "absent"):
        v = d[key]
        if v is not None and (type(v) is not int or v < 0):
            raise ValueError("Invalid lane count: " + path.name)
    for key in ("perspective", "purpose", "finish_line"):
        v = d[key]
        if v is not None:
            if not isinstance(v, str) or not v.strip() or len(v) > 200 or len(v.splitlines()) != 1:
                raise ValueError("Invalid lane description: " + path.name)
            if DENIED.search(v):
                raise ValueError("held: lane description failed the public content scan")
    if not isinstance(d["public_shas"], list):
        raise ValueError("Invalid public commit list: " + path.name)
    try:
        stamp = datetime.fromisoformat(d["updated_at"].replace("Z", "+00:00"))
        if stamp.tzinfo is None:
            raise ValueError()
    except (AttributeError, TypeError, ValueError):
        raise ValueError("Invalid lane time: " + path.name) from None
    waves = d.get("waves", LANE_WAVES.get(d["lane"], []))
    if not isinstance(waves, list) or not all(isinstance(w, str) and re.fullmatch(r"W[1-9]\d*", w) for w in waves):
        raise ValueError("Invalid lane waves: " + path.name)
    return d, waves


SITE_COUNT_KEYS = ("verified_kernel_lemmas", "worlds_live", "spades_coin_packs", "notebooks_absorbed")


def load_site_counts():
    path = ROOT / "hive" / "counts.json"
    if not path.exists() and not path.is_symlink():
        return None
    if path.is_symlink() or not path.is_file():
        raise ValueError("Count input must be a regular file")
    d = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(d, dict) or set(d) != set(SITE_COUNT_KEYS):
        raise ValueError("Invalid site count fields")
    for value in d.values():
        if value is not None and (type(value) is not int or value < 0 or value > 2**53 - 1):
            raise ValueError("Site counts must be non-negative integers or null")
    return {key: d[key] for key in SITE_COUNT_KEYS}


def build(lanes_dir=None):
    lanes_dir = Path(lanes_dir) if lanes_dir is not None else ROOT / "hive" / "lanes"
    if lanes_dir.is_symlink() or not lanes_dir.is_dir():
        raise ValueError("Lane directory is missing or is a link")
    expected = {name + ".json" for name in LANES}
    actual = {p.name for p in lanes_dir.glob("*.json")}
    if actual != expected:
        raise ValueError("Lane directory must contain exactly the seven known lanes")

    lanes, collected = [], []
    totals = dict(UNASSIGNED)
    for name in LANES:
        d, waves = load_lane(lanes_dir / (name + ".json"))
        entry = {"lane": name}
        counts = {}
        for key, label in (("exists", "EXISTS"), ("absent", "ABSENT")):
            if d[key] is not None:
                counts[label] = d[key]
                totals[label] += d[key]
        if counts:
            entry["counts"] = counts
        if waves:
            entry["waves"] = sorted(set(waves), key=lambda w: int(w[1:]))
        commits = []
        for value in d["public_shas"]:
            url = public_commit(value)
            add_unique(commits, url)
            add_unique(collected, url)
        if commits:
            entry["commits"] = commits
        lanes.append(entry)
    for url in UNASSIGNED_COMMITS:
        add_unique(collected, url)

    commits = [url for url in RECORDED_ORDER if url in collected]
    for url in collected:
        add_unique(commits, url)
    result = {
        "lanes": lanes,
        "waves": [dict(w) for w in WAVES],
        "counts": totals,
        "commits": commits,
    }
    site_counts = load_site_counts()
    if site_counts is not None:
        result["site_counts"] = site_counts
    return result


def write_if_changed(output, data):
    check_output(output)
    output = ROOT / "hive" / "board.json"
    if output.exists():
        try:
            old = json.loads(output.read_bytes())
            if isinstance(old, dict) and isinstance(old.get("updated_at"), str):
                previous = dict(old)
                previous.pop("updated_at")
                if previous == data:
                    return False
        except (ValueError, UnicodeDecodeError):
            pass
    result = dict(data)
    result["updated_at"] = datetime.now(ZoneInfo("America/Chicago")).isoformat(timespec="seconds")
    payload = json.dumps(result, indent=2, ensure_ascii=False) + "\n"
    output.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".hive-state-", dir=output.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(payload)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, 0o644)
        os.replace(tmp, output)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return True


def check_output(output):
    output = Path(output)
    target = ROOT / "hive" / "board.json"
    absolute = Path(os.path.abspath(output))
    if (absolute != Path(os.path.abspath(target)) or output.name != "board.json"
            or output.is_symlink() or target.is_symlink() or target.parent.is_symlink()
            or output.resolve() != target.parent.resolve() / "board.json"
            or output.resolve() == (ROOT / "hive" / "state.json").resolve()):
        raise ValueError("Output must be this repository's hive/board.json")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output", type=Path, default=ROOT / "hive" / "board.json")
    args = ap.parse_args()
    try:
        check_output(args.output)
        data = build()
        changed = write_if_changed(args.output, data)
    except (OSError, ValueError) as exc:
        # Keep source paths and source content out of published or logged output.
        detail = str(exc) if isinstance(exc, ValueError) and not isinstance(exc, (json.JSONDecodeError, UnicodeDecodeError)) else type(exc).__name__
        print(f"Hive state not written: {detail}", file=sys.stderr)
        return 1
    print("Hive state written" if changed else "Hive state unchanged")
    return 0


if __name__ == "__main__":
    sys.exit(main())
