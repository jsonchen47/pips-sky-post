from pathlib import Path
import tempfile
import unittest
from pips_sky_post.core import Game, Run, Ledger, review

# Frozen rules-14 regression coverage. Current behavior is in test_flight_course.py.
from functools import partial
review = partial(review, rules_version=14)



class WindPickup(unittest.TestCase):
    def test_four_recalls_spawn_then_fifth_collects(self):
        game = Game()
        for n in range(4):
            game, effect = review(game, 3, 'review')
            self.assertEqual(game.distance.gust_streak, n + 1)
        self.assertEqual(effect['gust_event'], 'appeared')
        self.assertEqual(game.distance.distance, 120)
        game, effect = review(game, 3, 'review', glide_seconds=8.999)
        self.assertEqual((game.distance.gust_streak, game.distance.distance), (0, 250))
        self.assertEqual((effect['gust_event'], effect['distance_earned']), ('collected', 130))

    def test_exact_nine_second_expiry_and_more_time(self):
        for seconds in (9, 9.001, 10, 20):
            game, effect = review(Game(distance=Run(gust_streak=4)), 3, 'review', glide_seconds=seconds)
            self.assertEqual((effect['gust_event'], effect['distance_earned'], game.distance.gust_streak), ('missed', 30, 1))

    def test_wrong_answer_misses_for_every_category(self):
        for kind in ('new', 'learning', 'review', 'overdue'):
            game, effect = review(Game(distance=Run(gust_streak=4)), 1, kind)
            self.assertEqual((game.distance.gust_streak, effect['gust_event'], effect['distance_earned']), (0, 'missed', 20))

    def test_protected_miss_keeps_study_streak_but_breaks_pickup_chain(self):
        game, _ = review(Game(distance=Run(streak=4, gust_streak=4)), 1, 'new')
        self.assertEqual((game.distance.streak, game.distance.gust_streak), (4, 0))
        game, effect = review(game, 3, 'new')
        self.assertEqual((game.distance.gust_streak, effect['distance_earned']), (1, 40))

    def test_repeat_pickups_and_bubble_do_not_duplicate_bonus(self):
        game = Game()
        collected = 0
        for _ in range(10):
            game, effect = review(game, 3, 'review')
            collected += effect.get('gust_event') == 'collected'
        self.assertEqual((collected, game.distance.distance, game.distance.bubble), (2, 500, True))

    def test_landing_cannot_collect_a_pickup(self):
        game, effect = review(Game(distance=Run(lift=1, gust_streak=4)), 3, 'review', glide_seconds=2)
        self.assertEqual((game.distance.rockets, game.distance.gust_streak, effect['distance_earned']), (1, 0, 30))
        self.assertEqual(effect['gust_event'], 'missed')

    def test_equal_hard_good_easy_charge_and_reward(self):
        values = [review(Game(distance=Run(gust_streak=4)), rating, 'review', glide_seconds=5) for rating in (2, 3, 4)]
        self.assertEqual(values[0], values[1])
        self.assertEqual(values[1], values[2])

    def test_journey_delivery_and_carry_ready_pickup(self):
        game = Game(journey=Run(reviews=39, gust_streak=3))
        game, _ = review(game, 3, 'review', 'journey')
        self.assertEqual((game.journey.phase, game.journey.gust_streak), ('level_clear', 4))
        game, effect = review(game, 3, 'review', 'journey')
        self.assertEqual((game.journey.phase,game.journey.gust_streak),('ready',4))
        game, effect = review(game, 3, 'review', 'journey')
        self.assertEqual((game.journey.level, effect['gust_event'], effect['distance_earned']), (1, 'collected', 130))

    def test_save_undo_redo_and_deduplication(self):
        ledger = Ledger()
        for n in range(4):
            ledger.commit(n + 1, n + 1, 3, 'review')
        ready = ledger.state
        ledger.commit(5, 5, 3, 'review', glide_seconds=8.999)
        won = ledger.state
        self.assertIsNone(ledger.commit(5, 5, 3, 'review'))
        ledger.reconcile(range(1, 5))
        self.assertEqual(ledger.state, ready)
        ledger.reconcile(range(1, 6))
        self.assertEqual(ledger.state, won)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'profile.json'
            ledger.save(path)
            self.assertEqual(Ledger.load(path).state, won)

    def test_historical_tailwinds_and_upgrade(self):
        old = Ledger(rules_version=12)
        for n in range(5):
            old.commit(n + 1, n + 1, 3, 'review', glide_seconds=10)
        self.assertEqual((old.state.distance.distance, old.state.distance.gust_streak), (250, 0))
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'profile.json'
            old.save(path)
            current = Ledger.load(path)
            expected = old.state
            expected.distance.rockets = expected.journey.rockets = 0
            self.assertEqual(current.state, expected)
            for n in range(5, 9):
                current.commit(n + 1, n + 1, 3, 'new')
            self.assertEqual(current.state.distance.gust_streak, 4)
