"""Pure two-mode rules and an undo-aware, profile-local event journal."""
from __future__ import annotations
from copy import deepcopy
from dataclasses import asdict, dataclass, field, fields
import json
import os
from pathlib import Path
import shutil
import time
from typing import Callable, Iterable
try:
    from .content_v3 import BALANCE, COSMETICS, LEVELS, RULES_VERSION
except ImportError:
    from content_v3 import BALANCE, COSMETICS, LEVELS, RULES_VERSION

MODES = ('distance', 'journey')
KINDS = ('new', 'learning', 'review')
PHASES = ('flying', 'finished', 'level_clear', 'journey_clear', 'defeat')
DEFAULT_SETTINGS = {'enabled': True, 'timer': True, 'seconds': 10, 'sound': False,
                    'reduced_motion': False, 'mode': 'distance'}

@dataclass
class Run:
    lift: int = 100
    rockets: int = 5
    distance: int = 0
    streak: int = 0
    bubble: bool = False
    reviews: int = 0
    phase: str = 'flying'
    level: int = 0
    run_id: int = 1
    new_best: bool = False
    end_reason: str = ''

@dataclass
class Game:
    distance: Run = field(default_factory=Run)
    journey: Run = field(default_factory=Run)
    seeds: int = 0
    reviews: int = 0
    total_distance: int = 0
    best_distance: int = 0
    completed_stops: int = 0
    journeys_completed: int = 0

def card_kind(card_type: int) -> str:
    return 'new' if card_type == 0 else 'learning' if card_type in (1, 3) else 'review'

def fresh_run(mode: str, level: int = 0, run_id: int = 1) -> Run:
    rockets = LEVELS[level]['rockets'] if mode == 'journey' else BALANCE['distance_rockets']
    return Run(lift=BALANCE['initial_lift'], rockets=rockets, level=level, run_id=run_id)

def _finish(game: Game, run: Run, reason: str) -> None:
    run.phase, run.end_reason = 'finished', reason
    run.new_best = run.distance > game.best_distance
    game.best_distance = max(game.best_distance, run.distance)

def finish_flight(game: Game) -> tuple[Game, dict | None]:
    if game.distance.phase != 'flying' or game.distance.reviews == 0:
        return game, None
    state = deepcopy(game)
    _finish(state, state.distance, 'manual')
    return state, {'pose': 'celebrate', 'kind': 'finish', 'mode': 'distance',
                   'message': f'Great job! You flew {state.distance.distance:,} m', 'finished': True}

def review(game: Game, rating: int, kind: str, mode: str = 'distance') -> tuple[Game, dict]:
    if type(rating) is not int or rating not in (1, 2, 3, 4) or kind not in KINDS or mode not in MODES:
        raise ValueError('A committed rating, card category, and game mode are required')
    state = deepcopy(game)
    run = getattr(state, mode)
    new_run = run.phase != 'flying'
    if run.phase != 'flying':
        level = run.level + 1 if run.phase == 'level_clear' else 0 if run.phase == 'journey_clear' else run.level
        run = fresh_run(mode, level, run.run_id + 1)
        setattr(state, mode, run)
    rule = BALANCE['cards'][kind]
    effect = {'mode': mode, 'pose': 'glide', 'kind': 'neutral', 'rocket_used': False,
              'finished': False, 'new_run': new_run, 'lift_before': run.lift, 'card_kind': kind}
    travelled, earned = BALANCE['base_metres'], 0
    state.reviews += 1
    run.reviews += 1
    if rating != 1:
        earned = rule['seeds']
        travelled += rule['bonus']
        run.lift = min(BALANCE['max_lift'], run.lift + rule['boost'])
        run.streak += 1
        effect.update(pose='flap', kind='success', message=f'+{travelled} m · +{earned} seeds')
        if run.streak % 10 == 5:
            travelled += BALANCE['tailwind_metres']
            effect.update(pose='boost', message='Tailwind! +100 bonus metres')
        elif run.streak % 10 == 0:
            run.bubble = True
            effect.update(pose='shield', message='Bubble ready · your next dip is covered')
    else:
        penalty = rule['penalty']
        if penalty and run.bubble:
            run.bubble = False
            effect.update(pose='shield', message='Bubble caught you · lift and streak kept')
        else:
            run.lift = max(0, run.lift - penalty)
            if kind == 'review':
                run.streak = 0
            effect.update(pose='shield' if kind == 'new' else 'wobble',
                          message='New-card shield · keep learning' if kind == 'new' else
                          'A small learning dip · streak kept' if kind == 'learning' else 'A little dip · another gust is coming')
    previous_milestone = run.distance // 500
    run.distance += travelled
    if mode == 'distance' and run.distance // 500 > previous_milestone:
        effect['milestone'] = run.distance // 500 * 500
    state.total_distance += travelled
    state.seeds += earned
    effect.update(distance_earned=travelled, seeds_earned=earned, lift_after=run.lift)
    # A last-card arrival wins before spending a rescue, including at zero lift.
    if mode == 'journey' and run.reviews >= LEVELS[run.level]['reviews']:
        state.completed_stops = max(state.completed_stops, run.level + 1)
        run.phase = 'journey_clear' if run.level == len(LEVELS) - 1 else 'level_clear'
        if run.phase == 'journey_clear':
            state.journeys_completed += 1
        effect.update(pose='celebrate', kind='delivery', finished=True, delivery=run.level + 1,
                      message='Journey complete! The letters found their way.' if run.phase == 'journey_clear' else
                      f'Letter delivered · {LEVELS[run.level]["name"]} is lit')
    elif run.lift <= 0:
        if run.rockets > 0:
            run.rockets -= 1
            run.lift = BALANCE['initial_lift']
            effect.update(pose='rescue', rocket_used=True, message=f'Rocket rescue! {run.rockets} remaining')
        else:
            if mode == 'distance':
                _finish(state, run, 'rockets')
            else:
                run.phase, run.end_reason = 'defeat', 'rockets'
            effect.update(pose='celebrate', kind='finish', finished=True,
                          message=f'Great job! You flew {run.distance:,} m' if mode == 'distance' else
                          'Good effort! Your seeds and earlier deliveries are safe.')
    return state, effect

def settings_from(value: dict) -> dict:
    result = dict(DEFAULT_SETTINGS)
    for key in ('enabled', 'timer', 'sound', 'reduced_motion'):
        if type(value.get(key)) is bool:
            result[key] = value[key]
    if type(value.get('seconds')) is int and 3 <= value['seconds'] <= 120:
        result['seconds'] = value['seconds']
    if value.get('mode') in MODES:
        result['mode'] = value['mode']
    return result

def load_game(value: dict) -> Game:
    result = Game()
    for mode in MODES:
        source, run = value[mode], Run()
        for item in fields(Run):
            current = source.get(item.name, getattr(run, item.name))
            if item.name in ('bubble', 'new_best'):
                if type(current) is not bool:
                    raise ValueError('Invalid run flag')
            elif item.name in ('phase', 'end_reason'):
                if type(current) is not str:
                    raise ValueError('Invalid run label')
            elif type(current) is not int or current < 0:
                raise ValueError('Invalid run counter')
            setattr(run, item.name, current)
        if run.lift > 100 or run.rockets > 5 or run.level >= len(LEVELS) or run.phase not in PHASES:
            raise ValueError('Invalid run state')
        if mode == 'distance' and run.phase not in ('flying', 'finished'):
            raise ValueError('Invalid distance phase')
        setattr(result, mode, run)
    for item in fields(Game):
        if item.name in MODES:
            continue
        current = value.get(item.name, 0)
        if type(current) is not int or current < 0:
            raise ValueError('Invalid game counter')
        setattr(result, item.name, current)
    if result.completed_stops > len(LEVELS):
        raise ValueError('Invalid story progress')
    return result

class Ledger:
    """Replay reviews and anchored finishes; Anki's revlog remains authoritative."""
    def __init__(self) -> None:
        self.base = Game()
        self.events: list[dict] = []
        self.settings = dict(DEFAULT_SETTINGS)
        self.equipped: list[str] = []
        self.letters_read: list[int] = []
        self.load_warning = ''
        self._cached: Game | None = None

    @property
    def state(self) -> Game:
        if self._cached is None:
            result = deepcopy(self.base)
            for event in self.events:
                if not event['active']:
                    continue
                if event['type'] == 'review':
                    result, _ = review(result, event['rating'], event['card_kind'], event['mode'])
                else:
                    result, _ = finish_flight(result)
            self._cached = result
        return deepcopy(self._cached)

    @property
    def review_ids(self) -> list[int]:
        return [event['id'] for event in self.events if event['type'] == 'review']

    def commit(self, revlog_id: int, cid: int, rating: int, kind: str, mode: str | None = None) -> dict | None:
        mode = mode or self.settings['mode']
        if revlog_id <= 0 or revlog_id in self.review_ids:
            return None
        next_state, effect = review(self.state, rating, kind, mode)
        self.events.append({'type': 'review', 'rules_version': RULES_VERSION, 'id': revlog_id, 'cid': cid,
                            'rating': rating, 'card_kind': kind, 'mode': mode, 'active': True})
        self._cached = next_state
        return effect

    def finish(self) -> dict | None:
        if self.settings['mode'] != 'distance':
            return None
        next_state, effect = finish_flight(self.state)
        if effect is None:
            return None
        anchor = next((e['id'] for e in reversed(self.events)
                       if e['type'] == 'review' and e['active'] and e['mode'] == 'distance'), None)
        self.events.append({'type': 'finish', 'rules_version': RULES_VERSION, 'anchor': anchor,
                            'mode': 'distance', 'active': True})
        self._cached = next_state
        return effect

    def reconcile(self, existing_ids: Iterable[int]) -> bool:
        existing, changed = set(existing_ids), False
        for event in self.events:
            active = event['id'] in existing if event['type'] == 'review' else event['anchor'] is None or event['anchor'] in existing
            changed |= event['active'] != active
            event['active'] = active
        if changed:
            self._cached = None
        return changed

    def compact(self) -> None:
        self.base = self.state
        self.events = []
        self._cached = deepcopy(self.base)

    def payload(self) -> dict:
        state = self.state
        unlocked = [key for key, cost in COSMETICS.items() if state.seeds >= cost]
        return {'game': asdict(state), 'mode': self.settings['mode'],
                'flight': asdict(getattr(state, self.settings['mode'])), 'settings': dict(self.settings),
                'seeds': state.seeds, 'best_distance': state.best_distance, 'completed_stops': state.completed_stops,
                'unlocked': unlocked, 'equipped': [k for k in self.equipped if k in unlocked],
                'letters_read': [n for n in self.letters_read if n <= state.completed_stops]}

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        value = {'schema': 2, 'base': asdict(self.base), 'events': self.events, 'settings': self.settings,
                 'equipped': self.equipped, 'letters_read': self.letters_read}
        temporary = path.with_suffix('.tmp')
        with temporary.open('w', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False, separators=(',', ':'))
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)

    @classmethod
    def load(cls, path: Path, resolve_ids: Callable | None = None) -> 'Ledger':
        result = cls()
        if not path.exists():
            return result
        try:
            value = json.loads(path.read_text(encoding='utf-8'))
            if value.get('schema') == 1:
                try:
                    from . import legacy_v1
                except ImportError:
                    import legacy_v1
                previous = legacy_v1.Ledger.load(path)
                if previous.load_warning:
                    result.load_warning = previous.load_warning
                    return result
                if resolve_ids and previous.events:
                    previous.reconcile(resolve_ids([e['id'] for e in previous.events]))
                old = previous.state
                result.base.seeds, result.base.reviews = old.seeds, old.reviews
                result.base.total_distance = old.total_distance
                completed = min(4, old.total_distance // 1000)
                result.base.completed_stops = completed
                if completed < 4:
                    fraction = old.total_distance % 1000 / 1000
                    result.base.journey = fresh_run('journey', completed)
                    result.base.journey.reviews = int(fraction * LEVELS[completed]['reviews'])
                    result.base.journey.distance = old.total_distance % 1000
                else:
                    result.base.journey = fresh_run('journey', 3)
                    result.base.journey.phase = 'journey_clear'
                    result.base.journey.reviews = LEVELS[3]['reviews']
                    result.base.journeys_completed = max(1, old.total_distance // 4000)
                result.settings = settings_from(previous.settings)
                result.equipped, result.letters_read = previous.equipped[:], previous.letters_read[:]
                backup = path.with_suffix('.v1-backup.json')
                if not backup.exists():
                    shutil.copy2(path, backup)
                return result
            if value.get('schema') != 2:
                raise ValueError('Unrecognised save format')
            result.base = load_game(value['base'])
            events, seen = value.get('events', []), set()
            for event in events:
                if type(event['active']) is not bool or event['rules_version'] != RULES_VERSION or event['mode'] not in MODES:
                    raise ValueError('Invalid journal context')
                if event['type'] == 'review':
                    if (type(event['id']) is not int or event['id'] <= 0 or event['id'] in seen or
                            type(event['cid']) is not int or event['cid'] <= 0 or
                            type(event['rating']) is not int or event['rating'] not in (1, 2, 3, 4) or event['card_kind'] not in KINDS):
                        raise ValueError('Invalid review event')
                    seen.add(event['id'])
                elif event['type'] != 'finish' or event['mode'] != 'distance' or (event['anchor'] is not None and event['anchor'] not in seen):
                    raise ValueError('Invalid finish anchor')
            result.events = events
            result.settings = settings_from(value.get('settings', {}))
            result.equipped = [key for key in value.get('equipped', []) if key in COSMETICS]
            result.letters_read = [n for n in value.get('letters_read', []) if type(n) is int and 0 <= n <= 4]
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            result = cls()
            backup = path.with_suffix('.unreadable.json')
            if backup.exists():
                backup = path.with_name(path.stem + f'.unreadable-{time.time_ns()}.json')
            path.replace(backup)
            result.load_warning = f'Your previous save was preserved at {backup.name} for repair.'
        return result
