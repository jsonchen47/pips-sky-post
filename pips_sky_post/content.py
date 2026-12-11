"""Versioned, offline content and balance shared with the browser preview."""
import json
from pathlib import Path

WEB = Path(__file__).parent / 'web'
PACK = json.loads((WEB / 'content/sky-post.json').read_text(encoding='utf-8'))
if PACK.get('schema') != 1 or len(PACK['levels']) != 4:
    raise ValueError('Unsupported content pack')
for level in PACK['levels']:
    if type(level['reviews']) is not int or not 1 <= level['reviews'] <= 1000 or not 0 <= level['rockets'] <= 5:
        raise ValueError('Invalid level')
for name in [PACK['assets']['pip'], PACK['assets']['territories'], PACK['assets']['encounters'], PACK['assets']['wind'], *PACK['assets']['islands'], *PACK['assets']['cosmetics'].values()]:
    path = (WEB / name).resolve()
    if not path.is_relative_to(WEB.resolve()) or not path.is_file():
        raise ValueError('Content asset is missing or outside the content folder')
BALANCE, LEVELS, RULES_VERSION = PACK['balance'], PACK['levels'], PACK['rules_version']
COSMETICS = {item['key']: item['cost'] for item in PACK['cosmetics']}

# Review events retain the balance they were awarded under.
HISTORICAL_PACKS = {v: json.loads((WEB / f'content/legacy-v{v}.json').read_text(encoding='utf-8')) for v in (4,5,6,7,8,9,10,11,12)}
BALANCES = {**{v: p['balance'] for v,p in HISTORICAL_PACKS.items()}, RULES_VERSION: BALANCE}
LEVELS_BY_VERSION = {**{v: p['levels'] for v,p in HISTORICAL_PACKS.items()}, RULES_VERSION: LEVELS}

BOSSES = PACK['bosses']

BOSSES_BY_VERSION = {**{v:HISTORICAL_PACKS[v]['bosses'] for v in (8,9,10,11,12)}, RULES_VERSION:BOSSES}
