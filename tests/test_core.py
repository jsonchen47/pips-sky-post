import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pips_sky_post.legacy_v1 import Flight, Ledger, protected_card, review, settings_from
from pips_sky_post.countdown import Countdown


class FlightRules(unittest.TestCase):
    def test_correct_rating_parity(self):
        for protected in (False, True):
            states = [review(Flight(), rating, protected)[0] for rating in (2, 3, 4)]
            self.assertEqual(states[0], states[1])
            self.assertEqual(states[1], states[2])

    def test_learning_bonus(self):
        state, _ = review(Flight(), 3, True)
        self.assertEqual((state.distance, state.seeds, state.lift, state.streak), (60, 15, 75, 1))

    def test_review_reward(self):
        state, _ = review(Flight(), 3, False)
        self.assertEqual((state.distance, state.seeds, state.lift, state.streak), (40, 10, 70, 1))

    def test_original_card_types(self):
        self.assertEqual([protected_card(i) for i in range(4)], [True, True, False, True])

    def test_protected_miss_keeps_bubble_lift_streak(self):
        state, _ = review(Flight(lift=30, streak=7, bubble=True), 1, True)
        self.assertEqual((state.lift, state.streak, state.bubble, state.seeds), (30, 7, True, 0))

    def test_established_miss(self):
        state, _ = review(Flight(streak=4), 1, False)
        self.assertEqual((state.lift, state.streak, state.seeds), (40, 0, 0))

    def test_streak_rewards_and_single_bubble(self):
        state = Flight()
        bonuses = []
        for n in range(1, 31):
            old = state.distance
            state, effect = review(state, 3, False)
            if state.distance - old == 140:
                bonuses.append(n)
            if n in (10, 20, 30):
                self.assertTrue(state.bubble)
        self.assertEqual(bonuses, [5, 15, 25])
        self.assertEqual((state.distance, state.seeds, state.lift), (1500, 300, 100))

    def test_shield_absorbs_one_established_miss(self):
        state, _ = review(Flight(streak=10, bubble=True), 1, False)
        self.assertEqual((state.lift, state.streak, state.bubble), (60, 10, False))
        state, _ = review(state, 1, False)
        self.assertEqual((state.lift, state.streak), (40, 0))

    def test_landing_and_relaunch_keep_progress(self):
        state = Flight(lift=20, distance=600, total_distance=1600, seeds=200, streak=2)
        state, effect = review(state, 1, False)
        self.assertTrue(state.landed)
        self.assertEqual(effect['pose'], 'land')
        state, _ = review(state, 3, True)
        self.assertEqual((state.lift, state.distance, state.total_distance, state.seeds, state.streak), (75, 60, 1660, 215, 1))

    def test_delivery_crossing(self):
        state, effect = review(Flight(total_distance=980), 3, False)
        self.assertEqual(effect['delivery'], 1)
        self.assertEqual(state.total_distance, 1020)

    def test_endless_deliveries_cycle_after_story(self):
        for distance, destination in ((3980, 4), (4980, 1), (5980, 2), (7980, 4)):
            _, effect = review(Flight(total_distance=distance), 3, False)
            self.assertEqual(effect['delivery'], destination)

    def test_rules_do_not_mutate_input(self):
        original = Flight()
        review(original, 3, False)
        self.assertEqual(original, Flight())

    def test_invalid_rating_rejected(self):
        for rating in (0, 5, True, '3'):
            with self.assertRaises(ValueError):
                review(Flight(), rating, False)


class LedgerTests(unittest.TestCase):
    def test_duplicate_commit_never_rewards_twice(self):
        ledger = Ledger()
        ledger.commit(1001, 1, 3, True)
        self.assertIsNone(ledger.commit(1001, 1, 3, True))
        self.assertEqual(ledger.state.seeds, 15)

    def test_undo_and_redo_replay_powerups(self):
        ledger = Ledger()
        for n in range(1, 11):
            ledger.commit(n, n, 3, False)
        final = ledger.state
        ledger.reconcile(range(1, 10))
        self.assertFalse(ledger.state.bubble)
        self.assertEqual(ledger.state.streak, 9)
        ledger.reconcile(range(1, 11))
        self.assertEqual(ledger.state, final)
        ledger.reconcile(range(1, 5))
        self.assertEqual(ledger.state.distance, 160)
        ledger.reconcile(range(1, 11))
        self.assertEqual(ledger.state.distance, 500)

    def test_undo_then_new_branch(self):
        ledger = Ledger()
        ledger.commit(1, 1, 3, False)
        ledger.commit(2, 2, 3, False)
        ledger.reconcile([1])
        ledger.commit(3, 2, 1, False)
        self.assertEqual((ledger.state.seeds, ledger.state.lift, ledger.state.streak), (10, 50, 0))

    def test_state_is_a_copy(self):
        ledger = Ledger()
        ledger.state.seeds = 999
        self.assertEqual(ledger.state.seeds, 0)

    def test_save_reload_reconcile_and_compact(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'save.json'
            ledger = Ledger()
            ledger.commit(1, 1, 3, True)
            ledger.commit(2, 2, 1, False)
            ledger.settings.update(timer=False, enabled=False)
            ledger.save(path)
            loaded = Ledger.load(path)
            loaded.reconcile([1])
            loaded.compact()
            self.assertEqual(loaded.state.seeds, 15)
            self.assertEqual(loaded.state.lift, 75)
            self.assertEqual(loaded.events, [])
            self.assertFalse(loaded.settings['timer'])
            self.assertFalse(loaded.settings['enabled'])
            loaded.commit(3, 3, 3, False)
            loaded.save(path)
            self.assertEqual(Ledger.load(path).state, loaded.state)

    def test_profile_saves_stay_separate(self):
        with tempfile.TemporaryDirectory() as directory:
            a, b = Path(directory) / 'a.json', Path(directory) / 'b.json'
            first, second = Ledger(), Ledger()
            first.commit(1, 1, 3, True)
            first.save(a)
            second.save(b)
            self.assertEqual(Ledger.load(a).state.seeds, 15)
            self.assertEqual(Ledger.load(b).state.seeds, 0)

    def test_bad_save_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'save.json'
            bad = '{broken'
            path.write_text(bad)
            ledger = Ledger.load(path)
            self.assertTrue(ledger.load_warning)
            ledger.save(path)
            self.assertEqual(path.with_suffix('.unreadable.json').read_text(), bad)

    def test_unlocks_rollback_with_review(self):
        ledger = Ledger()
        for n in range(1, 11):
            ledger.commit(n, n, 3, False)
        ledger.equipped = ['acorn']
        self.assertEqual(ledger.payload()['equipped'], ['acorn'])
        ledger.reconcile(range(1, 10))
        self.assertEqual(ledger.payload()['equipped'], [])
        ledger.reconcile(range(1, 11))
        self.assertEqual(ledger.payload()['equipped'], ['acorn'])

    def test_invalid_saved_event_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'save.json'
            ledger = Ledger()
            ledger.commit(1, 1, 3, False)
            ledger.save(path)
            value = json.loads(path.read_text())
            value['events'][0]['rating'] = 5
            path.write_text(json.dumps(value))
            self.assertTrue(Ledger.load(path).load_warning)

    def test_settings_validation(self):
        result = settings_from({'timer': 'yes', 'seconds': 0, 'sound': True})
        self.assertEqual(result['seconds'], 10)
        self.assertTrue(result['sound'])
        self.assertTrue(result['timer'])


class CountdownTests(unittest.TestCase):
    def test_reveal_fires_once(self):
        timer = Countdown()
        timer.start(.5, 0)
        self.assertFalse(timer.tick(.2))
        self.assertTrue(timer.tick(.6))
        self.assertFalse(timer.tick(.7))
        self.assertTrue(timer.fired)

    def test_pause_does_not_spend_time(self):
        timer = Countdown()
        timer.start(10, 0)
        timer.tick(.5)
        for n in range(1, 101):
            timer.tick(n * .5 + .5, paused=True)
        self.assertEqual(timer.remaining, 9.5)
        timer.tick(51)
        self.assertEqual(timer.remaining, 9)

    def test_sleep_and_ui_stall_do_not_expire(self):
        timer = Countdown()
        timer.start(10, 0)
        self.assertFalse(timer.tick(5000))
        self.assertEqual(timer.remaining, 10)

    def test_more_time_and_new_card_token(self):
        timer = Countdown()
        old = timer.start(10, 0)
        timer.tick(.5)
        timer.more_time()
        self.assertEqual(timer.remaining, 19.5)
        self.assertNotEqual(timer.start(10, 1), old)
        self.assertEqual(timer.remaining, 10)

    def test_answer_stop_never_reveals(self):
        timer = Countdown()
        timer.start(.1, 0)
        timer.stop()
        self.assertFalse(timer.tick(.5))


if __name__ == '__main__':
    unittest.main()
