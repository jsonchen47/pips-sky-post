from dataclasses import asdict
import json
from pathlib import Path
import random
import subprocess
import sys
import unittest
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from pips_sky_post.core import Game,review,finish_flight,restart_flight

class PreviewParity(unittest.TestCase):
 def test_preview_and_python_match_across_both_modes(self):
  r=random.Random(20261210);events=[]
  events += [dict(type='review',rating=1,card_kind='review',mode='distance') for _ in range(31)]
  events += [dict(type='review',rating=1,card_kind='new',mode='journey') for _ in range(221)]
  for n in range(400):
   if n%17==0:events.append(dict(type='finish'))
   events.append(dict(type='review',rating=r.choice((1,1,2,3,4)),card_kind=r.choice(('new','learning','review','overdue')),mode=r.choice(('distance','journey'))))
  for e in events:
   if e['type']=='review':
    e['glide_seconds']=r.choice((0,3,4.5,6,7,10,20,.001,.007,3.141,9.999))
    e['timed']=r.choice((True,False))
  events += [dict(type='restart',mode='distance')]
  events += [dict(type='review',rating=3,card_kind='review',mode='distance',glide_seconds=0) for _ in range(500)]
  events += [dict(type='restart',mode='journey')]
  events += [dict(type='review',rating=3,card_kind='new',mode='journey',glide_seconds=5) for _ in range(220)]
  events += [dict(type='restart',mode='distance')]
  events += [dict(type='review',rating=3,card_kind='review',mode='distance',glide_seconds=0) for _ in range(41)]
  events += [dict(type='review',rating=rating,card_kind=kind,mode='distance',glide_seconds=0) for rating,kind in [(3,'learning'),(3,'learning'),(1,'new'),(3,'review'),(3,'learning'),(3,'new'),(3,'learning'),(3,'learning'),(3,'learning'),(3,'new')]]
  expected=[];game=Game()
  for event in events:
   game,effect=restart_flight(game,event['mode']) if event['type']=='restart' else finish_flight(game) if event['type']=='finish' else review(game,event['rating'],event['card_kind'],event['mode'],glide_seconds=event['glide_seconds'],timed=event.get('timed',True))
   expected.append(dict(game=asdict(game),effect=effect))
  proc=subprocess.run(['node','tests/rules_parity.mjs'],input=json.dumps(events),text=True,capture_output=True,cwd=ROOT,check=True)
  actual=json.loads(proc.stdout)
  self.assertEqual(len(expected),len(actual))
  for index,(a,b) in enumerate(zip(actual,expected)):
   self.assertEqual(a,b,f'Rule mismatch after event {index}: {events[index]}')
