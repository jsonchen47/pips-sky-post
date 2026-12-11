from pips_sky_post.content import RULES_VERSION
from dataclasses import asdict
from pathlib import Path
import json
import random
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pips_sky_post.core import Game, Run, Ledger, card_kind, fresh_run, review, finish_flight
from pips_sky_post.countdown import Countdown
from pips_sky_post import legacy_v1, legacy_v3

# Historical rules are still replayed for installed saves; retain their exact checks.
def historical_game(**kwargs):
    return Game(distance=kwargs.pop('distance',fresh_run('distance',rules_version=7)),journey=kwargs.pop('journey',fresh_run('journey',rules_version=7)),**kwargs)
def historical_review(*args,**kwargs):
    kwargs.setdefault('rules_version',7)
    return review(*args,**kwargs)

class LegacyV7ModeRules(unittest.TestCase):
    def test_pre_rating_categories(self):
        self.assertEqual([card_kind(t) for t in range(4)], ['new','learning','review','learning'])

    def test_recall_parity_and_rewards(self):
        for kind,gain,bonus in [('new',20,20),('learning',15,15),('review',5,10)]:
            game=historical_game();game.distance.lift=50
            outcomes=[historical_review(game,rating,kind)[0] for rating in (2,3,4)]
            self.assertEqual(outcomes[0],outcomes[1]);self.assertEqual(outcomes[1],outcomes[2])
            result=outcomes[0]
            self.assertEqual((result.distance.lift,result.distance.distance,result.seeds),(50+gain,20+bonus,bonus))
            self.assertEqual(game.distance.lift,50)

    def test_all_new_misses_keep_flying(self):
        game=historical_game()
        for _ in range(300):game,_=historical_review(game,1,'new')
        self.assertEqual((game.distance.lift,game.distance.rockets,game.distance.phase),(100,3,'flying'))
        self.assertEqual((game.distance.distance,game.seeds),(6000,0))

    def test_red_miss_cost_and_streak(self):
        game=historical_game();game.distance.streak=7
        for _ in range(19):game,_=historical_review(game,1,'learning')
        self.assertEqual((game.distance.lift,game.distance.streak,game.distance.rockets),(5,7,3))
        game,effect=historical_review(game,1,'learning')
        self.assertEqual((game.distance.lift,game.distance.rockets),(100,2));self.assertTrue(effect['rocket_used'])

    def test_three_rescues_then_final_landing(self):
        game=historical_game()
        for n in range(1,17):
            game,effect=historical_review(game,1,'review')
            if n%4==0 and n<16:
                self.assertEqual(game.distance.rockets,3-n//4)
                self.assertEqual(game.distance.lift,100)
                self.assertTrue(effect['rocket_used'])
        self.assertEqual((game.distance.phase,game.distance.distance,game.best_distance),('finished',320,320))
        self.assertFalse(effect['rocket_used'])
        game,_=historical_review(game,1,'review')
        self.assertEqual((game.distance.reviews,game.distance.distance,game.distance.lift,game.distance.rockets),(1,20,70,3))
        self.assertEqual((game.reviews,game.best_distance,game.distance.run_id),(17,320,2))

    def test_streak_powerups_and_bubble_use(self):
        game=historical_game()
        for _ in range(10):game,_=historical_review(game,3,'review')
        self.assertEqual((game.distance.distance,game.seeds,game.distance.bubble),(400,100,True))
        game,_=historical_review(game,1,'new');self.assertTrue(game.distance.bubble)
        game,_=historical_review(game,1,'learning')
        self.assertEqual((game.distance.lift,game.distance.streak,game.distance.bubble),(150,10,False))
        game,_=historical_review(game,1,'review');self.assertEqual((game.distance.lift,game.distance.streak),(105,0))

    def test_distance_milestone_fires_only_on_crossing(self):
        game=historical_game();game.distance.distance=480
        game,effect=historical_review(game,1,'new')
        self.assertEqual(effect['milestone'],500)
        game,effect=historical_review(game,1,'new')
        self.assertNotIn('milestone',effect)
        game.journey.distance=480
        game,effect=historical_review(game,1,'new','journey')
        self.assertNotIn('milestone',effect)

    def test_finish_is_not_a_historical_review(self):
        game=historical_game();self.assertIsNone(finish_flight(game)[1])
        game,_=historical_review(game,3,'new')
        ended,effect=finish_flight(game)
        self.assertEqual((ended.reviews,ended.seeds,ended.total_distance),(1,20,40))
        self.assertEqual((ended.distance.phase,ended.best_distance),('finished',40))
        self.assertIsNone(finish_flight(ended)[1])
        again,_=historical_review(ended,3,'learning')
        self.assertEqual((again.distance.reviews,again.distance.distance,again.reviews),(1,35,2))

    def test_journey_all_misses_new_cards_advance(self):
        game=historical_game()
        for _ in range(40):game,_=historical_review(game,1,'new','journey')
        self.assertEqual((game.journey.phase,game.completed_stops,game.journey.rockets),('level_clear',1,3))
        game,_=historical_review(game,1,'learning','journey')
        self.assertEqual((game.journey.level,game.journey.rockets,game.journey.reviews,game.journey.lift),(1,2,1,95))

    def test_all_journey_levels_and_replay(self):
        game=historical_game()
        for level,target in enumerate((40,50,60,70)):
            for _ in range(target):game,_=historical_review(game,3,'new','journey')
            self.assertEqual(game.completed_stops,level+1)
            self.assertEqual(game.journey.phase,'journey_clear' if level==3 else 'level_clear')
        self.assertEqual((game.journeys_completed,game.reviews),(1,220))
        game,_=historical_review(game,1,'new','journey')
        self.assertEqual((game.journey.level,game.journey.rockets,game.journey.reviews,game.journeys_completed),(0,3,1,1))

    def test_last_card_wins_before_rescue_or_defeat(self):
        for rockets in (0,1):
            game=historical_game();game.journey=Run(lift=20,rockets=rockets,reviews=69,level=3)
            game,effect=historical_review(game,1,'review','journey')
            self.assertEqual((game.journey.phase,game.journey.rockets,game.journeys_completed),('journey_clear',rockets,1))
            self.assertFalse(effect['rocket_used'])

    def test_journey_defeat_only_restarts_current_level(self):
        game=historical_game(seeds=500,completed_stops=2)
        game.journey=Run(lift=20,rockets=0,level=2,reviews=10,distance=300)
        game,_=historical_review(game,1,'review','journey')
        self.assertEqual(game.journey.phase,'defeat')
        game,_=historical_review(game,3,'review','journey')
        self.assertEqual((game.journey.level,game.journey.rockets,game.journey.reviews),(2,1,1))
        self.assertEqual((game.completed_stops,game.seeds),(2,510))

    def test_mode_progress_is_separate(self):
        game,_=historical_review(historical_game(),1,'review')
        distance=game.distance
        game,_=historical_review(game,3,'new','journey')
        self.assertEqual(game.distance,distance)
        self.assertEqual((game.reviews,game.journey.reviews,game.distance.reviews),(2,1,1))

    def test_timing_changes_the_recall_pressure(self):
        for seconds,low,high in ((3.5,.95,.96),(4.2,.97,.98)):
            for rate in (low,high):
                rng=random.Random(41);game=historical_game();drift=0
                for _ in range(20000):
                    game.distance.lift=100
                    game,_=historical_review(game,3 if rng.random()<rate else 1,'review',glide_seconds=seconds)
                    drift+=game.distance.lift-100
                average=drift/20000
                if rate==low:self.assertLess(average,0)
                else:self.assertGreater(average,0)

    def test_recall_boost_starts_from_the_glided_height(self):
        for seconds,height in ((0,105),(3,102),(5,100),(7,98),(10,95),(20,85)):
            game,effect=historical_review(historical_game(),3,'review',glide_seconds=seconds)
            self.assertEqual(game.distance.lift,height)
            self.assertEqual(effect['rise'],5)
        game,_=historical_review(historical_game(),1,'review',glide_seconds=7)
        self.assertEqual(game.distance.lift,63)

    def test_long_streak_has_no_height_ceiling(self):
        game=historical_game()
        for _ in range(200):game,_=historical_review(game,3,'review',glide_seconds=0)
        self.assertEqual((game.distance.lift,game.distance.peak_lift),(1100,1100))
        before=game.distance.lift;game,_=historical_review(game,1,'review')
        self.assertEqual(game.distance.lift,before-before*.3+5)
        self.assertEqual(game.distance.streak,200)

    def test_new_and_red_cards_have_gentler_timed_falls(self):
        for kind,height in [('new',99),('learning',94)]:
            game,_=historical_review(historical_game(),1,kind,glide_seconds=10)
            self.assertEqual(game.distance.lift,height)
        game=historical_game();game.distance.lift=1
        game,_=historical_review(game,3,'review',glide_seconds=10)
        self.assertEqual((game.distance.lift,game.distance.rockets),(100,2))

    def test_waiting_to_ground_spends_a_rescue_even_when_correct(self):
        game=historical_game()
        for _ in range(200):
            game,effect=historical_review(game,3,'review',glide_seconds=10)
            if game.distance.phase=='finished':break
        self.assertEqual(game.distance.phase,'finished')
        self.assertEqual(game.distance.rockets,0)
        self.assertEqual(game.distance.lift,0)
        self.assertGreater(game.seeds,0)

    def test_invalid_inputs(self):
        for rating,kind,mode in [(True,'new','distance'),(0,'new','distance'),(3,True,'distance'),(3,'new','unknown')]:
            with self.assertRaises(ValueError):historical_review(historical_game(),rating,kind,mode)

class JournalTests(unittest.TestCase):
    def test_review_and_finish_undo_redo(self):
        ledger=Ledger();ledger.commit(1,1,3,'new');ledger.finish();ledger.commit(2,2,3,'review')
        final=ledger.state
        ledger.reconcile([1]);self.assertEqual(ledger.state.distance.phase,'finished')
        ledger.reconcile([]);self.assertEqual(ledger.state,Game())
        ledger.reconcile([1,2]);self.assertEqual(ledger.state,final)
        self.assertIsNone(ledger.commit(2,2,3,'review'))

    def test_mode_stored_with_event(self):
        ledger=Ledger();ledger.commit(1,1,1,'review','distance');ledger.commit(2,2,3,'new','journey')
        ledger.settings['mode']='journey';ledger.reconcile([1]);self.assertEqual(ledger.state.journey.reviews,0)
        ledger.reconcile([1,2]);self.assertEqual(ledger.state.distance.lift,0)

    def test_undo_final_landing_removes_best(self):
        ledger=Ledger();ledger.base.distance=Run(lift=10,rockets=0,distance=600,reviews=20)
        ledger.commit(1,1,1,'review')
        self.assertEqual(ledger.state.best_distance,620)
        ledger.reconcile([]);self.assertEqual(ledger.state.best_distance,0)
        self.assertEqual((ledger.state.distance.lift,ledger.state.distance.rockets),(10,0))
        ledger.reconcile([1]);self.assertEqual(ledger.state.best_distance,620)

    def test_undo_delivery_boundary(self):
        ledger=Ledger()
        for n in range(1,42):ledger.commit(n,n,3,'new','journey')
        self.assertEqual(ledger.state.journey.level,1)
        ledger.reconcile(range(1,40));self.assertEqual((ledger.state.journey.phase,ledger.state.completed_stops),('flying',0))
        ledger.reconcile(range(1,41));self.assertEqual(ledger.state.journey.phase,'level_clear')

    def test_save_reload_and_base_finish(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';ledger=Ledger();ledger.commit(1,1,3,'new');ledger.compact();ledger.finish()
            ledger.settings['mode']='journey';ledger.commit(2,2,1,'learning');ledger.save(path)
            loaded=Ledger.load(path)
            self.assertEqual(loaded.state,ledger.state);self.assertEqual(loaded.settings['mode'],'journey')
            loaded.reconcile([]);self.assertEqual(loaded.state.distance.phase,'finished')
            self.assertEqual(loaded.state.journey.reviews,0)

    def test_profile_separation_and_corrupt_backup(self):
        with tempfile.TemporaryDirectory() as directory:
            first=Path(directory)/'first.json';second=Path(directory)/'second.json'
            ledger=Ledger();ledger.commit(1,1,3,'new');ledger.save(first);Ledger().save(second)
            self.assertEqual(Ledger.load(first).state.seeds,20);self.assertEqual(Ledger.load(second).state.seeds,0)
            first.write_text('{invalid');result=Ledger.load(first);self.assertTrue(result.load_warning)
            self.assertEqual(first.with_suffix('.unreadable.json').read_text(),'{invalid')

    def test_migration_preserves_old_rewards_and_fraction(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';old=legacy_v1.Ledger()
            old.base=legacy_v1.Flight(total_distance=2450,seeds=500,reviews=100)
            old.equipped=['acorn'];old.letters_read=[0,1,2];old.settings['timer']=False
            old.commit(1,1,3,True);old.save(path)
            loaded=Ledger.load(path,resolve_ids=lambda ids:[])
            self.assertEqual((loaded.state.seeds,loaded.state.reviews),(500,100))
            self.assertEqual((loaded.state.completed_stops,loaded.state.journey.level,loaded.state.journey.reviews),(2,2,27))
            self.assertEqual((loaded.state.distance.lift,loaded.state.distance.rockets),(0,2))
            self.assertEqual(loaded.equipped,['acorn']);self.assertEqual(loaded.letters_read,[0,1,2]);self.assertFalse(loaded.settings['timer'])
            self.assertTrue(path.with_suffix('.v1-backup.json').exists())
            loaded.save(path);self.assertEqual(json.loads(path.read_text())['schema'],3)

    def test_v3_save_uses_old_rewards_then_reduces_remaining_rescues(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';old=legacy_v3.Ledger()
            old.base.distance=legacy_v3.Run(lift=65,rockets=4,distance=1234,reviews=50)
            old.base.journey=legacy_v3.Run(lift=40,rockets=2,level=2,reviews=30)
            old.base.seeds=500;old.base.best_distance=1500;old.base.completed_stops=2
            old.equipped=['acorn'];old.letters_read=[0,1,2]
            old.commit(1,1,3,'review');old.save(path)
            loaded=Ledger.load(path,resolve_ids=lambda ids:ids)
            self.assertEqual((loaded.state.distance.lift,loaded.state.distance.distance),(75,1264))
            self.assertEqual((loaded.state.distance.rockets,loaded.state.journey.rockets),(1,0))
            self.assertEqual((loaded.state.seeds,loaded.state.best_distance,loaded.state.completed_stops),(510,1500,2))
            self.assertEqual(loaded.equipped,['acorn']);self.assertEqual(loaded.letters_read,[0,1,2])
            self.assertTrue(path.with_suffix('.v3-backup.json').exists())
            loaded.save(path);self.assertEqual(Ledger.load(path).state,loaded.state)
            effect=loaded.commit(2,2,3,'review')
            self.assertEqual(loaded.state.distance.lift,80)
            self.assertEqual(loaded.events[-1]['rules_version'],RULES_VERSION)
            loaded.reconcile([]);self.assertEqual(loaded.state.distance.lift,75)

    def test_v3_save_reconciles_undone_reviews_before_upgrade(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';old=legacy_v3.Ledger()
            old.base.distance.lift=65;old.commit(1,1,3,'review');old.finish();old.save(path)
            loaded=Ledger.load(path,resolve_ids=lambda ids:[])
            self.assertEqual((loaded.state.distance.lift,loaded.state.distance.phase,loaded.state.best_distance),(65,'flying',0))

    def test_old_and_timed_events_replay_their_original_rewards(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';ledger=Ledger();ledger.base.distance=Run(lift=50)
            ledger.events=[{'type':'review','rules_version':v,'id':i,'cid':i,'rating':3,'card_kind':'review','mode':'distance','active':True,'glide_seconds':5 if v==6 else 0} for i,v in [(1,4),(2,5),(3,6)]]
            ledger.save(path);loaded=Ledger.load(path)
            self.assertEqual(loaded.state.distance.lift,53.504)
            loaded.commit(4,4,3,'review',glide_seconds=4)
            self.assertEqual(loaded.state.distance.lift,54.504)
            loaded.reconcile([1,2,3]);self.assertEqual(loaded.state.distance.lift,53.504)
            loaded.reconcile([1,2,3,4]);loaded.save(path)
            self.assertEqual(Ledger.load(path).state,loaded.state)

    def test_fractional_lift_persists_without_accumulating_roundoff(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';ledger=Ledger();ledger.base.distance=Run(lift=50)
            for n in range(1,101):ledger.events.append({'type':'review','rules_version':5,'id':n,'cid':n,'rating':3,'card_kind':'review','mode':'distance','active':True})
            self.assertEqual(ledger.state.distance.lift,57.5)
            ledger.save(path);loaded=Ledger.load(path);self.assertEqual(loaded.state,ledger.state)
            loaded.reconcile(range(1,91));self.assertEqual(loaded.state.distance.lift,56.75)
            loaded.reconcile(range(1,101));self.assertEqual(loaded.state.distance.lift,57.5)
            raw=json.loads(path.read_text());raw['base']['distance']['lift']=float('nan');path.write_text(json.dumps(raw))
            self.assertTrue(Ledger.load(path).load_warning)

    def test_retime_keeps_elapsed_glide(self):
        clock=Countdown();clock.start(10,0)
        for n in range(1,11):clock.tick(n*.5)
        self.assertEqual(clock.elapsed,5)
        clock.more_time();clock.retime(3,5)
        self.assertEqual(clock.elapsed,5)
        clock.tick(5.5,paused=True);self.assertEqual(clock.elapsed,5)
        clock.tick(6);self.assertEqual(clock.elapsed,5.5)

    def test_high_altitude_and_peak_survive_save_reload_and_undo(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'game.json';ledger=Ledger()
            for n in range(1,201):ledger.commit(n,n,3,'review')
            final=ledger.state;ledger.reconcile(range(1,200));previous=ledger.state;ledger.reconcile(range(1,201))
            ledger.save(path);loaded=Ledger.load(path)
            self.assertGreater(final.distance.lift,1000);self.assertEqual(loaded.state,final)
            loaded.reconcile(range(1,200));self.assertEqual(loaded.state,previous)
            loaded.reconcile(range(1,201));self.assertEqual(loaded.state,ledger.state)

    def test_invalid_glide_cannot_append_an_event(self):
        ledger=Ledger()
        for value in (-1,True,float('nan'),float('inf'),'5'):
            with self.assertRaises(ValueError):ledger.commit(1,1,3,'review',glide_seconds=value)
            self.assertEqual(ledger.events,[])
            self.assertEqual(ledger.state,Game())

    def test_more_time_does_not_rewind_descent(self):
        clock=Countdown();clock.start(10,0)
        for n in range(1,10):clock.tick(n*.5)
        before=clock.progress;clock.more_time();self.assertEqual(clock.progress,before)
        clock.tick(5);self.assertGreater(clock.progress,before)
        frozen=clock.progress;clock.tick(5.5,paused=True);self.assertEqual(clock.progress,frozen)

if __name__=='__main__':unittest.main()
