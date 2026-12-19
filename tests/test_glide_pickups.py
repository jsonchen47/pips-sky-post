"""Contacts during thinking time, including misses, exact-once review/save replay."""
from copy import deepcopy
from dataclasses import asdict
from functools import partial
from pathlib import Path
import json
import subprocess
import tempfile
import unittest
from pips_sky_post.core import Game, Run, Ledger, review, project_flight
from pips_sky_post.content import BALANCES


class GlidePickups(unittest.TestCase):
    def game(self, kind='lantern', height=960, distance=1010):
        return Game(distance=Run(lift=100, peak_lift=100, phase='flying', distance=1000,
                                 pickup_kind=kind, pickup_height=height, pickup_distance=distance))

    def test_lantern_is_collected_during_fall_before_rating_and_even_on_again(self):
        game = self.game()
        untouched = deepcopy(game)
        before = project_flight(game.distance, 'review', 2.5)
        caught = project_flight(game.distance, 'review', 4.5)
        self.assertEqual(before['glide']['events'], [])
        self.assertEqual(len(caught['glide']['events']), 1)
        self.assertAlmostEqual(caught['glide']['events'][0]['at'], 4.333)
        self.assertEqual(caught['glide']['warmth'], 2)
        after, effect = review(game, 1, 'review', glide_seconds=5)
        self.assertEqual(effect['glide_metres'], 20)
        self.assertEqual(effect['distance_earned'], 38)
        self.assertEqual(after.seeds, game.seeds)
        self.assertEqual(after.distance.warmth, 1)
        self.assertEqual(after.distance.lift, 79)
        self.assertEqual(game, untouched)

    def test_fan_lifts_continuously_and_finishes_its_impulse_on_submission(self):
        game = self.game('fan')
        heights = [project_flight(game.distance, 'review', t)['lift'] for t in (4.333, 4.433, 4.533, 4.933, 5)]
        self.assertLess(heights[0], heights[1]);self.assertLess(heights[1], heights[2])
        self.assertEqual(heights[-1], 99.5)
        _, effect = review(game, 1, 'review', glide_seconds=4.433)
        self.assertEqual(effect['glide_metres'], 28)
        self.assertEqual(effect['distance_earned'], 46)
        self.assertEqual(effect['chain_hits'], 1)
        self.assertEqual(sum(e['id'] == 0 for e in effect['route_events']), 1)

    def test_shield_caught_while_waiting_protects_the_same_wrong_answer(self):
        game = self.game('shield')
        frame = project_flight(game.distance, 'review', 5)
        self.assertEqual(frame['miss_penalty'], 0)
        after, effect = review(game, 1, 'review', glide_seconds=5)
        self.assertTrue(effect['shield_used'])
        self.assertFalse(after.distance.full_shield)
        self.assertEqual(after.distance.lift, 97)

    def test_ticking_and_more_time_do_not_duplicate_the_contact(self):
        game = self.game()
        for seconds in (4.5, 5, 8, 10, 20):
            frame = project_flight(game.distance, 'review', seconds)
            self.assertEqual([e['id'] for e in frame['glide']['events']], [0])
            self.assertEqual(frame['glide']['metres'], 20)
        self.assertEqual(game.distance.distance, 1000)

    def test_miss_outside_horizontal_or_vertical_reach(self):
        for game in (self.game(distance=1030), self.game(height=700)):
            self.assertEqual(project_flight(game.distance, 'review', 10)['glide']['events'], [])

    def test_no_ground_or_launchpad_farming(self):
        for phase in ('ready', 'grounded', 'landed', 'finished'):
            game = self.game('fan', height=0);game.distance.phase=phase;game.distance.lift=0
            self.assertFalse(project_flight(game.distance, 'review', 60)['glide']['events'])
        game=self.game('fan', height=0);game.distance.lift=0
        self.assertFalse(project_flight(game.distance, 'review', 10)['glide']['events'])

    def test_caught_target_is_not_awarded_by_the_following_rating_again(self):
        game = self.game()
        after, effect = review(game, 3, 'review', glide_seconds=5)
        contacts = effect['route_events']
        self.assertEqual(len({e['id'] for e in contacts}), len(contacts))
        next_game, next_effect = review(after, 3, 'review', glide_seconds=5)
        self.assertFalse({e['id'] for e in contacts}&{e['id'] for e in next_effect.get('route_events', [])})

    def test_hard_good_easy_remain_equal_with_passive_contacts(self):
        values = [review(self.game(), rating, 'review', glide_seconds=5) for rating in (2,3,4)]
        self.assertEqual(values[0], values[1]);self.assertEqual(values[1], values[2])

    def test_undo_redo_and_save_commit_a_contact_exactly_once(self):
        ledger=Ledger();ledger.base=self.game();ledger._cached=None
        before=deepcopy(ledger.state)
        ledger.commit(11,21,1,'review',glide_seconds=5)
        after=deepcopy(ledger.state)
        self.assertIsNone(ledger.commit(11,21,1,'review',glide_seconds=5))
        ledger.reconcile([]);self.assertEqual(ledger.state,before)
        ledger.reconcile([11]);self.assertEqual(ledger.state,after)
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'save.json';ledger.save(path)
            restored=Ledger.load(path);self.assertEqual(restored.state,after)

    def test_rules15_remain_frozen(self):
        old=project_flight(self.game().distance,'review',5,rules_version=15)
        self.assertNotIn('glide',old)
        after,effect=review(self.game(),1,'review',glide_seconds=5,rules_version=15)
        self.assertEqual(effect['distance_earned'],20)
        self.assertEqual(after.distance.lift,65)

    def test_python_javascript_contact_sweeps_and_reviews_match(self):
        cases=[]
        for target in ('lantern','fan','shield'):
            for seconds in (0,4.332,4.333,4.334,4.433,4.933,5,8,10,120):
                for rating in (1,3):
                    game=self.game(target);cases.append({'game':asdict(game),'seconds':seconds,'rating':rating})
        script="""const fs=require('fs'),vm=require('vm'),input=JSON.parse(fs.readFileSync(0,'utf8'));const c={window:{SkyContent:{data:JSON.parse(fs.readFileSync('pips_sky_post/web/content/sky-post.json','utf8'))}}};vm.createContext(c);vm.runInContext(fs.readFileSync('pips_sky_post/web/rules.js','utf8'),c);const r=c.window.SkyRules;process.stdout.write(JSON.stringify(input.map(v=>({frame:r.project(v.game.distance,'review',v.seconds),result:r.review(v.game,v.rating,'review','distance',v.seconds)}))));"""
        actual=json.loads(subprocess.run(['node','-e',script],input=json.dumps(cases),text=True,capture_output=True,check=True).stdout)
        for item,value in zip(cases,actual):
            game=Game(**{**item['game'],'distance':Run(**item['game']['distance']),'journey':Run(**item['game']['journey'])})
            after,effect=review(game,item['rating'],'review',glide_seconds=item['seconds'])
            self.assertEqual(value,{'frame':project_flight(game.distance,'review',item['seconds']),'result':[asdict(after),effect]},item)
