"""Gentler red/review cards, twelve-second defaults and preserved learning grace."""
from copy import deepcopy
from pathlib import Path
import tempfile
import json
import unittest
from pips_sky_post.core import Game, Run, Ledger, project_flight, review, settings_from
from pips_sky_post.content import BALANCE, BALANCES


class EasierBalance(unittest.TestCase):
    def test_review_and_red_fall_and_penalties_are_lower(self):
        for kind,rate,penalty in [('review',.6,20),('learning',.5,12)]:
            for height in (20,100,500):
                run=Run(lift=height)
                now=project_flight(run,kind,12)
                old=project_flight(run,kind,12,15)
                self.assertAlmostEqual(now['lift'],max(0,height-rate*12))
                self.assertLess(now['fall'],old['fall'])
                self.assertLess(now['miss_penalty'],old['miss_penalty'])
                self.assertEqual(BALANCE['cards'][kind]['penalty'],penalty)

    def test_new_card_misses_keep_practice_protection(self):
        for key in ('penalty', 'penalty_fraction', 'glide_per_second', 'seeds'):
            self.assertEqual(BALANCE['cards']['new'][key], BALANCES[16]['cards']['new'][key])
        self.assertLess(BALANCE['cards']['new']['boost'], BALANCES[16]['cards']['new']['boost'])
        for seconds in (0, 5, 10, 12, 30):
            game = Game(distance=Run(lift=100))
            now, _ = review(game, 1, 'new', glide_seconds=seconds)
            old, _ = review(game, 1, 'new', rules_version=16, glide_seconds=seconds)
            self.assertEqual(now.distance.lift, old.distance.lift)

    def test_twelve_second_base_recall_net(self):
        for kind,expected in [('review',-32),('learning',-10),('new',39)]:
            game=Game(distance=Run(lift=100))
            after,_=review(game,3,kind,glide_seconds=12)
            self.assertAlmostEqual((after.distance.lift-100)*10,expected)

    def test_boss_falls_are_gentler_but_keep_the_new_card_shield(self):
        run=Run(lift=100,boss='dragon')
        for kind in ('review','learning','overdue'):
            self.assertLess(project_flight(run,kind,5)['miss_penalty'],project_flight(run,kind,5,15)['miss_penalty'])
        self.assertEqual(project_flight(run,'new',12)['miss_penalty'],0)

    def test_default_duration_and_one_time_upgrade(self):
        self.assertEqual(Ledger().settings['seconds'], 15)
        self.assertEqual(settings_from({'seconds': 10})['seconds'], 15)
        self.assertEqual(settings_from({'seconds': 12, 'seconds_default_version': 16})['seconds'], 15)
        for duration in (3, 7, 12, 15, 120):
            self.assertEqual(settings_from({'seconds': duration})['seconds'], duration)
        self.assertEqual(settings_from({'seconds': 10, 'seconds_default_version': 16})['seconds'], 10)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'game.json'
            ledger = Ledger()
            ledger.settings.update(seconds=12, seconds_default_version=16)
            ledger.save(path)
            upgraded = Ledger.load(path)
            self.assertEqual(upgraded.settings['seconds'], 15)
            upgraded.settings['seconds'] = 12
            upgraded.save(path)
            self.assertEqual(Ledger.load(path).settings['seconds'], 12)

    def test_previous_motion_settings_preserve_explicit_reduced_motion(self):
        self.assertFalse(settings_from({})['reduced_motion'])
        for old_full_motion in (False, True):
            with self.subTest(old_full_motion=old_full_motion):
                with tempfile.TemporaryDirectory() as directory:
                    path = Path(directory) / 'game.json'
                    ledger = Ledger()
                    ledger.settings['full_motion'] = old_full_motion
                    ledger.save(path)
                    self.assertFalse(Ledger.load(path).settings['reduced_motion'])
                    ledger.settings['reduced_motion'] = True
                    ledger.save(path)
                    self.assertTrue(Ledger.load(path).settings['reduced_motion'])
