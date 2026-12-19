from pips_sky_post.content import RULES_VERSION
"""Category-weighted encounters, upgrade replay and reward boundaries."""
from pathlib import Path
import tempfile
import unittest

from pips_sky_post.core import Game, Run, Ledger, review


class BossBalance(unittest.TestCase):
    def test_each_category_hit_and_three_hit_victory(self):
        for boss in ('dragon', 'alien'):
            for kind, count in [('new', 1), ('learning', 3), ('review', 10)]:
                with self.subTest(boss=boss, kind=kind):
                    game = Game(distance=Run(boss=boss))
                    for hit in range(3):
                        for n in range(count):
                            game, effect = review(game, 3, kind)
                            if n < count - 1:
                                self.assertEqual(game.distance.boss_hits, hit)
                                self.assertNotIn('boss_event', effect)
                        self.assertEqual(game.distance.boss_combo, 0)
                        self.assertEqual(effect['boss_event'], 'hit' if hit < 2 else 'victory')
                    self.assertEqual(getattr(game, boss + '_wins'), 1)
                    self.assertEqual(game.distance.boss, '')

    def test_mixed_cards_share_meter_and_no_overflow_carry(self):
        game = Game(distance=Run(boss='dragon'))
        for kind, expected in [('review', 1), ('learning', 5), ('learning', 9), ('learning', 0)]:
            game, _ = review(game, 3, kind)
            self.assertEqual(game.distance.boss_combo, expected)
        self.assertEqual(game.distance.boss_hits, 1)
        game, _ = review(game, 3, 'review')
        self.assertEqual(game.distance.boss_combo, 1)
        game, _ = review(game, 3, 'new')
        self.assertEqual((game.distance.boss_hits, game.distance.boss_combo), (2, 0))

    def test_all_ratings_have_equal_combat_charge(self):
        for kind in ('new', 'learning', 'review'):
            results = [review(Game(distance=Run(boss='alien')), r, kind)[0] for r in (2, 3, 4)]
            self.assertEqual(results[0], results[1])
            self.assertEqual(results[1], results[2])

    def test_misses_clear_charge_preserve_hits_and_new_shield(self):
        for boss in ('dragon', 'alien'):
            for kind in ('new', 'learning', 'review'):
                game, effect = review(Game(distance=Run(boss=boss, boss_combo=9, boss_hits=2)), 1, kind)
                self.assertEqual((game.distance.boss_combo, game.distance.boss_hits), (0, 2))
                self.assertEqual(effect['boss_event'], 'strike')
                self.assertEqual(game.distance.lift == 100, kind == 'new')

    def test_old_events_keep_ten_recalls_after_upgrade(self):
        for version in (8, 9, 10):
            old = Ledger(rules_version=version)
            old.base.distance = Run(boss='dragon', boss_hits=2)
            old.base.journey.rockets = 2
            for n in range(9):
                old.commit(n + 1, n + 1, 3, 'new')
            self.assertEqual(old.state.distance.boss_combo, 9)
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / 'profile.json'
                old.save(path)
                current = Ledger.load(path)
                expected = old.state
                expected.distance.rockets = expected.journey.rockets = 0
                self.assertEqual(current.state, expected)
                current.commit(10, 10, 3, 'new')
                won = current.state
                self.assertEqual(won.dragon_wins, 1)
                self.assertEqual(current.events[-1]['rules_version'], RULES_VERSION)
                current.reconcile(range(1, 10))
                expected = old.state
                expected.distance.rockets = expected.journey.rockets = 0
                self.assertEqual(current.state, expected)
                current.reconcile(range(1, 11))
                self.assertEqual(current.state, won)

    def test_weighted_victory_save_undo_redo_no_duplicate(self):
        for boss in ('dragon', 'alien'):
            ledger = Ledger()
            ledger.base.distance = Run(boss=boss, boss_hits=2, boss_combo=1)
            before = ledger.state
            ledger.commit(1, 42, 3, 'learning')
            self.assertEqual(ledger.state.distance.boss_combo, 5)
            ledger.commit(2, 42, 3, 'new')
            won = ledger.state
            self.assertEqual(getattr(won, boss + '_wins'), 1)
            self.assertIsNone(ledger.commit(2, 42, 3, 'new'))
            ledger.reconcile([])
            self.assertEqual(ledger.state, before)
            ledger.reconcile([1, 2])
            self.assertEqual(ledger.state, won)
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / 'profile.json'
                ledger.save(path)
                self.assertEqual(Ledger.load(path).state, won)

    def test_partial_charge_carries_across_journey_delivery(self):
        game = Game(journey=Run(boss='dragon', boss_combo=1, boss_hits=1, reviews=39))
        game, _ = review(game, 3, 'learning', 'journey')
        self.assertEqual((game.journey.phase, game.journey.boss_combo), ('level_clear', 5))
        game, _ = review(game, 3, 'learning', 'journey')
        self.assertEqual((game.journey.phase,game.journey.boss_combo),('ready',5))
        game, _ = review(game, 3, 'learning', 'journey')
        self.assertEqual((game.journey.level, game.journey.boss_combo, game.journey.boss_hits), (1, 9, 1))
        game, _ = review(game, 3, 'review', 'journey')
        self.assertEqual((game.journey.boss_combo, game.journey.boss_hits), (0, 2))
