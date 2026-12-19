"""Overdue eligibility is captured before scheduling, then replayed verbatim."""
from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest

from pips_sky_post.core import Game, Run, Ledger, review, project_flight
from pips_sky_post.scheduling import classify_card


def card(**kwargs):
    return SimpleNamespace(**dict(type=2, queue=2, due=40, odid=0, odue=0, ivl=365, **kwargs))


class Comeback(unittest.TestCase):
    def test_exact_sixty_day_boundary(self):
        for days in (0, 1, 59, 60, 61, 120, 1000):
            c = card()
            c.due = 2000 - days
            self.assertEqual(classify_card(c, 2000), ('overdue' if days >= 60 else 'review', days))

    def test_future_due_and_long_interval_do_not_qualify(self):
        c = card()
        for due in (100, 101, 500):
            c.due = due
            self.assertEqual(classify_card(c, 100), ('review', 0))

    def test_filtered_deck_uses_original_due_including_day_zero(self):
        c = card()
        c.odid, c.due = 123, -999
        for original, expected in [(0, ('overdue', 100)), (40, ('overdue', 60)), (41, ('review', 59)), (110, ('review', 0))]:
            c.odue = original
            self.assertEqual(classify_card(c, 100), expected)

    def test_learning_and_preview_timestamps_are_not_review_dates(self):
        c = card()
        for kind, queue, expected in [(0, 0, 'new'), (1, 1, 'learning'), (3, 1, 'learning'), (3, 3, 'learning'), (2, 4, 'review'), (2, 1, 'review')]:
            c.type, c.queue, c.due = kind, queue, 1
            self.assertEqual(classify_card(c, 1000), (expected, 0))

    def test_classification_never_mutates_card(self):
        c = card()
        before = vars(c).copy()
        classify_card(c, 1000)
        self.assertEqual(vars(c), before)

    def test_more_reward_slower_glide_and_equal_ratings(self):
        results = [review(Game(distance=Run()), rating, 'overdue', glide_seconds=10) for rating in (2, 3, 4)]
        self.assertEqual(results[0], results[1])
        self.assertEqual(results[1], results[2])
        g, effect = results[0]
        self.assertEqual((g.distance.lift, g.seeds, g.distance.distance), (100.5, 20, 34))
        self.assertEqual((effect['fall'], effect['rise']), (5, 5.5))

    def test_misses_at_low_and_high_altitude_with_bubble(self):
        for lift, penalty in [(100, 10), (1000, 100)]:
            frame = project_flight(Run(lift=lift), 'overdue')
            self.assertEqual(frame['miss_penalty'], penalty)
        g, _ = review(Game(distance=Run(streak=8)), 1, 'overdue', glide_seconds=10)
        self.assertEqual((g.distance.lift, g.distance.streak), (85, 0))
        g, _ = review(Game(distance=Run(streak=8, bubble=True)), 1, 'overdue')
        self.assertEqual((g.distance.lift, g.distance.streak, g.distance.bubble), (95, 8, False))

    def test_boss_charge_and_reduced_strike(self):
        for boss in ('dragon', 'alien'):
            g = Game(distance=Run(boss=boss))
            for _ in range(3):
                g, _ = review(g, 3, 'overdue')
            self.assertEqual((g.distance.boss_hits, g.distance.boss_combo), (1, 0))
            g, _ = review(Game(distance=Run(boss=boss, boss_hits=1, boss_combo=8)), 1, 'overdue')
            self.assertEqual((g.distance.lift, g.distance.boss_hits, g.distance.boss_combo), (90, 1, 0))

    def test_eligibility_and_days_persist_across_save_undo_and_redo(self):
        ledger = Ledger()
        ledger.base.distance = Run()
        before = ledger.state
        ledger.commit(1, 1, 3, 'overdue', overdue_days=74, glide_seconds=10)
        after = ledger.state
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'profile.json'
            ledger.save(path)
            loaded = Ledger.load(path)
            self.assertEqual(loaded.state, after)
            self.assertEqual(loaded.events[-1]['overdue_days'], 74)
            loaded.reconcile([])
            self.assertEqual(loaded.state, before)
            loaded.reconcile([1])
            self.assertEqual(loaded.state, after)
            self.assertIsNone(loaded.commit(1, 1, 3, 'overdue', overdue_days=74))

    def test_invalid_or_historical_overdue_events_never_append(self):
        for days in (0, 59, -1, True, 60.5):
            ledger = Ledger()
            with self.assertRaises(ValueError):
                ledger.commit(1, 1, 3, 'overdue', overdue_days=days)
            self.assertEqual(ledger.events, [])
        with self.assertRaises(ValueError):
            review(Game(), 3, 'overdue', rules_version=11)

    def test_previous_review_rewards_stay_unchanged(self):
        old = Ledger(rules_version=11)
        old.base.distance = Run()
        old.commit(1, 1, 3, 'review')
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'profile.json'
            old.save(path)
            loaded = Ledger.load(path)
            expected = old.state
            expected.distance.rockets = expected.journey.rockets = 0
            self.assertEqual(loaded.state, expected)
            self.assertEqual(loaded.state.seeds, 10)
            loaded.commit(2, 1, 3, 'overdue', overdue_days=60)
            self.assertEqual(loaded.state.seeds, 30)
