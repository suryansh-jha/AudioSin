#!/usr/bin/env python3
"""
build_import_set.py - turn the library manifest into a reviewed import set
for the existing importer (npm run assets:import).

  map    suggest vocabulary tags from folder names -> tag_review.csv
  (you)  listen, correct tags, add MOOD, set reviewed=y
  stage  validate the review, copy files to one flat folder and
         write import.csv (filename,title,tags) + tagging_summary.md

Run from the repository root:
    python3 scripts/build_import_set.py map
    python3 scripts/build_import_set.py stage
"""
from __future__ import annotations

import argparse
import csv
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BACKEND = REPO / "backend"
LIB = BACKEND / "evaluation" / "library"
MANIFEST = LIB / "manifest.csv"
REVIEW = LIB / "tag_review.csv"
STAGE_DIR = LIB / "raw" / "_import"
IMPORT_CSV = LIB / "import.csv"
SUMMARY = LIB / "tagging_summary.md"

MAX_PER_CATEGORY = 3
CATEGORIES = ("SOUND_SOURCE", "FUNCTIONAL_ROLE", "GENRE_STYLE", "MOOD")
PACK_TAGS = ("GENRE_STYLE:drum_and_bass",)
EXCLUDE = re.compile(r"\bdemo track\b", re.I)
PACK_SUFFIX = re.compile(r"\s*gremino'?s?\s+jungle\s+sample\s*pack(\s+vol\s*2)?\s*", re.I)

# Folder/file keywords -> vocabulary keys (suggestions only).
RULES = (
    (r"\bbeat[a-z]?\b", ("SOUND_SOURCE:drums", "FUNCTIONAL_ROLE:rhythm")),
    (r"\bbass[a-z]\b", ("SOUND_SOURCE:bass", "FUNCTIONAL_ROLE:bassline")),
    (r"\bmultisamples?\b", ("FUNCTIONAL_ROLE:hit",)),
    (r"\bone ?shots?\b", ("FUNCTIONAL_ROLE:hit",)),
    (r"\b(breaks?|breakbeats?|amens?|drum loops?)\b", ("SOUND_SOURCE:drums", "FUNCTIONAL_ROLE:rhythm")),
    (r"\b(kicks?|snares?|hats?|hihats?|claps?|cymbals?)\b", ("SOUND_SOURCE:drums", "FUNCTIONAL_ROLE:hit")),
    (r"\b(percs?|percussion|shakers?|congas?|bongos?)\b", ("SOUND_SOURCE:percussion",)),
    (r"\b(bass|basses|subs?|reese)\b", ("SOUND_SOURCE:bass", "FUNCTIONAL_ROLE:bassline")),
    (r"\b(pianos?|rhodes|rhodesses|vibes|keys|organs?|epiano)\b", ("SOUND_SOURCE:keys",)),
    (r"\b(synths?|leads?|arps?)\b", ("SOUND_SOURCE:synth",)),
    (r"\b(stabs?)\b", ("FUNCTIONAL_ROLE:hit",)),
    (r"\b(chords?)\b", ("FUNCTIONAL_ROLE:chords",)),
    (r"\b(pads?)\b", ("FUNCTIONAL_ROLE:pad",)),
    (r"\b(strings?)\b", ("SOUND_SOURCE:strings",)),
    (r"\b(atmos|atmospheres?|ambien(t|ce)|textures?|drones?)\b", ("FUNCTIONAL_ROLE:texture",)),
    (r"\b(fx|fxs|sfx|impacts?|noise)\b", ("SOUND_SOURCE:fx",)),
    (r"\b(risers?|sweeps?|uplifters?|downlifters?)\b", ("SOUND_SOURCE:fx", "FUNCTIONAL_ROLE:transition")),
    (r"\b(vox|vocals?|voc|acapellas?|chants?)\b", ("SOUND_SOURCE:vocals",)),
)
RULES_RE = tuple((re.compile(rx, re.I), keys) for rx, keys in RULES)

REVIEW_FIELDS = ("id", "include", "reviewed", "rel_path", "duration_s", "tags", "auto_tags", "notes")


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def normalise(text: str) -> str:
    return re.sub(r"[_\-\.\(\)\{\}&/\\]+", " ", text)


def safe(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r'[,"]', " ", text)).strip()


def split_tags(text: str) -> list:
    return [t for t in re.split(r"[\s|,;]+", (text or "").strip()) if t]


def load_vocab() -> set:
    code = "import('./src/config/vocabulary.js').then(m => console.log(Array.from(m.VOCABULARY_KEYS).join('\\n')))"
    r = subprocess.run(["node", "-e", code], cwd=BACKEND, capture_output=True, text=True)
    keys = {line.strip() for line in r.stdout.splitlines() if ":" in line}
    if r.returncode != 0 or not keys:
        sys.exit("ERROR: could not read backend/src/config/vocabulary.js\n" + r.stderr)
    return keys


def clean_title(manifest_row: dict) -> str:
    title = PACK_SUFFIX.sub(" ", manifest_row["title"]).strip() or manifest_row["title"]
    if "vol 2" in manifest_row["pack"].lower():
        title += " (vol 2)"
    return safe(title)[:200]


def cmd_map(force: bool) -> int:
    if REVIEW.exists() and not force:
        sys.exit(f"ERROR: {REVIEW.relative_to(REPO)} already exists and may contain your review. Use --force to overwrite.")
    vocab = load_vocab()
    with open(MANIFEST, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    out = []
    for r in rows:
        if r["status"] != "ok":
            continue
        text = normalise(r["rel_path"])
        tags = []
        for rx, keys in RULES_RE:
            if rx.search(text):
                tags += [k for k in keys if k not in tags]
        tags += [k for k in PACK_TAGS if k not in tags]
        unknown = [k for k in tags if k not in vocab]
        if unknown:
            sys.exit(f"ERROR: rule produced a key not in the vocabulary: {unknown}")

        is_demo = bool(EXCLUDE.search(r["rel_path"]))
        present = {k.split(":")[0] for k in tags}
        missing = [c for c in CATEGORIES if c not in present]
        notes = "demo track (full mix) - excluded" if is_demo else ("add " + ", ".join(missing) if missing else "")
        out.append({
            "id": r["id"],
            "include": "no" if is_demo or r["include"] != "yes" else "yes",
            "reviewed": "",
            "rel_path": r["rel_path"],
            "duration_s": r["duration_s"],
            "tags": " ".join(tags),
            "auto_tags": " ".join(tags),
            "notes": notes,
        })

    with open(REVIEW, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=REVIEW_FIELDS)
        w.writeheader()
        w.writerows(out)

    inc = [o for o in out if o["include"] == "yes"]
    no_source = sum(1 for o in inc if "SOUND_SOURCE:" not in o["tags"])
    no_role = sum(1 for o in inc if "FUNCTIONAL_ROLE:" not in o["tags"])
    print(f"Wrote {REVIEW.relative_to(REPO)}: {len(out)} rows, {len(inc)} included, {len(out) - len(inc)} excluded")
    print(f"Included rows missing SOUND_SOURCE: {no_source}, missing FUNCTIONAL_ROLE: {no_role}, MOOD: all (add by ear)")
    print("Next: review every included row, then set reviewed=y and run: python3 scripts/build_import_set.py stage")
    return 0


def cmd_stage(accept: bool = False) -> int:
    vocab = load_vocab()
    with open(MANIFEST, encoding="utf-8") as f:
        manifest = {r["id"]: r for r in csv.DictReader(f)}
    with open(REVIEW, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))

    errors, warnings, selected = [], [], []
    for r in rows:
        if r.get("include", "").strip().lower() != "yes":
            continue
        rid = r["id"]
        if not accept and r.get("reviewed", "").strip().lower() not in ("y", "yes"):
            errors.append(f"{rid}: not marked reviewed=y")
            continue
        tags = list(dict.fromkeys(split_tags(r["tags"])))
        bad = [t for t in tags if t not in vocab]
        if bad:
            errors.append(f"{rid}: unknown tag(s) {bad}")
        per = Counter(t.split(":")[0] for t in tags)
        over = [c for c, n in per.items() if n > MAX_PER_CATEGORY]
        if over:
            errors.append(f"{rid}: more than {MAX_PER_CATEGORY} tags in {over}")
        if not tags:
            warnings.append(f"{rid}: no tags")
        m = manifest.get(rid)
        if not m:
            errors.append(f"{rid}: not in manifest")
            continue
        src = LIB / "raw" / slug(m["pack"]) / m["rel_path"]
        if not src.exists():
            errors.append(f"{rid}: file missing {src}")
            continue
        selected.append((r, m, src, tags))

    if errors:
        print(f"{len(errors)} problem(s) - nothing staged:")
        for e in errors[:40]:
            print("  " + e)
        return 1

    if STAGE_DIR.exists():
        shutil.rmtree(STAGE_DIR)
    STAGE_DIR.mkdir(parents=True)

    with open(IMPORT_CSV, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["filename", "title", "tags"])
        for r, m, src, tags in selected:
            name = safe(f"{r['id']} {src.name}")
            shutil.copy2(src, STAGE_DIR / name)
            w.writerow([name, clean_title(m), " ".join(tags)])

    # Evidence summary for the thesis
    changed = sum(1 for r, _, _, t in selected if set(t) != set(split_tags(r["auto_tags"])))
    counts = Counter(t for _, _, _, tags in selected for t in tags)
    lines = [
        "# Tagging summary", "",
        f"- Assets staged for import: {len(selected)}",
        ("- Tags: folder-based suggestions accepted without individual review" if accept else f"- Rows changed from the folder-based suggestion during manual review: {changed}"),
    ]
    for c in CATEGORIES:
        n = sum(1 for _, _, _, tags in selected if any(t.startswith(c + ":") for t in tags))
        lines.append(f"- Assets with at least one {c} tag: {n}")
    lines += ["", "| Tag | Assets |", "|---|---|"] + [f"| {t} | {n} |" for t, n in counts.most_common()]
    SUMMARY.write_text("\n".join(lines) + "\n", encoding="utf-8")

    for wmsg in warnings:
        print("WARNING: " + wmsg)
    print("\n".join(lines[:8]))
    print(f"\nStaged {len(selected)} files in {STAGE_DIR.relative_to(REPO)}")
    print(f"Import CSV: {IMPORT_CSV.relative_to(REPO)}")
    print(f"Summary:    {SUMMARY.relative_to(REPO)}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p_map = sub.add_parser("map", help="suggest vocabulary tags and write tag_review.csv")
    p_map.add_argument("--force", action="store_true", help="overwrite an existing tag_review.csv")
    p_stage = sub.add_parser("stage", help="validate the review and build the import folder + CSV")
    p_stage.add_argument("--accept-suggestions", action="store_true", help="stage without per-row review")
    args = ap.parse_args()
    return cmd_map(args.force) if args.cmd == "map" else cmd_stage(args.accept_suggestions)


if __name__ == "__main__":
    sys.exit(main())
