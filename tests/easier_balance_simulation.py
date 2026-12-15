"""Repeatable illustrative single-life play, with bosses disabled to isolate balance."""
from pathlib import Path
import json
import random
import statistics
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pips_sky_post.core import Game,Run,review

rows=[]
for kind,rates in [('review',(.7,.85)),('learning',(.5,.7))]:
    for rate in rates:
        for seconds in (5,12):
            values={}
            for version in (15,16):
                counts=[]
                for seed in range(30):
                    rng=random.Random(seed+80)
                    game=Game(distance=Run(lift=100,phase='flying',dragon_defeated=True,alien_defeated=True))
                    for card in range(300):
                        game,effect=review(game,3 if rng.random()<rate else 1,kind,rules_version=version,glide_seconds=seconds)
                        if game.distance.phase!='flying':break
                    counts.append(card+1)
                values[str(version)]={'mean_cards':round(statistics.mean(counts),1),'median_cards':statistics.median(counts),'cap':300}
            rows.append({'kind':kind,'recall':rate,'seconds':seconds,**values})
path=Path(__file__).resolve().parents[1]/'test-results/easier-balance-v8.json';path.write_text(json.dumps({'seeds':30,'bosses':False,'rows':rows},indent=2)+'\n')
for row in rows:print(row)
assert all(row['16']['mean_cards']>=row['15']['mean_cards'] for row in rows)
