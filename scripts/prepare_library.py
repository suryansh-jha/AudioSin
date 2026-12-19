#!/usr/bin/env python3
"""
prepare_library.py - stage sample-pack zips for the AudioSin evaluation library.

Extracts the packs, hashes every file, marks exact duplicates and unsupported
formats, reads basic audio properties with ffprobe, and writes a manifest with
PROPOSED contextual tags taken from folder and file names.

The proposed tags are only a starting point. Review and correct the `tags`
column by hand before importing. This script never writes to the database.

Usage (from the repository root):
    python3 scripts/prepare_library.py
    python3 scripts/prepare_library.py --vocab path/to/vocab.txt --force
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]

DEFAULT_ZIPS = [
    REPO / "gremino's jungle sample pack.zip",
    REPO / "Gremino's Jungle Sample Pack vol 2.zip",
]
OUT_DIR = REPO / "backend" / "evaluation" / "library"
RAW_DIR = OUT_DIR / "raw"

# Must match the backend upload filter (Code fragment 3.1). Override with --allowed.
DEFAULT_ALLOWED = ".wav,.mp3,.flac,.ogg,.aif,.aiff"

SKIP_NAMES = {".ds_store", "thumbs.db", "desktop.ini"}

# Proposed-tag rules, matched against folder names and the file name after
# separators (_ - . brackets) are replaced by spaces.
TAG_RULES: list[tuple[str, str]] = [
    ("breakbeat",   r"\b(breaks?|breakbeats?|amens?|drum loops?)\b"),
    ("kick",        r"\b(kicks?|kik|bd)\b"),
    ("snare",       r"\b(snares?|snr|sd|rimshots?)\b"),
    ("hi-hat",      r"\b(hats?|hi ?hats?|hh)\b"),
    ("cymbal",      r"\b(cymbals?|rides?|crash(es)?)\b"),
    ("percussion",  r"\b(percs?|percussion|shakers?|congas?|bongos?|toms?|claps?|tambourines?)\b"),
    ("bass",        r"\b(bass|basses|subs?|808s?|reese)\b"),
    ("reese",       r"\breese\b"),
    ("pad",         r"\b(pads?|strings?)\b"),
    ("atmospheric", r"\b(atmos|atmospheres?|ambien(t|ce)|drones?|textures?)\b"),
    ("vocal",       r"\b(vox|vocals?|voc|acapellas?|chants?|mc|speech|dialogue)\b"),
    ("fx",          r"\b(fx|sfx|risers?|impacts?|sweeps?|noise|downlifters?|uplifters?|whoosh(es)?)\b"),
    ("stab",        r"\b(stabs?)\b"),
    ("chord",       r"\b(chords?)\b"),
    ("synth",       r"\b(synths?|leads?|arps?|keys|piano|rhodes|organs?)\b"),
    ("loop",        r"\b(loops?)\b"),
    ("one-shot",    r"\b(one ?shots?|oneshots?)\b"),
]
TAG_RES = [(tag, re.compile(rx, re.I)) for tag, rx in TAG_RULES]

BPM_RE = re.compile(r"(?<!\d)(\d{2,3}(?:\.\d+)?)\s*bpm", re.I)
KEY_RE = re.compile(
    r"(?:^|[\s_\-\(\[])([A-G][#b]?)\s?(major|minor|maj|min|m)(?=$|[\s_\-\)\]\.])"
)

FIELDS = [
    "id", "include", "status", "duplicate_of", "pack", "rel_path", "title",
    "ext", "bytes", "duration_s", "sample_rate", "channels", "codec",
    "name_bpm", "name_key", "proposed_tags", "tags", "notes", "sha256",
]


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def normalise_text(text: str) -> str:
    return re.sub(r"[_\-\.\(\)\[\]\{\}]+", " ", text)


def extract(zip_path: Path, dest: Path, depth: int = 0) -> list[str]:
    """Extract a zip safely (no path traversal). Extracts nested zips once."""
    warnings: list[str] = []
    dest.mkdir(parents=True, exist_ok=True)
    root = dest.resolve()
    nested: list[Path] = []
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            parts = Path(info.filename).parts
            if "__MACOSX" in parts:
                continue
            base = parts[-1]
            if base.startswith("._") or base.lower() in SKIP_NAMES:
                continue
            target = (dest / info.filename).resolve()
            if root not in target.parents:
                warnings.append(f"skipped unsafe path: {info.filename}")
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, open(target, "wb") as out:
                shutil.copyfileobj(src, out)
            if target.suffix.lower() == ".zip":
                nested.append(target)
    if depth == 0:
        for inner in nested:
            warnings += extract(inner, inner.with_suffix(""), depth + 1)
            inner.unlink()
    return warnings


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


FFPROBE = shutil.which("ffprobe")


def probe(path: Path) -> dict:
    if not FFPROBE:
        return {}
    cmd = [
        FFPROBE, "-v", "error", "-select_streams", "a:0",
        "-show_entries", "format=duration:stream=codec_name,sample_rate,channels",
        "-of", "json", str(path),
    ]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        data = json.loads(r.stdout or "{}")
    except (subprocess.TimeoutExpired, json.JSONDecodeError):
        return {"error": "ffprobe failed"}
    streams = data.get("streams") or []
    if r.returncode != 0 or not streams:
        return {"error": (r.stderr.strip()[:120] or "no audio stream")}
    s, f = streams[0], data.get("format", {})
    dur = f.get("duration")
    return {
        "duration_s": f"{float(dur):.3f}" if dur not in (None, "N/A") else "",
        "sample_rate": s.get("sample_rate", ""),
        "channels": s.get("channels", ""),
        "codec": s.get("codec_name", ""),
    }


def propose_tags(rel_path: Path) -> list[str]:
    text = normalise_text(" ".join(rel_path.parts))
    return [tag for tag, rx in TAG_RES if rx.search(text)]


def name_hints(stem: str) -> tuple[str, str]:
    bpm = BPM_RE.search(stem)
    key = KEY_RE.search(stem.replace("_", " "))
    key_txt = ""
    if key:
        mode = key.group(2)
        key_txt = f"{key.group(1)} {'major' if mode in ('maj', 'major') else 'minor'}"
    return (bpm.group(1) if bpm else ""), key_txt


def load_vocab(path: Path | None) -> set[str] | None:
    if not path:
        return None
    words = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip().lower()
        if line and not line.startswith("#"):
            words.add(line)
    return words


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("zips", nargs="*", type=Path, help="sample-pack zips (defaults to the two Gremino packs)")
    ap.add_argument("--allowed", default=DEFAULT_ALLOWED, help="comma-separated allowed extensions")
    ap.add_argument("--vocab", type=Path, help="text file with one allowed tag per line")
    ap.add_argument("--force", action="store_true", help="re-extract even if already extracted")
    args = ap.parse_args()

    zips = args.zips or DEFAULT_ZIPS
    allowed = {e.strip().lower() if e.strip().startswith(".") else "." + e.strip().lower()
               for e in args.allowed.split(",") if e.strip()}
    vocab = load_vocab(args.vocab)

    missing = [z for z in zips if not z.exists()]
    if missing:
        for z in missing:
            print(f"ERROR: not found: {z}", file=sys.stderr)
        return 1
    if not FFPROBE:
        print("WARNING: ffprobe not found - duration/sample-rate columns will be empty.")

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []
    seen: dict[str, str] = {}
    warnings: list[str] = []

    for z_index, zip_path in enumerate(zips, start=1):
        pack = zip_path.stem
        dest = RAW_DIR / slug(pack)
        if dest.exists() and args.force:
            shutil.rmtree(dest)
        if not dest.exists():
            print(f"Extracting {zip_path.name} -> {dest.relative_to(REPO)}")
            warnings += extract(zip_path, dest)
        else:
            print(f"Using existing extraction: {dest.relative_to(REPO)} (use --force to redo)")

        files = sorted(p for p in dest.rglob("*") if p.is_file())
        for n, path in enumerate(files, start=1):
            rel = path.relative_to(dest)
            ext = path.suffix.lower()
            row = {k: "" for k in FIELDS}
            row.update({
                "id": f"M{z_index}-{n:04d}",
                "pack": pack,
                "rel_path": str(rel),
                "title": re.sub(r"\s+", " ", normalise_text(path.stem)).strip(),
                "ext": ext,
                "bytes": path.stat().st_size,
            })
            notes: list[str] = []

            if ext not in allowed:
                row["status"] = "unsupported"
            else:
                digest = sha256(path)
                row["sha256"] = digest
                if digest in seen:
                    row["status"] = "duplicate"
                    row["duplicate_of"] = seen[digest]
                else:
                    seen[digest] = row["id"]
                    info = probe(path)
                    if "error" in info:
                        row["status"] = "unreadable"
                        notes.append(info["error"])
                    else:
                        row["status"] = "ok"
                        row.update(info)

                bpm, key = name_hints(path.stem)
                row["name_bpm"], row["name_key"] = bpm, key
                tags = propose_tags(rel)
                if vocab is not None:
                    outside = [t for t in tags if t not in vocab]
                    tags = [t for t in tags if t in vocab]
                    if outside:
                        notes.append("not in vocabulary: " + ", ".join(outside))
                row["proposed_tags"] = ";".join(tags)
                row["tags"] = row["proposed_tags"]

            row["include"] = "yes" if row["status"] == "ok" else "no"
            row["notes"] = " | ".join(notes)
            rows.append(row)
            if n % 50 == 0:
                print(f"  {pack}: {n}/{len(files)} files processed")

    manifest = OUT_DIR / "manifest.csv"
    with open(manifest, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)

    ok = [r for r in rows if r["status"] == "ok"]
    status = Counter(r["status"] for r in rows)
    exts = Counter(r["ext"] for r in rows)
    tag_counts = Counter(t for r in ok for t in r["tags"].split(";") if t)
    untagged = sum(1 for r in ok if not r["tags"])
    folders = Counter(
        (r["pack"], "/".join(Path(r["rel_path"]).parts[:-1][:2]) or ".") for r in ok
    )
    durations = sorted(float(r["duration_s"]) for r in ok if r["duration_s"])

    lines = ["# Library inventory", ""]
    lines.append(f"- Files found: {len(rows)}")
    for s in ("ok", "duplicate", "unsupported", "unreadable"):
        lines.append(f"- {s}: {status.get(s, 0)}")
    lines.append(f"- Usable files without a proposed tag: {untagged}")
    lines.append(f"- Usable files with BPM in name: {sum(1 for r in ok if r['name_bpm'])}")
    lines.append(f"- Usable files with key in name: {sum(1 for r in ok if r['name_key'])}")
    if durations:
        mid = durations[len(durations) // 2]
        lines.append(f"- Duration (s): min {durations[0]:.2f}, median {mid:.2f}, max {durations[-1]:.2f}")
    lines += ["", "## Extensions", ""] + [f"- {e or '(none)'}: {c}" for e, c in exts.most_common()]
    lines += ["", "## Proposed tags (usable files)", ""] + [f"- {t}: {c}" for t, c in tag_counts.most_common()]
    lines += ["", "## Folders (usable files)", "", "| Pack | Folder | Files |", "|---|---|---|"]
    lines += [f"| {p} | {d} | {c} |" for (p, d), c in sorted(folders.items())]
    if warnings:
        lines += ["", "## Warnings", ""] + [f"- {w}" for w in warnings]
    inventory = OUT_DIR / "inventory.md"
    inventory.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print()
    print("\n".join(lines[:12]))
    print(f"\nManifest:  {manifest.relative_to(REPO)}")
    print(f"Inventory: {inventory.relative_to(REPO)}")
    print("Next: review the `tags` and `include` columns in the manifest by hand.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
