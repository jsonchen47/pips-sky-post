"""Seeded timed play with production rules; no cards or collection needed."""
from pathlib import Path
import json,random,statistics,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pips_sky_post.core import Game,fresh_run,review
from pips_sky_post.content import LEVELS,RULES_VERSION
SCENARIOS=[('New, all missed, 10 s','new',0,False,10),('New, 10%, 10 s','new',.1,False,10),('New, 5%, 10 s','new',.05,False,10),('New, 70%, 5 s','new',.7,False,5),('Red, 30%, 10 s','learning',.3,False,10),('Red, 50%, 10 s','learning',.5,False,10)]
SCENARIOS += [(f'Regular, {p:g}%, {t} s','review',p/100,False,t) for p,t in [(90,3.5),(95,3.5),(96,3.5),(95,4.2),(97,4.2),(98,4.2),(99,4.2),(100,5),(100,10)]]
SCENARIOS += [('Regular, 98%, clustered, 4.2 s','review',.98,True,4.2),('Regular, 95%, untimed','review',.95,False,0)]
TRIALS=100

def answers(rng,p,clustered,count):
 missed=rng.random()>=p
 for _ in range(count):
  if clustered:missed=rng.random()<(.75 if missed else (1-p)*.25/p)
  else:missed=rng.random()>=p
  yield 1 if missed else 3

report={'seed':310,'trials_per_scenario':TRIALS,'distance_horizon':200,'rules_version':RULES_VERSION,'scenarios':[]}
for i,(name,kind,p,clustered,seconds) in enumerate(SCENARIOS):
 rng=random.Random(310+i);row={'name':name,'glide_seconds':seconds,'distance':{},'journey':[]};distances=[];rescues=[];heights=[];ended=recalls=count=0
 for _ in range(TRIALS):
  g,used=Game(),0
  for rating in answers(rng,p,clustered,200):
   g,e=review(g,rating,kind,glide_seconds=seconds);used+=e['rocket_used'];recalls+=rating!=1;count+=1
   if g.distance.phase=='finished':ended+=1;break
  distances.append(g.distance.distance);rescues.append(used);heights.append(g.distance.lift*10)
 row['distance']={'observed_recall_percent':round(100*recalls/count,1),'ended_by_200_cards_percent':ended*100/TRIALS,'mean_rescues':round(statistics.mean(rescues),2),'mean_metres_at_stop':round(statistics.mean(distances)),'mean_height_metres':round(statistics.mean(heights))}
 for level,d in enumerate(LEVELS):
  clear=0;used=[]
  for _ in range(TRIALS):
   g=Game(journey=fresh_run('journey',level));rockets=0
   for rating in answers(rng,p,clustered,d['reviews']):
    g,e=review(g,rating,kind,'journey',glide_seconds=seconds);rockets+=e['rocket_used']
    if g.journey.phase in ('defeat','level_clear','journey_clear'):break
   clear+=g.journey.phase in ('level_clear','journey_clear');used.append(rockets)
  row['journey'].append({'level':d['name'],'first_attempt_clear_percent':clear*100/TRIALS,'mean_rescues':round(statistics.mean(used),2)})
 report['scenarios'].append(row);print(name,row['distance'],[v['first_attempt_clear_percent'] for v in row['journey']],flush=True)
Path('test-results/balance-simulation.json').write_text(json.dumps(report,indent=2)+'\n')
