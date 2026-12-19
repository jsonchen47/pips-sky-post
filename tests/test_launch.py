from pips_sky_post.content import RULES_VERSION
"""Current rules: harder card mix, launch gates, encounters and replay boundaries."""
from dataclasses import asdict
from pathlib import Path
import tempfile
import unittest
from pips_sky_post.core import Game as SavedGame, Run, Ledger, fresh_run,review,project_flight,restart_flight,finish_flight

# Frozen rules-14 regression coverage. Current behavior is in test_flight_course.py.
from functools import partial
review = partial(review, rules_version=14)

def Game(**kwargs):
    return SavedGame(distance=kwargs.pop('distance', fresh_run('distance', rules_version=14)), journey=kwargs.pop('journey', fresh_run('journey', rules_version=14)), **kwargs)

project_flight = partial(project_flight, rules_version=14)


class CurrentFlight(unittest.TestCase):
 def test_initial_misses_wait_then_launch_once(self):
  g=Game()
  for _ in range(40):g,e=review(g,1,'new',glide_seconds=10)
  self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets,g.distance.distance),('ready',0,2,0))
  g,e=review(g,3,'new',glide_seconds=10)
  self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets,g.distance.distance),('flying',100,2,40))
  self.assertTrue(e['first_launch']);self.assertFalse(e['rocket_used'])
 def test_current_boosts_from_visible_height(self):
  for kind,boost in [('review',5),('learning',6),('new',5)]:
   for seconds in (0,3,5,7,10,20):
    g,e=review(Game(distance=Run()),3,kind,glide_seconds=seconds)
    self.assertAlmostEqual(g.distance.lift,100-seconds*(.05 if kind=='new' else 1)+boost)
    self.assertEqual(e['rise'],boost)
 def test_hard_good_easy_identical(self):
  for kind in ('new','learning','review'):
   results=[review(Game(distance=Run()),r,kind,glide_seconds=5)[0] for r in (2,3,4)]
   self.assertEqual(results[0],results[1]);self.assertEqual(results[1],results[2])
 def test_harder_new_red_misses(self):
  for kind,penalty in [('new',0),('learning',20),('review',30)]:
   g,e=review(Game(distance=Run(streak=7)),1,kind,glide_seconds=10)
   self.assertEqual(g.distance.lift,(99.5 if kind=='new' else 90)-penalty)
   self.assertEqual(g.distance.streak,0 if kind=='review' else 7)
 def test_high_altitude_miss_scaling(self):
  for kind,penalty in [('new',0),('learning',200),('review',300)]:
   self.assertEqual(project_flight(Run(lift=1000),kind)['miss_penalty'],penalty)
 def test_landing_does_not_spend_until_recall(self):
  g,e=review(Game(distance=Run(lift=10)),1,'review')
  self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets),('grounded',0,2));self.assertFalse(e['rocket_used'])
  for _ in range(10):g,e=review(g,1,'review',glide_seconds=120)
  self.assertEqual((g.distance.phase,g.distance.rockets),('grounded',2))
  g,e=review(g,3,'review',glide_seconds=10)
  self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets),('flying',100,1));self.assertTrue(e['rocket_used'])
 def test_correct_at_floor_uses_rescue(self):
  for rockets,phase in [(1,'flying'),(0,'finished')]:
   g,e=review(Game(distance=Run(lift=5,rockets=rockets)),3,'new',glide_seconds=120)
   self.assertEqual((g.distance.phase,g.distance.rockets),(phase,0));self.assertEqual(e['rocket_used'],bool(rockets))
 def test_two_rockets_three_lives_then_loss(self):
  g=review(Game(),3,'review')[0]
  for n in range(2):
   g.distance.lift=1;g,e=review(g,1,'review');self.assertEqual(g.distance.phase,'grounded')
   g,e=review(g,3,'review');self.assertEqual(g.distance.rockets,1-n)
  g.distance.lift=1;g,e=review(g,1,'review');self.assertEqual(g.distance.phase,'finished')
  g,e=review(g,1,'new');self.assertEqual(g.distance.phase,'finished')
  g,e=review(g,3,'new');self.assertEqual((g.distance.phase,g.distance.rockets),('ready',2))
  g,e=review(g,3,'new');self.assertEqual(g.distance.phase,'flying')
 def test_last_delivery_precedes_landing(self):
  for rockets in (0,1):
   g,e=review(Game(journey=Run(lift=1,reviews=69,level=3,rockets=rockets)),1,'review','journey')
   self.assertEqual((g.journey.phase,g.journey.rockets,g.completed_stops),('journey_clear',rockets,4))
 def test_mode_independence_and_all_deliveries(self):
  g=Game();distance=g.distance
  for level,count in enumerate((40,50,60,70)):
   for _ in range(count):g,e=review(g,3,'new','journey',glide_seconds=5)
   self.assertEqual(g.completed_stops,level+1)
  self.assertEqual(g.distance,distance);self.assertEqual(g.journeys_completed,1)
 def test_restart_banks_best_keeps_collections(self):
  g=Game(seeds=500,completed_stops=3,dragon_wins=2,alien_wins=1,distance=Run(distance=1400,boss='dragon',boss_hits=2))
  g,e=restart_flight(g,'distance')
  self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets,g.distance.boss),('ready',0,0,''))
  self.assertEqual((g.seeds,g.completed_stops,g.dragon_wins,g.alien_wins,g.best_distance),(500,3,2,1,1400))
 def test_dragon_and_alien_thresholds_and_priority(self):
  for height,distance,boss in [(100,7970,'dragon'),(295,0,'alien'),(295,7970,'alien')]:
   g,e=review(Game(distance=Run(lift=height,distance=distance)),3,'review')
   self.assertEqual(g.distance.boss,boss);self.assertEqual(e['boss_event'],'appeared');self.assertEqual(g.distance.boss_combo,0)
 def test_ten_consecutive_recalls_three_hits(self):
  for boss in ('dragon','alien'):
   g=Game(distance=Run(boss=boss))
   for n in range(30):
    g,e=review(g,3,'review')
    if n<29:self.assertEqual(g.distance.boss_hits,(n+1)//10)
   self.assertEqual(g.distance.boss,'');self.assertEqual(getattr(g,boss+'_wins'),1);self.assertTrue(getattr(g.distance,boss+'_defeated'))
   self.assertEqual(e['boss_event'],'victory')
 def test_miss_resets_combo_keeps_hits_and_scaled_attack(self):
  for kind,penalty in [('new',0),('learning',37.5),('review',50)]:
   g,e=review(Game(distance=Run(boss='dragon',boss_combo=9,boss_hits=2)),1,kind)
   self.assertEqual((g.distance.boss_combo,g.distance.boss_hits,g.distance.lift),(0,2,100-penalty))
 def test_bubble_only_cushions_attack(self):
  g,e=review(Game(distance=Run(boss='alien',bubble=True,boss_combo=9,streak=20)),1,'review')
  self.assertEqual((g.distance.lift,g.distance.streak,g.distance.boss_combo),(55,20,0))
 def test_boss_carries_across_journey_leg(self):
  g=Game(journey=Run(boss='dragon',boss_hits=1,boss_combo=7,level=0,reviews=39))
  g,e=review(g,3,'review','journey');g,e=review(g,3,'review','journey')
  self.assertEqual(g.journey.phase,'ready');g,e=review(g,3,'review','journey')
  self.assertEqual((g.journey.level,g.journey.boss,g.journey.boss_hits,g.journey.boss_combo),(1,'dragon',1,9))
 def test_grounded_boss_cannot_spend_rockets_on_miss(self):
  g,e=review(Game(distance=Run(lift=1,boss='dragon',boss_hits=2,boss_combo=9)),1,'review')
  for _ in range(8):g,e=review(g,1,'new')
  self.assertEqual((g.distance.phase,g.distance.rockets,g.distance.boss_hits,g.distance.boss_combo),('grounded',2,2,0))
 def test_unlimited_height_and_boss_wins_once(self):
  g=Game()
  for _ in range(500):g,e=review(g,3,'review')
  self.assertGreaterEqual(g.distance.lift,2595);self.assertEqual((g.dragon_wins,g.alien_wins),(1,1))
 def test_journal_restart_boss_save_and_undo(self):
  ledger=Ledger();ledger.base.distance=Run(boss='dragon',boss_hits=2,boss_combo=9)
  ledger.commit(1,1,3,'review');won=ledger.state
  self.assertEqual(won.dragon_wins,1);self.assertIsNone(ledger.commit(1,1,3,'review'))
  ledger.reconcile([]);self.assertEqual(ledger.state.dragon_wins,0)
  ledger.reconcile([1]);self.assertEqual(ledger.state,won)
  ledger.restart();ledger.commit(2,2,3,'new');final=ledger.state
  ledger.reconcile([1]);self.assertEqual(ledger.state.distance.phase,'ready')
  ledger.reconcile([1,2]);self.assertEqual(ledger.state,final)
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'profile.json';ledger.save(p);loaded=Ledger.load(p)
   self.assertEqual(loaded.state,final);self.assertEqual(loaded.events[-1]['rules_version'],RULES_VERSION)
 def test_finish_grounded(self):
  g,e=finish_flight(Game(distance=Run(phase='grounded',lift=0,reviews=10,distance=300)))
  self.assertEqual(g.distance.phase,'finished');self.assertTrue(e['finished'])

class SingleLifeRelease(unittest.TestCase):
 def test_all_fresh_flights_have_one_life(self):
  from pips_sky_post.core import fresh_run
  self.assertEqual(fresh_run('distance').rockets,0)
  self.assertEqual([fresh_run('journey',n).rockets for n in range(4)],[0,0,0,0])
 def test_old_ready_flight_removes_rescues_without_losing_collections(self):
  with tempfile.TemporaryDirectory() as directory:
   p=Path(directory)/'old.json';old=Ledger(rules_version=8);old.base.seeds=500;old.base.dragon_wins=2;old.save(p)
   current=Ledger.load(p)
   self.assertEqual((current.state.distance.rockets,current.state.journey.rockets),(0,0))
   self.assertEqual((current.state.seeds,current.state.dragon_wins),(500,2))
 def test_upgrade_never_refills_used_rockets(self):
  with tempfile.TemporaryDirectory() as directory:
   for remaining in (0,1,2):
    p=Path(directory)/f'{remaining}.json';old=Ledger(rules_version=8);old.base.distance=Run(rockets=remaining);old.save(p)
    current=Ledger.load(p);self.assertEqual(current.state.distance.rockets,0)
    current.save(p);self.assertEqual(Ledger.load(p).state,current.state)
 def test_old_grounded_flight_shows_score_on_recall(self):
  with tempfile.TemporaryDirectory() as directory:
   p=Path(directory)/'old.json';old=Ledger(rules_version=8);old.base.distance=Run(phase='grounded',lift=0,rockets=1);old.save(p)
   current=Ledger.load(p);current.commit(1,1,3,'review')
   self.assertEqual((current.state.distance.phase,current.state.distance.lift,current.state.distance.rockets),('finished',0,0))
 def test_mixed_rule_replay_and_undo_preserve_new_budget(self):
  with tempfile.TemporaryDirectory() as directory:
   p=Path(directory)/'old.json';old=Ledger(rules_version=8);old.commit(1,1,3,'new');old.restart();old.commit(2,2,3,'new');old.save(p)
   current=Ledger.load(p);before=current.state
   current.commit(3,3,1,'review',glide_seconds=200);current.commit(4,4,3,'review');after=current.state
   self.assertEqual(after.distance.rockets,0)
   current.reconcile([1,2]);self.assertEqual(current.state,before)
   current.reconcile([1,2,3,4]);self.assertEqual(current.state,after)
   current.save(p);self.assertEqual(Ledger.load(p).state,after)
 def test_previous_restarts_keep_their_versioned_budget(self):
  from pips_sky_post.core import fresh_run
  self.assertEqual(fresh_run('journey',rules_version=8).rockets,3)
  g,e=restart_flight(Game(),'distance',rules_version=8)
  self.assertEqual(g.distance.rockets,3)

class PracticeBalance(unittest.TestCase):
 def test_ninety_percent_new_misses_balances_at_ten_seconds(self):
  g=review(Game(),3,'new')[0]
  for _ in range(20):
   for rating in [1]*9+[3]:g,e=review(g,rating,'new',glide_seconds=10)
  self.assertGreaterEqual(g.distance.lift,100);self.assertEqual((g.distance.rockets,g.distance.phase),(2,'flying'))
 def test_ninety_five_percent_new_misses_remain_playable(self):
  g=review(Game(),3,'new')[0]
  for _ in range(10):
   for rating in [1]*19+[3]:g,e=review(g,rating,'new',glide_seconds=10)
  self.assertEqual((g.distance.lift,g.distance.rockets,g.distance.phase),(50,2,'flying'))
 def test_new_miss_keeps_bubble_and_has_no_boss_penalty(self):
  run=Run(lift=1000,boss='dragon',boss_combo=8,bubble=True,streak=10)
  g,e=review(Game(distance=run),1,'new',glide_seconds=10)
  self.assertEqual((g.distance.lift,g.distance.bubble,g.distance.boss_combo,g.distance.streak),(999.5,True,0,10))
  self.assertEqual(e['message'],'New-card shield · combo reset')
 def test_rules_eight_new_launch_and_attack_keep_original_balance(self):
  from pips_sky_post.core import fresh_run
  g=Game(distance=fresh_run('distance',rules_version=8))
  g,e=review(g,3,'new',rules_version=8)
  self.assertEqual(g.distance.lift,100)
  g.distance.boss='dragon';g,e=review(g,1,'new',rules_version=8)
  self.assertEqual(g.distance.lift,75)

class LowerSpaceThreshold(unittest.TestCase):
 def test_alien_requires_actual_three_thousand_metres(self):
  for lift,seconds,expected in [(294,0,''),(295,.001,''),(295,0,'alien')]:
   g,e=review(Game(distance=Run(lift=lift)),3,'review',glide_seconds=seconds)
   self.assertEqual(g.distance.boss,expected)
 def test_prior_rules_keep_their_ten_thousand_metre_encounter(self):
  for version in (8,9):
   g,e=review(Game(distance=Run(lift=295)),3,'review',rules_version=version)
   self.assertEqual(g.distance.boss,'')
   g,e=review(Game(distance=Run(lift=995)),3,'review',rules_version=version)
   self.assertEqual(g.distance.boss,'alien')
 def test_existing_flight_and_rewards_survive_upgrade(self):
  with tempfile.TemporaryDirectory() as directory:
   p=Path(directory)/'prior.json';old=Ledger(rules_version=9);old.base.distance=Run(lift=350,peak_lift=350,distance=4000);old.base.seeds=2000;old.save(p)
   current=Ledger.load(p);expected=old.state;expected.distance.rockets=expected.journey.rockets=0;self.assertEqual(current.state,expected)
   current.commit(1,1,3,'review');self.assertEqual(current.state.distance.boss,'alien');self.assertEqual(current.state.seeds,2010)
   current.reconcile([]);self.assertEqual(current.state,expected)
 def test_active_encounter_is_not_replaced_on_upgrade(self):
  g,e=review(Game(distance=Run(lift=400,boss='dragon',boss_hits=1,boss_combo=5)),3,'review')
  self.assertEqual((g.distance.boss,g.distance.boss_hits,g.distance.boss_combo),('dragon',1,6))

 def test_current_new_card_practice_over_200_attempts(self):
  g, _ = review(SavedGame(), 3, 'new', rules_version=RULES_VERSION)
  for _ in range(10):
   for rating in [1]*19+[3]:
    g, _ = review(g, rating, 'new', rules_version=RULES_VERSION, glide_seconds=10)
  self.assertEqual(g.distance.phase, 'flying')
  self.assertGreater(g.distance.lift, 30)

class CurrentSingleLife(unittest.TestCase):
 def test_version_16_save_replays_then_applies_single_life(self):
  with tempfile.TemporaryDirectory() as directory:
   path = Path(directory) / 'profile.json'
   legacy = Ledger(rules_version=16)
   legacy.commit(1, 11, 3, 'review', glide_seconds=5)
   legacy.commit(2, 12, 3, 'new', glide_seconds=5)
   old = legacy.state
   legacy.save(path)
   current = Ledger.load(path)
   old.distance.rockets = old.journey.rockets = 0
   self.assertEqual(current.state, old)
   current.commit(3, 13, 3, 'review', glide_seconds=5)
   after = current.state
   current.reconcile([1, 2])
   self.assertEqual(current.state, old)
   current.reconcile([1, 2, 3])
   self.assertEqual(current.state, after)
   current.save(path)
   self.assertEqual(Ledger.load(path).state, after)

 def test_landing_score_launch_and_final_delivery(self):
  for mode in ('distance','journey'):
   g = SavedGame()
   run = getattr(g, mode)
   run.phase, run.lift, run.distance, run.reviews = 'flying', 10, 500, 10
   ended,e = review(g,1,'review',mode,rules_version=RULES_VERSION)
   self.assertEqual(getattr(ended,mode).phase,'landed')
   self.assertEqual(getattr(ended,mode).rockets,0)
   self.assertFalse(e['rocket_used'])
   score,_=review(ended,3,'review',mode,rules_version=RULES_VERSION)
   self.assertIn(getattr(score,mode).phase,('finished','defeat'))
   ready,_=review(score,3,'review',mode,rules_version=RULES_VERSION)
   launched,_=review(ready,3,'review',mode,rules_version=RULES_VERSION)
   self.assertEqual((getattr(launched,mode).phase,getattr(launched,mode).rockets),('flying',0))
  g=SavedGame(journey=Run(lift=1,rockets=0,level=3,reviews=69))
  g,e=review(g,1,'review','journey',rules_version=RULES_VERSION)
  self.assertEqual(g.journey.phase,'journey_clear')
