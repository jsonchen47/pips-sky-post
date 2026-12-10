"""Pip's Sky Post — local Anki desktop add-on."""
import sys

if "aqt" in sys.modules:
    from .integration import install
    install()
