from pathlib import Path
import os

ROOT = Path.cwd()
OUTPUT = ROOT / "AUDIOSIN_CODEBASE_EXPORT.md"

EXCLUDED_DIRS = {
    ".git", "node_modules", "venv", ".venv", "__pycache__",
    "dist", "build", "dist-ssr", "coverage", ".next",
    ".vite", ".cache", "uploads", "logs"
}
EXCLUDED_FILES = {
    ".env", ".env.local", ".env.development", ".env.production",
    "id_rsa", "id_ed25519"
}
EXCLUDED_SUFFIXES = {
    ".pyc", ".pyo", ".so", ".dll", ".exe", ".bin",
    ".wav", ".mp3", ".flac", ".ogg", ".mp4", ".mov",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf",
    ".zip", ".tar", ".gz", ".sqlite", ".db"
}
MAX_FILE_BYTES = 500_000

def excluded(path: Path) -> bool:
    if any(part in EXCLUDED_DIRS for part in path.parts):
        return True
    if path.name in EXCLUDED_FILES or path.name.startswith(".env."):
        return True
    return path.suffix.lower() in EXCLUDED_SUFFIXES

files = []
for current, dirs, names in os.walk(ROOT):
    current_path = Path(current)
    dirs[:] = sorted(
        name for name in dirs
        if name not in EXCLUDED_DIRS and not excluded(current_path / name)
    )
    for name in sorted(names):
        path = current_path / name
        if path == OUTPUT or excluded(path):
            continue
        try:
            if path.stat().st_size <= MAX_FILE_BYTES:
                files.append(path)
        except OSError:
            pass

files.sort()
def relative(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()

lines = [
    "# AudioSin — Complete Source Code Export",
    "",
    "> Generated from the current repository working tree. Common secrets,",
    "> dependencies, uploads, binaries, build outputs, and Git internals are excluded.",
    "",
    "## File tree",
    "",
    "```text",
    "AudioSin/",
]
for path in files:
    lines.append(f"  {relative(path)}")
lines.extend(["```", "", "## Source files", ""])

language_by_suffix = {
    ".js": "javascript", ".jsx": "jsx", ".ts": "typescript",
    ".tsx": "tsx", ".py": "python", ".json": "json",
    ".yml": "yaml", ".yaml": "yaml", ".prisma": "prisma",
    ".css": "css", ".html": "html", ".md": "markdown",
    ".sh": "bash", ".sql": "sql", ".toml": "toml",
    ".txt": "text"
}

for path in files:
    try:
        source = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue

    language = language_by_suffix.get(path.suffix.lower(), "text")
    if path.name == ".gitignore":
        language = "gitignore"

    lines.extend([
        f"### `{relative(path)}`",
        "",
        f"```{language}",
        source.rstrip(),
        "```",
        ""
    ])

OUTPUT.write_text("\n".join(lines), encoding="utf-8")
print(f"Created: {OUTPUT}")
print(f"Included files: {len(files)}")
print(f"Size: {OUTPUT.stat().st_size:,} bytes")

