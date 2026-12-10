"""Frozen version-0.3 balance, used only to migrate existing saves."""
import json
from pathlib import Path
PACK = json.loads((Path(__file__).parent / 'web/content/legacy-v3.json').read_text())
BALANCE, LEVELS, RULES_VERSION = PACK['balance'], PACK['levels'], PACK['rules_version']
COSMETICS = {item['key']: item['cost'] for item in PACK['cosmetics']}
