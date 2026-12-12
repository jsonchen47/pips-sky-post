"""Build a deterministic installable archive and a source archive."""
from pathlib import Path
import hashlib
import zipfile

ROOT = Path(__file__).resolve().parent
VERSION = "0.6.10"


def archive(target, files):
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as output:
        for path, name in files:
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 10, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            output.writestr(info, path.read_bytes())


def build(output_directory=None):
    dist = Path(output_directory) if output_directory is not None else ROOT / "dist"
    dist.mkdir(parents=True, exist_ok=True)
    addon = ROOT / "pips_sky_post"
    files = sorted(p for p in addon.rglob("*") if p.is_file()
                   and not any(part in ("__pycache__", "user_files", ".DS_Store") for part in p.parts)
                   and p.suffix != ".pyc")
    package = dist / f"pips-sky-post-{VERSION}.ankiaddon"
    archive(package, [(p, p.relative_to(addon).as_posix()) for p in files] + [(ROOT / 'LICENSE', 'LICENSE')])
    source = sorted(p for p in ROOT.rglob("*") if p.is_file()
                    and not any(part in ("__pycache__", "user_files", "dist", "test-results", ".git", ".DS_Store") for part in p.relative_to(ROOT).parts)
                    and p.suffix != ".pyc")
    archive(dist / f"pips-sky-post-{VERSION}-source.zip", [(p, p.relative_to(ROOT).as_posix()) for p in source])
    (dist / "SHA256SUMS.txt").write_text("".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n" for p in sorted(dist.iterdir()) if p.name in (f"pips-sky-post-{VERSION}.ankiaddon", f"pips-sky-post-{VERSION}-source.zip")))
    return package


if __name__ == "__main__":
    print(build())
