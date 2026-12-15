"""Physical pickup, buff, cosmetic and launchpad regression checks."""
from dataclasses import asdict
from pathlib import Path
import json
import tempfile
import unittest
from pips_sky_post.core import Game, Run, Ledger, review, load_game, project_flight, finish_flight, restart_flight
from pips_sky_post.content import equipment

# Frozen rules-14 regression coverage. Current behavior is in test_flight_course.py.
from functools import partial
review = partial(review, rules_version=14)
project_flight = partial(project_flight, rules_version=14)


class PhysicalPickups(unittest.TestCase):
    def flight(self, item='lantern', height=1025, distance=15, **values):
        return Game(distance=Run(pickup_kind=item, pickup_height=height,
                                 pickup_distance=distance, pickup_index=1, **values))

    def test_recall_and_miss_can_collect_at_their_crossing_height(self):
        for rating,height in ((3,1025),(1,775)):
            game,e=review(self.flight(height=height),rating,'review')
            self.assertEqual(e['pickup_event'],'collected')
            self.assertEqual(game.distance.warmth,2)

    def test_exact_twelve_metre_boundary_and_outside(self):
        for difference,caught in ((12,True),(-12,True),(12.001,False),(-12.001,False)):
            game,e=review(self.flight(height=1025+difference),3,'review')
            self.assertEqual(e['pickup_event'],'collected' if caught else 'missed')

    def test_height_not_only_speed_determines_collection(self):
        _,early=review(self.flight(),3,'review',glide_seconds=0)
        _,late=review(self.flight(),3,'review',glide_seconds=5)
        self.assertEqual((early['pickup_event'],late['pickup_event']),('collected','missed'))

    def test_no_collection_before_crossing_and_three_card_expiry(self):
        g=self.flight(distance=10000)
        for _ in range(2):
            g,e=review(g,1,'new');self.assertNotIn('pickup_event',e)
        g,e=review(g,1,'new');self.assertEqual(e['pickup_event'],'missed')
        self.assertFalse(g.distance.pickup_kind)

    def test_large_wind_sweep_cannot_skip_collision(self):
        g=self.flight(height=1023.077,distance=60,gust_streak=4)
        g,e=review(g,3,'review')
        self.assertEqual((e['gust_event'],e['pickup_event']),('collected','collected'))

    def test_fan_can_save_miss_landing_without_spending_rocket(self):
        g,e=review(self.flight('fan',25,lift=10),1,'review')
        self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets),('flying',5,2))
        self.assertEqual(e['fan_rise'],5)

    def test_fan_cannot_extend_its_own_reach_or_save_glide_grounding(self):
        g,e=review(self.flight('fan',1060),3,'review')
        self.assertEqual((e['pickup_event'],g.distance.lift),('missed',105))
        g,e=review(self.flight('fan',25,lift=1),3,'review',glide_seconds=2)
        self.assertEqual(e['pickup_event'],'missed');self.assertEqual(g.distance.rockets,1)

    def test_cadence_includes_misses_and_rare_sequence(self):
        g=Game(distance=Run(lift=10000));seen=[]
        for n in range(48):
            # Keep the cadence test independent from collision and fan effects.
            g.distance.pickup_kind=''
            g,e=review(g,1,'new')
            if 'pickup_spawned' in e:seen.append(e['pickup_spawned'])
        self.assertEqual(seen,['lantern','lantern','fan']*3+['lantern','lantern','shield'])

    def test_existing_full_shield_substitutes_fan(self):
        g=Game(distance=Run(pickup_cards=3,pickup_index=11,full_shield=True))
        g,e=review(g,1,'new');self.assertEqual(e['pickup_spawned'],'fan')

    def test_new_cards_spawn_above_and_comeback_lower_is_gentler(self):
        for kind,offset in (('new',30),('overdue',-30),('review',-60)):
            g,e=review(Game(distance=Run(pickup_cards=3,pickup_index=1)),3,kind)
            self.assertEqual(g.distance.pickup_height,g.distance.lift*10+offset)

    def test_waiting_does_not_collect_or_consume_rewards(self):
        g=self.flight();before=asdict(g)
        project_flight(g.distance,'review',8)
        self.assertEqual(asdict(g),before)

class WarmthAndShields(unittest.TestCase):
    def test_warmth_boost_damage_and_two_card_expiry(self):
        g=Game(distance=Run(warmth=2))
        g,e=review(g,3,'review',glide_seconds=5)
        self.assertEqual((g.distance.lift,g.distance.warmth,e['rise']),(100.5,1,5.5))
        g,e=review(g,1,'review')
        self.assertEqual((g.distance.lift,g.distance.warmth),(73.365,0))
        self.assertEqual(project_flight(Run(warmth=2),'review',5)['fall'],5)

    def test_lantern_refreshes_without_stacking_or_affecting_collection_card(self):
        g=Game(distance=Run(warmth=1,pickup_kind='lantern',pickup_distance=15,pickup_height=1027.5,pickup_index=1))
        g,e=review(g,3,'review');self.assertEqual((g.distance.lift,g.distance.warmth),(105.5,2))

    def test_full_shield_blocks_boss_but_keeps_bubble_and_resets_combo(self):
        g=Game(distance=Run(full_shield=True,bubble=True,boss='dragon',boss_combo=9,streak=7))
        g,e=review(g,1,'review',glide_seconds=5)
        self.assertEqual((g.distance.lift,g.distance.streak,g.distance.boss_combo),(95,7,0))
        self.assertTrue(g.distance.bubble);self.assertFalse(g.distance.full_shield)
        self.assertTrue(e['shield_used'])

    def test_zero_penalty_new_card_does_not_consume_full_shield(self):
        g,e=review(Game(distance=Run(full_shield=True)),1,'new')
        self.assertTrue(g.distance.full_shield)

    def test_collected_shield_protects_subsequent_card(self):
        g=Game(distance=Run(pickup_kind='shield',pickup_height=775,pickup_distance=15,pickup_index=1))
        g,e=review(g,1,'review');self.assertEqual(g.distance.lift,70);self.assertTrue(g.distance.full_shield)
        g,e=review(g,1,'review');self.assertEqual(g.distance.lift,70);self.assertFalse(g.distance.full_shield)

    def test_save_undo_redo_dedup_and_mode_isolation(self):
        ledger=Ledger();ledger.base.distance=Run(pickup_kind='lantern',pickup_height=1025,pickup_distance=15,pickup_index=1)
        before=ledger.state;ledger.commit(1,1,3,'review');after=ledger.state
        self.assertIsNone(ledger.commit(1,1,3,'review'));self.assertEqual(after.journey,before.journey)
        ledger.reconcile([]);self.assertEqual(ledger.state,before)
        ledger.reconcile([1]);self.assertEqual(ledger.state,after)
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'profile.json';ledger.save(path);self.assertEqual(Ledger.load(path).state,after)

    def test_old_version_ignores_new_powerups(self):
        g,e=review(Game(distance=Run(warmth=2,full_shield=True)),1,'review',rules_version=13)
        self.assertEqual(g.distance.lift,70)

    def test_journey_carries_buffs_and_cadence_but_not_pending_offer(self):
        g=Game(journey=Run(reviews=39,warmth=2,full_shield=True,pickup_cards=2,pickup_index=5,pickup_kind='fan',pickup_distance=999))
        g,e=review(g,3,'new','journey');self.assertEqual(g.journey.phase,'level_clear')
        g,e=review(g,3,'new','journey')
        self.assertEqual((g.journey.phase,g.journey.warmth,g.journey.full_shield,g.journey.pickup_cards,g.journey.pickup_index),('ready',1,True,3,5))
        self.assertFalse(g.journey.pickup_kind)

    def test_invalid_save_pickups_are_rejected(self):
        for key,value in (('warmth',3),('pickup_kind','unknown'),('pickup_height',float('nan')),('full_shield',1)):
            value_game=asdict(Game());value_game['distance'][key]=value
            with self.assertRaises(ValueError):load_game(value_game)

class BossOutfitsAndLaunchpad(unittest.TestCase):
    def test_first_victory_unlock_and_undo_existing_wins(self):
        for boss,item in (('dragon','dragon'),('alien','star')):
            ledger=Ledger();ledger.base.distance=Run(boss=boss,boss_hits=2,boss_combo=9)
            e=ledger.commit(1,1,3,'review');self.assertEqual(e['wardrobe_unlock'],item)
            self.assertIn(item,ledger.payload()['unlocked'])
            ledger.reconcile([]);self.assertNotIn(item,ledger.payload()['unlocked'])
            ledger.reconcile([1]);self.assertIn(item,ledger.payload()['unlocked'])
            ledger.base=Game(**{boss+'_wins':1});ledger.events=[];ledger._cached=None
            self.assertIn(item,ledger.payload()['unlocked'])

    def test_equipment_slots_and_saved_intent(self):
        self.assertEqual(equipment(['acorn','satchel','night','star','dragon']),['star','satchel','dragon'])
        ledger=Ledger();ledger.base.alien_wins=1;ledger.equipped=['star']
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'profile.json';ledger.save(path);self.assertEqual(Ledger.load(path).payload()['equipped'],['star'])

    def test_final_misses_keep_score_then_two_recalls_stage_and_launch(self):
        g=Game(distance=Run(lift=1,rockets=0,distance=1000))
        g,e=review(g,1,'review');score=g.distance.distance
        for _ in range(3):
            g,e=review(g,1,'new');self.assertEqual((g.distance.phase,g.distance.distance),('finished',score))
        g,e=review(g,3,'new');self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets),('ready',0,2))
        g,e=review(g,1,'new');self.assertEqual(g.distance.phase,'ready')
        g,e=review(g,3,'new');self.assertEqual((g.distance.phase,g.distance.lift,g.distance.rockets),('flying',100,2))

    def test_restart_clears_run_items_but_keeps_outfits(self):
        g=Game(dragon_wins=1,distance=Run(full_shield=True,warmth=2))
        g,_=restart_flight(g,'distance');self.assertFalse(g.distance.full_shield);self.assertEqual(g.distance.warmth,0);self.assertEqual(g.dragon_wins,1)
