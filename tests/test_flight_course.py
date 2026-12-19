"""Current course physics, timing choices and explicit landing acknowledgment."""
from dataclasses import asdict
from pathlib import Path
import json
import tempfile
import unittest
from pips_sky_post.core import Game as SavedGame, Run, Ledger, fresh_run, review, project_flight, finish_flight
from pips_sky_post.content import BALANCES
from functools import partial
BALANCE = BALANCES[15]
review = partial(review, rules_version=15)

def Game(**kwargs):
    return SavedGame(distance=kwargs.pop('distance', fresh_run('distance', rules_version=15)), journey=kwargs.pop('journey', fresh_run('journey', rules_version=15)), **kwargs)

from pips_sky_post.route_flight import targets, turn


class FlightCourse(unittest.TestCase):
    def launch(self, kind='review'):
        return review(Game(), 3, kind)[0]

    def test_route_is_generated_at_takeoff_and_stays_in_world_coordinates(self):
        game = self.launch()
        before = asdict(game)
        nodes = targets(game.distance, BALANCE['maneuver'])
        self.assertEqual(len(nodes), 3)
        self.assertEqual([n['kind'] for n in nodes], ['lantern', 'fan', 'lantern'])
        self.assertEqual([n['distance'] for n in nodes], [78, 108, 138])
        for seconds in (0, 3, 6, 10):
            project_flight(game.distance, 'review', seconds)
            self.assertEqual(targets(game.distance, BALANCE['maneuver']), nodes)
        self.assertEqual(asdict(game), before)

    def test_middle_turn_catches_a_chain_but_early_and_late_do_not(self):
        game = self.launch()
        early = review(game, 3, 'review', glide_seconds=0)[1]
        middle = review(game, 3, 'review', glide_seconds=4.5)[1]
        late = review(game, 3, 'review', glide_seconds=10)[1]
        self.assertEqual(middle['chain_hits'], 3)
        self.assertEqual(middle['distance_earned'], 155)
        self.assertGreater(middle['distance_earned'], early['distance_earned'])
        self.assertGreater(middle['distance_earned'], late['distance_earned'])
        self.assertFalse(early['turn_aligned'])
        self.assertFalse(late['turn_aligned'])
        self.assertNotEqual(asdict(game.distance), asdict(review(game, 3, 'review', glide_seconds=4.5)[0].distance))

    def test_feedback_net_includes_the_whole_chain(self):
        game = self.launch()
        after, effect = review(game, 3, 'review', glide_seconds=4.5)
        self.assertIn('net +48.2 m', effect['message'])
        self.assertAlmostEqual((after.distance.lift-game.distance.lift)*10, 48.2)

    def test_window_boundaries_and_learning_grace(self):
        for kind, bounds in [('review', (3, 6)), ('learning', (2, 8)), ('new', (1, 9)), ('overdue', (2, 8))]:
            lo, hi = bounds
            for seconds, aligned in [(lo-.001, False), (lo, True), (hi, True), (hi+.001, False)]:
                self.assertEqual(turn(kind, seconds, True, BALANCE['maneuver'])['aligned'], aligned)

    def test_untimed_is_assisted_and_equal_hard_good_easy(self):
        game = self.launch()
        results = [review(game, r, 'review', timed=False) for r in (2, 3, 4)]
        self.assertEqual(results[0], results[1])
        self.assertEqual(results[1], results[2])
        self.assertTrue(results[0][1]['assisted'])
        self.assertEqual(results[0][1]['chain_hits'], 3)

    def test_switching_to_untimed_keeps_already_spent_glide_position(self):
        before = self.launch()
        _, effect = review(before, 3, 'review', glide_seconds=4.5, timed=False)
        self.assertEqual(effect['flight_path'][0]['distance'], before.distance.distance + 9)
        self.assertTrue(effect['assisted'])

    def test_wrong_answers_cannot_collect_or_get_a_timing_bonus(self):
        for kind in ('new', 'learning', 'review', 'overdue'):
            before = self.launch(kind)
            after, effect = review(before, 1, kind, glide_seconds=4.5)
            self.assertEqual(effect.get('chain_hits', 0), 0)
            self.assertFalse(effect.get('turn_aligned', False))
            self.assertEqual(after.seeds, before.seeds)
            self.assertEqual(after.distance.distance - before.distance.distance, 20)
            self.assertLessEqual(after.distance.lift, before.distance.lift)

    def test_many_new_misses_keep_protection(self):
        game = self.launch('new')
        for _ in range(100):
            game, effect = review(game, 1, 'new', glide_seconds=10)
        self.assertEqual((game.distance.phase, game.distance.rockets, game.distance.lift), ('flying', 2, 50))

    def test_height_matters_even_in_turn_window(self):
        game = self.launch()
        game.distance.pickup_height += 400
        _, effect = review(game, 3, 'review', glide_seconds=4.5)
        self.assertEqual(effect.get('chain_hits', 0), 0)
        self.assertTrue(effect['turn_aligned'])

    def test_fan_extends_reach_after_first_lantern(self):
        game = self.launch()
        _, effect = review(game, 3, 'review', glide_seconds=4.5)
        self.assertEqual([n['kind'] for n in effect['route_events']], ['lantern', 'fan', 'lantern'])
        self.assertGreater(effect['route_events'][-1]['distance'], game.distance.distance + effect['maneuver_span'])
        self.assertTrue(all(n['collected'] for n in effect['route_events']))

    def test_trajectory_has_no_backtracking_and_matches_saved_height(self):
        game = self.launch()
        after, effect = review(game, 3, 'review', glide_seconds=4.5)
        path = effect['flight_path']
        self.assertEqual(path[0]['distance'], game.distance.distance + 9)
        self.assertEqual(path[-1]['distance'], after.distance.distance)
        self.assertAlmostEqual(path[-1]['height'], after.distance.lift*10)
        self.assertTrue(all(a['distance'] <= b['distance'] for a, b in zip(path, path[1:])))
        self.assertTrue(all(n['height'] >= 0 for n in path))

    def test_spent_pickups_are_not_recollected_and_new_course_is_bounded(self):
        game = self.launch()
        seen = set()
        for _ in range(100):
            game, effect = review(game, 3, 'review', glide_seconds=4.5)
            hits = [n['id'] for n in effect.get('route_events', []) if n['collected']]
            self.assertLessEqual(len(hits), 3)
            self.assertFalse(set(hits) & seen)
            seen.update(hits)
            self.assertGreater(game.distance.pickup_distance, game.distance.distance)
        self.assertGreater(len(seen), 30)

    def test_undo_redo_replays_course_timing_and_chain_once(self):
        ledger = Ledger()
        ledger.commit(1, 1, 3, 'review')
        before = ledger.state
        ledger.commit(2, 2, 3, 'review', glide_seconds=4.5)
        after = ledger.state
        self.assertIsNone(ledger.commit(2, 2, 3, 'review', glide_seconds=4.5))
        ledger.reconcile([1])
        self.assertEqual(ledger.state, before)
        ledger.reconcile([1, 2])
        self.assertEqual(ledger.state, after)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'save.json'
            ledger.save(path)
            loaded = Ledger.load(path)
            self.assertEqual(loaded.state, after)
            self.assertTrue(loaded.events[-1]['timed'])

    def test_old_rules_retain_their_previous_physics_and_score_gate(self):
        game = Game(distance=Run(lift=1, rockets=0))
        old, _ = review(game, 1, 'review', rules_version=14)
        current, _ = review(game, 1, 'review')
        self.assertEqual(old.distance.phase, 'finished')
        self.assertEqual(current.distance.phase, 'landed')
        old_boost = review(Game(distance=Run()), 3, 'review', rules_version=14, glide_seconds=4.5)[0]
        self.assertEqual(old_boost.distance.lift, 100.5)

    def test_charged_wind_requires_a_real_collision(self):
        game = self.launch()
        game.distance.gust_streak = 4
        caught, effect = review(game, 3, 'review', glide_seconds=4.5)
        self.assertEqual((effect['gust_event'], effect['chain_hits']), ('collected', 3))
        self.assertEqual(effect['distance_earned'], 255)
        self.assertEqual(caught.distance.gust_streak, 0)
        game.distance.pickup_height += 400
        _, effect = review(game, 3, 'review', glide_seconds=4.5)
        self.assertEqual(effect['gust_event'], 'missed')
        self.assertEqual(effect.get('chain_hits', 0), 0)
        self.assertEqual(effect['distance_earned'], 70)

    def test_grounding_during_thought_cannot_be_saved_by_a_fan_chain(self):
        game = self.launch()
        game.distance.lift = 1
        game.distance.pickup_height = 10
        game.distance.pickup_kind = 'fan'
        result, effect = review(game, 3, 'review', glide_seconds=5)
        self.assertTrue(effect['rocket_used'])
        self.assertEqual(effect.get('chain_hits', 0), 0)
        self.assertEqual(result.distance.rockets, 1)

    def test_current_journey_completes_all_deliveries(self):
        game = Game()
        for level, count in enumerate((40, 50, 60, 70)):
            for _ in range(count):
                game, _ = review(game, 3, 'new', 'journey', timed=False)
            self.assertEqual(game.completed_stops, level + 1)
        self.assertEqual(game.journey.phase, 'journey_clear')
        self.assertEqual(game.journeys_completed, 1)
        self.assertEqual(game.distance.phase, 'ready')


class LandingGate(unittest.TestCase):
    def landed(self, mode='distance'):
        game = Game(**{mode: Run(lift=1, rockets=0, distance=480, reviews=8)})
        return review(game, 1, 'review', mode)[0]

    def test_final_landing_then_score_then_pad_then_takeoff(self):
        game = self.landed()
        self.assertEqual(game.distance.phase, 'landed')
        distance, run_id = game.distance.distance, game.distance.run_id
        for _ in range(5):
            game, _ = review(game, 1, 'new')
            self.assertEqual((game.distance.phase, game.distance.distance), ('landed', distance))
        game, effect = review(game, 3, 'new')
        self.assertEqual((game.distance.phase, game.distance.distance, game.distance.run_id), ('finished', distance, run_id))
        self.assertEqual(effect['kind'], 'score')
        game, _ = review(game, 1, 'new')
        self.assertEqual(game.distance.phase, 'finished')
        game, _ = review(game, 3, 'new')
        self.assertEqual((game.distance.phase, game.distance.lift, game.distance.rockets), ('ready', 0, 2))
        game, effect = review(game, 3, 'new')
        self.assertEqual((game.distance.phase, game.distance.lift), ('flying', 100))
        self.assertTrue(effect['first_launch'])

    def test_journey_defeat_waits_for_score_acknowledgment(self):
        game = self.landed('journey')
        self.assertEqual(game.journey.phase, 'landed')
        game, _ = review(game, 3, 'learning', 'journey')
        self.assertEqual(game.journey.phase, 'defeat')
        game, _ = review(game, 3, 'learning', 'journey')
        self.assertEqual((game.journey.phase, game.journey.level), ('ready', 0))

    def test_last_delivery_wins_before_landing(self):
        game = Game(journey=Run(lift=1, rockets=0, level=3, reviews=69))
        game, _ = review(game, 1, 'review', 'journey')
        self.assertEqual(game.journey.phase, 'journey_clear')

    def test_manual_finish_does_not_require_a_landing_ack(self):
        game, _ = finish_flight(self.launch_for_finish())
        self.assertEqual(game.distance.phase, 'finished')

    def launch_for_finish(self):
        return review(Game(), 3, 'new')[0]

    def test_landing_and_score_gates_persist_across_restart_and_undo(self):
        ledger = Ledger()
        ledger.base = self.landed()
        before = ledger.state
        ledger.commit(1, 1, 3, 'new', timed=False)
        score = ledger.state
        ledger.reconcile([])
        self.assertEqual(ledger.state, before)
        ledger.reconcile([1])
        self.assertEqual(ledger.state, score)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'save.json'
            ledger.save(path)
            self.assertEqual(Ledger.load(path).state, score)
            self.assertFalse(Ledger.load(path).events[-1]['timed'])
