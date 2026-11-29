"""Repository checks, run in CI and before every push.

  python tools/check_repo.py            in CI
  python tools/check_repo.py --final    before submitting: placeholders fail too

Looks only at files git tracks. Fails on:
  - Git LFS pointer files (a ZIP download or a clone without git-lfs would get a project that does not open)
  - a .gitattributes where an LFS rule comes after the plain-git override, so the override loses
  - local paths of the machine this was built on
  - files OneDrive duplicated ("Name 2.ext"), which break the Lens Studio build
  - tracked secrets: the MCP config, signing keys, local agent settings
  - names of the coding tools' maker or of my employer in project files
  - long dashes in the written documents
  - a control set that differs from what its builder writes
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
problems: list[str] = []

TEXT = {".md", ".json", ".py", ".ts", ".js", ".txt", ".yml", ".yaml", ".html", ".svg", ".esproj", ".scene", ".meta"}
DOCS = {".md"}
# Built from pieces so this file does not trip its own check.
VENDOR = re.compile("|".join(["cla" + "ude", "anthro" + "pic", "n2" + r"\.help"]), re.IGNORECASE)
LOCAL_PATH = re.compile(r"[A-Za-z]:[\\/]+Users[\\/]|/c/Users/|One" + r"Drive", re.IGNORECASE)
DUPLICATE = re.compile(r" 2(\.[^/\\]+)?$")
SECRETS = re.compile(r"(^|/)(\.mcp\.json|[^/]*\.pem|settings\.local\.json|\.env)$")
# Files written by Lens Studio are kept out of git; .gitignore and .gitattributes are checked too,
# because Lens Studio rewrites its own block in them each time it opens the project.
DOTFILES = {".gitignore", ".gitattributes"}
VENDOR_EXEMPT = {"skills-lock.json"}


def tracked():
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout
    return [p for p in out.decode("utf-8").split("\0") if p]


def main():
    try:
        files = tracked()
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("not a git repository; nothing checked")
        return 1
    for rel in files:
        path = ROOT / rel
        name = Path(rel).name
        if SECRETS.search(rel):
            problems.append(f"{rel}: a secret or local config file is tracked")
        if DUPLICATE.search(Path(rel).stem + Path(rel).suffix) or re.search(r" 2\.[A-Za-z0-9]+$", name):
            problems.append(f"{rel}: looks like a OneDrive duplicate")
        if not path.is_file():
            continue
        head = path.read_bytes()[:200]
        if head.startswith(b"version https://git-lfs.github.com/spec"):
            problems.append(f"{rel}: Git LFS pointer instead of the file")
            continue
        if path.suffix.lower() not in TEXT and name not in DOTFILES:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        if LOCAL_PATH.search(text) and rel != "tools/check_repo.py":
            problems.append(f"{rel}: contains a local path")
        if name not in VENDOR_EXEMPT and rel != "tools/check_repo.py" and VENDOR.search(text):
            problems.append(f"{rel}: names a tool vendor or an employer")
        if path.suffix in DOCS and name not in VENDOR_EXEMPT and ("\u2014" in text or " \u2013 " in text):
            problems.append(f"{rel}: long dash in a document")

    attrs = ROOT / ".gitattributes"
    if attrs.exists():
        lines = attrs.read_text(encoding="utf-8").splitlines()
        override = [i for i, ln in enumerate(lines) if ln.startswith("Assets/**/* !filter")]
        lfs = [i for i, ln in enumerate(lines) if "filter=lfs" in ln]
        if not override:
            problems.append(".gitattributes: the plain-git override is missing")
        elif lfs and max(lfs) > max(override):
            problems.append(".gitattributes: an LFS rule comes after the plain-git override")

    builder = ROOT / "tools" / "holdrule" / "control_paths.py"
    if builder.exists():
        run = subprocess.run([sys.executable, str(builder)], cwd=ROOT, capture_output=True, text=True)
        if "differs from this builder" in run.stdout:
            problems.append("devpost/control-set.json differs from tools/holdrule/control_paths.py")

    final = "--final" in sys.argv
    for rel in files:
        path = ROOT / rel
        # PROMPTS.md quotes the build prompts word for word, which name the placeholder.
        if rel != "devpost/PROMPTS.md" and path.suffix == ".md" and path.is_file() and "AFTER_THE_BUILD" in path.read_text(encoding="utf-8", errors="replace"):
            msg = f"{rel}: a placeholder for after the build is still there"
            (problems.append if final else print)(msg if final else "note: " + msg)

    brief = ROOT / "devpost" / "design-brief.md"
    if not brief.exists():
        print("note: devpost/design-brief.md does not exist yet")
    elif "status: approved" not in brief.read_text(encoding="utf-8")[:200]:
        print("note: devpost/design-brief.md is not approved yet")

    for p in problems:
        print("FAIL", p)
    print(f"{len(files)} tracked files checked:", "no problems" if not problems else f"{len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
