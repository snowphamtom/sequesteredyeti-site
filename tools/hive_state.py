#!/usr/bin/env python3
"""Build the public Hive board data from recorded wave results.

Only lane names, wave states, result counts, verified public commits and the
time of the last change are written. Unchanged content leaves the file alone.
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
LANES = ("kernel", "site", "data-intake", "visual", "distribution", "video", "drive")
OWNER = "snowphamtom"
SITE_REPO = "sequesteredyeti-site"
STATES = {"in flight", "planned", "merged", "done", "completed", "blocked", "active", "paused"}
BOT_LANES = {
    "grimm-destroyer": "kernel", "grimm-formal-judge": "kernel",
    "grimm-mutator": "kernel", "sg-kernel": "kernel",
    "frost": "site", "pulse": "site", "pulse-two": "site", "pulse-three": "site",
    "wizard": "data-intake",
    "room": "visual", "cauldron-of-creation": "visual", "create": "visual",
    "background": "visual", "smith-gear-slots": "visual", "foundation": "visual",
    "x-motion": "video", "hermes": "distribution", "hermes-ii": "distribution",
    "hermes-iii": "distribution",
}
SWARM_LANES = {"character-sites": "visual", "pulse": "site", "x-lanes": "distribution", "hermes": "distribution"}
REPO_LANES = {SITE_REPO: "site", "hall-looks": "visual"}
URL = re.compile(r"https://github\.com/snowphamtom/([A-Za-z0-9_.-]+)/commit/([0-9a-f]{7,40})(?![0-9a-fA-F])")
SHA = r"([0-9a-f]{7,40})(?![0-9a-fA-F])"


def read(path):
    return Path(path).read_text(encoding="utf-8")


def tables(text):
    header = None
    for line in text.splitlines():
        if not line.startswith("|"):
            header = None
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if all(re.fullmatch(r":?-+:?", c) for c in cells):
            continue
        if header is None:
            header = cells
        elif len(cells) == len(header):
            yield dict(zip(header, cells))


class Verifier:
    def __init__(self):
        self.visible = {}
        self.commits = {}

    def is_public(self, repo):
        if repo not in self.visible:
            if not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", repo):
                return False
            try:
                p = subprocess.run(
                    ["gh", "repo", "view", f"{OWNER}/{repo}", "--json", "visibility,nameWithOwner"],
                    capture_output=True, text=True, timeout=30,
                )
                info = json.loads(p.stdout) if p.returncode == 0 else {}
            except (OSError, subprocess.SubprocessError, ValueError):
                info = {}
            public = (
                str(info.get("visibility", "")).upper() == "PUBLIC"
                and str(info.get("nameWithOwner", "")).lower() == f"{OWNER}/{repo}".lower()
            )
            self.visible[repo] = public
        return self.visible[repo]

    @staticmethod
    def api(endpoint):
        try:
            p = subprocess.run(["gh", "api", endpoint], capture_output=True, text=True, timeout=30)
            if p.returncode == 0:
                return json.loads(p.stdout)
            if "HTTP 404" in p.stderr or "HTTP 422" in p.stderr:
                return None
        except (OSError, subprocess.SubprocessError, ValueError):
            pass
        raise OSError("GitHub verification failed")

    def commit(self, repo, sha):
        if not self.is_public(repo):
            return None
        key = (repo, sha)
        if key not in self.commits:
            data = self.api(f"repos/{OWNER}/{repo}/commits/{sha}")
            full = data.get("sha") if isinstance(data, dict) else None
            if isinstance(full, str) and re.fullmatch(r"[0-9a-f]{40}", full) and full.startswith(sha):
                # Use the repository name returned by the commit itself as a second check.
                actual = data.get("url", "")
                prefix = f"https://api.github.com/repos/{OWNER}/{repo}/commits/"
                self.commits[key] = (
                    f"https://github.com/{OWNER}/{repo}/commit/{full}"
                    if actual.lower() == (prefix + full).lower() else None
                )
            else:
                self.commits[key] = None
        return self.commits[key]


def public_urls(text, verifier):
    found = []
    for repo, sha in URL.findall(text):
        url = verifier.commit(repo, sha)
        if url:
            found.append((repo, url))
    return found


def classify(parts):
    finding, built, pointer, label = parts[:4]
    if len(parts) >= 5:
        explicit = parts[4].strip().removeprefix("hive:")
        if explicit in LANES:
            return explicit
    explicit = re.search(r"\bhive:(kernel|site|data-intake|visual|distribution|video|drive)\b", " ".join(parts))
    if explicit:
        return explicit.group(1)
    head = finding.lower()
    if re.match(r"drive\b", head):
        return "drive"
    for lane, pattern in (
        ("data-intake", r"\bdata-intake\b"),
        ("distribution", r"\bdistribution\b"),
        ("video", r"\bvideo\b"),
        ("visual", r"\bvisual\b"),
    ):
        if re.search(pattern, head):
            return lane
    word = pointer.split()[0].strip("\x60").removeprefix(OWNER + "/") if pointer.split() else ""
    if word in REPO_LANES:
        return REPO_LANES[word]
    text = " ".join(parts).lower()
    if re.search(r"(?<![a-z])kernel(?![a-z])", text):
        return "kernel"
    if re.search(r"(?:^|\s)/(?:horizon|chioni)/|\bsequesteredyeti-site\b", text):
        return "site"
    return None


def merged_commits(parts, lane, verifier):
    finding, _, pointer, label = parts[:4]
    if re.search(r"\bprivate\b", label, re.I):
        return []
    found = public_urls(pointer, verifier)
    for m in re.finditer(r"(?<![\w/.-])(?:snowphamtom/)?([A-Za-z0-9_][A-Za-z0-9_.-]*)[ @]" + SHA, pointer):
        repo, sha = m.group(1), m.group(2)
        url = verifier.commit(repo, sha)
        if url:
            found.append((repo, url))
    # Site status rows name bare commits as "HEAD <sha>" or "<sha> live".
    if lane == "site" and re.search(r"(?:^|\s)/(?:horizon|chioni)/", finding):
        for m in re.finditer(r"(?:\bHEAD\s+" + SHA + r"|(?<![\w/])" + SHA + r"(?=\s+live\b))", finding):
            sha = m.group(1) or m.group(2)
            url = verifier.commit(SITE_REPO, sha)
            if url:
                found.append((SITE_REPO, url))
    return found


def build(hive, sweep, verifier):
    lanes = {name: {"lane": name} for name in LANES}
    waves = {}
    totals = {"EXISTS": 0, "ABSENT": 0}
    commits = []

    def add_unique(items, value):
        if value not in items:
            items.append(value)

    def add_commit(lane, url):
        add_unique(commits, url)
        if lane:
            add_unique(lanes[lane].setdefault("commits", []), url)

    def add_lane_wave(lane, wave):
        if lane:
            add_unique(lanes[lane].setdefault("waves", []), wave)

    files = []
    for path in Path(sweep).glob("MERGED_W*.md"):
        m = re.fullmatch(r"MERGED_W(\d+)\.md", path.name)
        if m:
            files.append((int(m.group(1)), path))
    if not files:
        raise ValueError("No merged wave results found")
    cycle = Path(sweep).name if re.fullmatch(r"sweep_\d+", Path(sweep).name) else None

    readme = read(Path(hive) / "README.md")
    starting = read(Path(hive) / "STARTING_LINE.md")

    counted = 0
    for number, path in sorted(files):
        wave = f"W{number}"
        lines = read(path).splitlines()
        if not lines or not lines[0].startswith("#"):
            raise ValueError("Merged wave result has no heading")
        heading = lines[0]
        state = re.search(r"\b" + wave + r"\s+(merged|in flight|planned|done|completed|blocked|active|paused)\b", heading, re.I)
        if state:
            waves[wave] = state.group(1).lower()
        for line in lines[1:]:
            if not line.startswith("- "):
                continue
            parts = [p.strip() for p in line[2:].split("|")]
            if len(parts) not in (4, 5):
                raise ValueError("Unexpected merged result format")
            label = re.match(r"(EXISTS|ABSENT)\b", parts[3])
            if not label:
                raise ValueError("Merged result has no EXISTS/ABSENT label")
            result = label.group(1)
            counted += 1
            totals[result] += 1
            lane = classify(parts)
            if lane:
                c = lanes[lane].setdefault("counts", {"EXISTS": 0, "ABSENT": 0})
                c[result] += 1
                add_lane_wave(lane, wave)
            for repo, url in merged_commits(parts, lane, verifier):
                add_commit(lane, url)
    if not counted:
        raise ValueError("No merged results found")

    reflection_waves = {}
    for row in tables(readme):
        if "Bot" not in row or "Wave" not in row:
            continue
        bot = re.search(r"\(bots/([^/)]+)\.md\)", row["Bot"])
        lane = BOT_LANES.get(bot.group(1)) if bot else None
        wave_text = row.get("Wave", "")
        for m in re.finditer(r"(?:(sweep_\d+)/)?\bW(\d+)\s*\(([^)]+)\)", wave_text):
            if cycle and m.group(1) != cycle:
                continue
            wave, state = f"W{int(m.group(2))}", m.group(3).strip().lower()
            if state in STATES:
                reflection_waves.setdefault(wave, set()).add(state)
                add_lane_wave(lane, wave)
        for _, url in public_urls(row.get("Last verified SHA", ""), verifier):
            add_commit(lane, url)

    for wave, states in reflection_waves.items():
        if wave not in waves and len(states) == 1:
            waves[wave] = next(iter(states))

    for row in tables(starting):
        if "Commit" not in row:
            continue
        bot = re.search(r"\(bots/([^/)]+)\.md\)", row.get("Bot", ""))
        swarm = re.search(r"\(swarms/([^/)]+)\.md\)", row.get("Swarm", ""))
        lane = BOT_LANES.get(bot.group(1)) if bot else None
        if not lane and swarm:
            lane = SWARM_LANES.get(swarm.group(1))
        for repo, url in public_urls(row["Commit"], verifier):
            # Do not attribute a website commit to an unrelated mapping.
            if lane == "kernel" and repo in REPO_LANES:
                target = REPO_LANES[repo]
            else:
                target = lane
            add_commit(target, url)

    def key(w):
        return int(w[1:])

    for lane in lanes.values():
        if "waves" in lane:
            lane["waves"].sort(key=key)

    return {
        "lanes": list(lanes.values()),
        "waves": [{"wave": w, "wave_status": waves[w]} for w in sorted(waves, key=key)],
        "counts": totals,
        "commits": commits,
    }


def write_if_changed(output, data):
    output = Path(output)
    if (output.name != "board.json" or output.is_symlink()
            or output.resolve() == (ROOT / "hive" / "state.json").resolve()):
        raise ValueError("Output must be a board.json file")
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


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--hive", type=Path, default=Path("/workspace/hive-reflection/repo/HIVE"))
    ap.add_argument("--sweep", type=Path, default=Path("/workspace/sweep_1229"))
    ap.add_argument("--output", type=Path, default=ROOT / "hive" / "board.json")
    args = ap.parse_args()
    try:
        data = build(args.hive, args.sweep, Verifier())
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
