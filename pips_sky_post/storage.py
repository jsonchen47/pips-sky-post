"""Move a profile's manual-install save into its new AnkiWeb package once."""
from pathlib import Path
import shutil


def profile_save(root: Path, key: str) -> Path:
    destination = root / 'user_files' / 'profiles' / f'{key}.json'
    previous = root.parent / 'pips_sky_post' / 'user_files' / 'profiles' / f'{key}.json'
    if destination != previous and not destination.exists() and previous.is_file():
        destination.parent.mkdir(parents=True, exist_ok=True)
        # Keep the original intact, and never replace an existing destination.
        with previous.open('rb') as source, destination.open('xb') as target:
            shutil.copyfileobj(source, target)
    return destination
