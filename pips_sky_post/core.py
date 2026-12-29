"""Pure two-mode rules and an undo-aware, profile-local event journal."""
from __future__ import annotations
from copy import deepcopy
from dataclasses import asdict, dataclass, field, fields
import json
import math
import os
from pathlib import Path
import shutil
import time
from typing import Callable, Iterable
try:
    from .content import BALANCE, BALANCES, BOSSES, BOSSES_BY_VERSION, COSMETICS, LEVELS, LEVELS_BY_VERSION, RULES_VERSION, unlocked_items, equipment
except ImportError:
    from content import BALANCE, BALANCES, BOSSES, BOSSES_BY_VERSION, COSMETICS, LEVELS, LEVELS_BY_VERSION, RULES_VERSION, unlocked_items, equipment

try:
    from .pickups import resolve as resolve_pickup
    from . import route_flight, glide_pickups
except ImportError:
    from pickups import resolve as resolve_pickup
    import route_flight, glide_pickups

MODES = ('distance', 'journey')
KINDS = ('new', 'learning', 'review', 'overdue')
PHASES = ('ready', 'grounded', 'flying', 'landed', 'finished', 'level_clear', 'journey_clear', 'defeat')
DEFAULT_SETTINGS = {'enabled': True, 'timer': True, 'seconds': 15, 'seconds_default_version': 17, 'sound': False,
                    'reduced_motion': False, 'mode': 'distance', 'music': False, 'audio_muted': False,
                    'sound_volume': 35, 'music_volume': 18}

@dataclass
class Run:
    lift: float = 100
    peak_lift: float = 100
    rockets: int = 2
    distance: int = 0
    streak: int = 0
    gust_streak: int = 0
    bubble: bool = False
    full_shield: bool = False
    warmth: int = 0
    pickup_cards: int = 0
    pickup_index: int = 0
    pickup_kind: str = ''
    pickup_distance: float = 0
    pickup_height: float = 0
    pickup_age: int = 0
    reviews: int = 0
    phase: str = 'flying'
    level: int = 0
    run_id: int = 1
    new_best: bool = False
    end_reason: str = ''
    boss: str = ''
    boss_combo: int = 0
    boss_hits: int = 0
    dragon_defeated: bool = False
    alien_defeated: bool = False

@dataclass
class Game:
    distance: Run = field(default_factory=lambda: fresh_run('distance'))
    journey: Run = field(default_factory=lambda: fresh_run('journey'))
    seeds: int = 0
    reviews: int = 0
    total_distance: int = 0
    best_distance: int = 0
    completed_stops: int = 0
    journeys_completed: int = 0
    dragon_wins: int = 0
    alien_wins: int = 0

def card_kind(card_type: int) -> str:
    return 'new' if card_type == 0 else 'learning' if card_type in (1, 3) else 'review'

def fresh_run(mode: str, level: int = 0, run_id: int = 1, rules_version: int = RULES_VERSION) -> Run:
    balance = BALANCES[rules_version]
    rockets = LEVELS_BY_VERSION[rules_version][level]['rockets'] if mode == 'journey' else balance['distance_rockets']
    return Run(lift=0 if rules_version>=8 else balance['initial_lift'], peak_lift=0 if rules_version>=8 else balance['initial_lift'], phase='ready' if rules_version>=8 else 'flying', rockets=rockets, level=level, run_id=run_id)

def _finish(game: Game, run: Run, reason: str) -> None:
    run.phase, run.end_reason = 'finished', reason
    run.pickup_kind = ''
    run.new_best = run.distance > game.best_distance
    game.best_distance = max(game.best_distance, run.distance)

def apply_single_life(game: Game) -> None:
    # Earlier journals retain their original rescue rules when replayed.
    # Once the current rules apply, an old grounded run ends safely.
    for mode in MODES:
        run = getattr(game, mode)
        run.rockets = 0
        if run.phase == 'grounded':
            if mode == 'distance':
                _finish(game, run, 'rockets')
            else:
                run.end_reason = 'rockets'
                run.pickup_kind = ''
            run.phase = 'landed'


def finish_flight(game: Game) -> tuple[Game, dict | None]:
    if game.distance.phase not in ('flying', 'grounded') or game.distance.reviews == 0:
        return game, None
    state = deepcopy(game)
    _finish(state, state.distance, 'manual')
    return state, {'pose': 'celebrate', 'kind': 'finish', 'mode': 'distance',
                   'message': f'Great job! You flew {state.distance.distance:,} m', 'finished': True}

def quantize(value: float) -> float:
    return math.floor(value * 1000 + .5) / 1000


def project_flight(run: Run, kind: str, glide_seconds: float = 0,
                   rules_version: int = RULES_VERSION) -> dict:
    if kind not in KINDS or type(rules_version) is not int or rules_version not in BALANCES:
        raise ValueError('Unsupported flight context')
    if kind not in BALANCES[rules_version]['cards']:
        raise ValueError('Unsupported card category for these rules')
    if type(glide_seconds) not in (int, float) or not math.isfinite(glide_seconds) or glide_seconds < 0:
        raise ValueError('A nonnegative active glide duration is required')
    balance, rule = BALANCES[rules_version], BALANCES[rules_version]['cards'][kind]
    waiting=rules_version>=8 and run.phase in ('ready','grounded')
    lift = run.lift if waiting else quantize(max(0, run.lift - rule.get('glide_per_second', 0) * glide_seconds))
    glide = None
    if rules_version >= 16:
        glide = glide_pickups.project(run, glide_seconds, rule.get('glide_per_second', 0), route_flight.targets(run, balance['maneuver']), balance['glide_pickups'], balance['pickups'])
        lift = glide['lift']
    raw = quantize(max(rule['penalty'], lift * rule.get('penalty_fraction', 0)))
    if rules_version>=8 and run.boss and not waiting:
        bosses=BOSSES_BY_VERSION[rules_version]
        raw=quantize(max(raw,max(bosses['strike_lift'],lift*bosses['strike_fraction'])*bosses['card_factor'][kind]))
    if waiting:raw=0
    if rules_version >= 14 and (glide['warmth'] if glide else run.warmth):
        raw = quantize(raw * balance['pickups']['warm_damage'])
    absorbed = raw if rules_version >= 14 and (glide['full_shield'] if glide else run.full_shield) else min(raw, balance.get('bubble_absorb', raw)) if run.bubble else 0
    result = {'lift': lift, 'fall': quantize(max(0, run.lift - lift)),
              'raw_penalty': raw, 'miss_penalty': quantize(raw - absorbed)}
    if glide is not None:result['glide'] = glide
    return result


def metres(lift: float) -> str:
    return f'{math.floor(lift * 100 + .5) / 10:,.1f}'.rstrip('0').rstrip('.')


def _review_airborne(game: Game, rating: int, kind: str, mode: str = 'distance',
           rules_version: int = RULES_VERSION, glide_seconds: float = 0, launched: bool = False, timed: bool = True) -> tuple[Game, dict]:
    if type(rating) is not int or rating not in (1, 2, 3, 4) or kind not in KINDS or mode not in MODES:
        raise ValueError('A committed rating, card category, and game mode are required')
    if type(rules_version) is not int or rules_version not in BALANCES:
        raise ValueError('Unsupported review rules version')
    balance = BALANCES[rules_version]
    state = deepcopy(game)
    run = getattr(state, mode)
    new_run = run.phase != 'flying'
    if new_run:
        level = run.level + 1 if run.phase == 'level_clear' else 0 if run.phase == 'journey_clear' else run.level
        run = fresh_run(mode, level, run.run_id + 1, rules_version)
        setattr(state, mode, run)
    rule, frame = balance['cards'][kind], project_flight(run, kind, glide_seconds, rules_version)
    before = run.lift
    glide = frame.get('glide')
    if glide:
        run.warmth, run.full_shield = glide['warmth'], glide['full_shield']
    boost = quantize(rule['boost'] * (balance['pickups']['warm_gain'] if rules_version >= 14 and run.warmth and not launched else 1))
    effect = {'mode': mode, 'pose': 'glide', 'kind': 'neutral', 'rocket_used': False,
              'finished': False, 'new_run': new_run, 'lift_before': before, 'card_kind': kind}
    if rules_version >= 6:
        effect.update(glide_seconds=glide_seconds, fall=frame['fall'], rise=0, lift_at_rating=frame['lift'])
    run.lift = quantize(frame['lift'] + (glide['fan_remaining'] if glide else 0))
    travelled, earned = balance['base_metres'] + (glide['metres'] if glide else 0), 0
    if glide:
        effect.update(glide_events=glide['events'], glide_metres=glide['metres'])
    state.reviews += 1
    run.reviews += 1
    if rating != 1:
        if rules_version >= 15 and not launched and frame['lift'] > 0:
            turn = route_flight.turn(kind, glide_seconds, timed, balance['maneuver'])
            boost = quantize(boost + turn['lift'])
            travelled += turn['metres']
            effect.update(maneuver='swoop' if turn['aligned'] else 'glide', turn_aligned=turn['aligned'], assisted=not timed)
        earned = rule['seeds']
        travelled += rule['bonus']
        lifted = run.lift + boost
        run.lift = quantize(lifted if balance['max_lift'] is None else min(balance['max_lift'], lifted))
        run.streak += 1
        message = f'+{travelled} m · +{earned} seeds'
        if rules_version >= 6:
            effect['rise'] = boost
            net = quantize(abs(run.lift - before))
            sign = '+' if run.lift >= before else '−'
            message = f'↓{metres(frame["fall"])} m glide · ↑{metres(boost)} m boost · net {sign}{metres(net)} m'
        effect.update(pose='flap', kind='success', message=message)
        if rules_version < 13 and run.streak % 10 == 5:
            travelled += balance['tailwind_metres']
            message = f'↑{metres(boost)} m · Tailwind! +100 m ahead' if rules_version >= 6 else 'Tailwind! +100 bonus metres'
            effect.update(pose='boost', message=message)
        elif run.streak % 10 == 0:
            run.bubble = True
            message = f'↑{metres(boost)} m · Bubble softens your next dip' if rules_version >= 6 else 'Bubble ready · your next dip is covered'
            effect.update(pose='shield', message=message)
    else:
        guarded = rules_version >= 14 and frame['raw_penalty'] > 0 and run.full_shield
        cushioned = frame['raw_penalty'] > 0 and run.bubble and not guarded
        run.lift = quantize(max(0, run.lift - frame['miss_penalty']))
        if guarded:
            run.full_shield = False
            effect.update(pose='shield', shield_used=True, message='Full shield caught the fall · streak kept')
        elif cushioned:
            run.bubble = False
            message = f'Bubble softened dip · −{metres(frame["miss_penalty"])} m · streak kept' if rules_version >= 6 else 'Bubble caught you · lift and streak kept'
            effect.update(pose='shield', message=message)
        else:
            if kind in ('review', 'overdue'):
                run.streak = 0
            message = ('New-card shield · keep practising · streak kept' if rules_version>=9 else f'New-card dip · −{metres(frame["miss_penalty"])} m · streak kept' if rules_version >= 8 else 'New-card grace · no extra miss penalty' if rules_version >= 6 else 'New-card shield · keep learning') if kind == 'new' else (
                f'Learning dip · −{metres(frame["miss_penalty"])} m · streak kept' if kind == 'learning' else
                f'−{metres(frame["miss_penalty"])} m dip · find the next gust' if rules_version >= 6 else 'A little dip · another gust is coming')
            effect.update(pose='shield' if kind == 'new' else 'wobble', message=message)
    if rules_version >= 15:
        effect['maneuver_span'] = travelled
    if rules_version >= 13:
        pickup = balance['wind_pickup']
        waiting_pickup = run.gust_streak == pickup['chain']
        if rating == 1:
            run.gust_streak = 0
            if waiting_pickup: effect['gust_event'] = 'missed'
        elif waiting_pickup:
            if rules_version >= 15:
                # The charge is released by an actual course collision below.
                run.gust_streak = 1 if frame['lift'] > 0 else 0
                effect['gust_event'] = 'missed'
                if effect.get('turn_aligned') and frame['lift'] > 0:
                    effect['wind_metres'] = pickup['metres']
            else:
                collected = frame['lift'] > 0 and glide_seconds < pickup['seconds']
                run.gust_streak = 0 if collected or frame['lift'] <= 0 else 1
                effect['gust_event'] = 'collected' if collected else 'missed'
                if collected:
                    travelled += pickup['metres']
                    effect.update(pose='boost', message=f'Wind rush! +{pickup["metres"]} m ahead')
        else:
            run.gust_streak = run.gust_streak + 1 if frame['lift'] > 0 else 0
            if run.gust_streak == pickup['chain']: effect['gust_event'] = 'appeared'
    if rules_version >= 14:
        if not launched:
            run.warmth = max(0, run.warmth - 1)
        if rules_version >= 15:
            travelled = route_flight.resolve(run, frame, travelled, kind, rating, effect, balance['maneuver'], balance['pickups'], timed, launched)
        else:
            resolve_pickup(run, frame, travelled, kind, effect, balance['pickups'], eligible=not launched)
        run.lift = quantize(run.lift)
    if rules_version >= 6:
        run.peak_lift = max(run.peak_lift, run.lift)
    previous_milestone = run.distance // 500
    run.distance += travelled
    if mode == 'distance' and run.distance // 500 > previous_milestone:
        effect['milestone'] = run.distance // 500 * 500
    state.total_distance += travelled
    state.seeds += earned
    effect.update(distance_earned=travelled, seeds_earned=earned, lift_after=run.lift)
    if mode == 'journey' and run.reviews >= LEVELS[run.level]['reviews']:
        state.completed_stops = max(state.completed_stops, run.level + 1)
        run.phase = 'journey_clear' if run.level == len(LEVELS) - 1 else 'level_clear'
        if run.phase == 'journey_clear':
            state.journeys_completed += 1
        effect.update(pose='celebrate', kind='delivery', finished=True, delivery=run.level + 1,
                      message='Journey complete! The letters found their way.' if run.phase == 'journey_clear' else
                      f'Letter delivered · {LEVELS[run.level]["name"]} is lit')
    elif run.lift <= 0 or rules_version >= 6 and frame['lift'] <= 0:
        run.lift = 0
        if rules_version>=8 and run.rockets>0 and rating==1:
            run.phase='grounded'
            effect.update(pose='gear',kind='grounded',message='Jetpack ready · recall a card to relaunch')
        elif run.rockets > 0:
            run.rockets -= 1
            run.lift = balance['initial_lift']
            effect.update(pose='rescue', rocket_used=True, message=f'Rocket rescue! {run.rockets} remaining')
        else:
            if mode == 'distance':
                _finish(state, run, 'rockets')
            else:
                run.phase, run.end_reason = 'defeat', 'rockets'
            if rules_version >= 15:
                run.phase = 'landed'
            effect.update(pose='celebrate', kind='finish', finished=True,
                          message='Safe landing · recall a card to reveal your score' if rules_version >= 15 else
                          f'Great job! You flew {run.distance:,} m' if mode == 'distance' else
                          'Good effort! Your seeds and earlier deliveries are safe.')
    if rules_version >= 14 and run.phase != 'flying':
        run.pickup_kind = ''
    if rules_version >= 6:
        effect['lift_after'] = run.lift
    if rules_version >= 15 and not launched and effect['kind'] == 'success':
        net = quantize(abs(run.lift - before))
        sign = '+' if run.lift >= before else '−'
        wind = 'Wind rush · ' if effect.get('gust_event') == 'collected' else ''
        effect['message'] = f'{wind}↓{metres(frame["fall"])} m glide · ↑{metres(boost)} m boost · net {sign}{metres(net)} m'
    return state, effect

def review(game: Game, rating: int, kind: str, mode: str = 'distance',
           rules_version: int = RULES_VERSION, glide_seconds: float = 0, timed: bool = True) -> tuple[Game, dict]:
    if type(rules_version) is not int or rules_version not in BALANCES:raise ValueError('Unsupported review rules version')
    if kind not in BALANCES[rules_version]['cards']:
        raise ValueError('Unsupported card category for these rules')
    if rules_version < 8:
        return _review_airborne(game,rating,kind,mode,rules_version,glide_seconds)
    if type(rating) is not int or rating not in (1,2,3,4) or mode not in MODES:
        raise ValueError('Invalid review')
    if type(timed) is not bool:
        raise ValueError('Invalid timing mode')
    balance,bosses=BALANCES[rules_version],BOSSES_BY_VERSION[rules_version]
    state=deepcopy(game)
    if rules_version >= 17:
        apply_single_life(state)
    run=getattr(state,mode);new_run=run.phase in ('finished','level_clear','journey_clear','defeat')
    if rules_version >= 15 and run.phase == 'landed':
        state.reviews += 1
        earned = balance['cards'][kind]['seeds'] if rating != 1 else 0
        state.seeds += earned
        if rating != 1:
            run.phase = 'finished' if mode == 'distance' else 'defeat'
        return state, {'mode':mode,'pose':'celebrate','kind':'score' if rating != 1 else 'waiting',
                       'new_run':False,'rocket_used':False,'finished':True,'seeds_earned':earned,
                       'message':'Your flight score is ready' if rating != 1 else 'Pip is safe · recall a card to see your score'}
    if new_run and rules_version >= 14 and rating == 1:
        state.reviews += 1
        return state, {'mode':mode,'pose':'celebrate','kind':'waiting','new_run':False,
                       'rocket_used':False,'finished':True,'message':'Recall a card to return to the launchpad'}
    if new_run:
        previous=run
        level=run.level+1 if run.phase=='level_clear' else 0 if run.phase=='journey_clear' else run.level
        run=fresh_run(mode,level,run.run_id+1,rules_version)
        if mode=='journey' and (previous.phase=='level_clear' or previous.phase=='journey_clear' and previous.boss):
            for key in ('boss','boss_combo','boss_hits','dragon_defeated','alien_defeated'):setattr(run,key,getattr(previous,key))
        if rules_version>=13 and mode=='journey' and previous.phase=='level_clear':run.gust_streak=previous.gust_streak
        if rules_version >= 14:
            if mode == 'journey' and previous.phase == 'level_clear':
                for key in ('warmth','full_shield','pickup_cards','pickup_index'):
                    setattr(run,key,getattr(previous,key))
            state.reviews += 1
            run.reviews += 1
            state.seeds += balance['cards'][kind]['seeds']
            setattr(state,mode,run)
            return state, {'mode':mode,'pose':'prepare','kind':'ready','new_run':True,
                           'rocket_used':False,'finished':False,'distance_earned':0,
                           'seeds_earned':balance['cards'][kind]['seeds'],
                           'message':'Launchpad ready · your next recall launches Pip'}
        setattr(state,mode,run)
    if rules_version>=9:run.rockets=min(run.rockets,2)
    frame=project_flight(run,kind,glide_seconds,rules_version)
    active_boss=run.boss
    if run.phase in ('ready','grounded'):
        ready=run.phase=='ready'
        if rating==1:
            if rules_version>=13:run.gust_streak=0
            state.reviews+=1;run.reviews+=1
            if kind in ('review','overdue'):run.streak=0
            effect={'mode':mode,'pose':'ready' if ready else 'gear','kind':'waiting','rocket_used':False,'finished':False,'new_run':new_run,'first_launch':False,'lift_before':0,'card_kind':kind,'glide_seconds':glide_seconds,'fall':0,'rise':0,'lift_at_rating':0,'distance_earned':0,'seeds_earned':0,'lift_after':0,'message':'First recall launches Pip' if ready else 'Jetpack ready · recall a card to relaunch'}
        else:
            if not ready and run.rockets<=0:raise ValueError('A grounded flight needs a rescue')
            if not ready:run.rockets-=1
            run.phase='flying';run.lift=balance['initial_lift']-balance['cards'][kind]['boost']
            state,effect=_review_airborne(state,rating,kind,mode,rules_version,0,launched=True,timed=timed)
            run=getattr(state,mode)
            effect.update(new_run=new_run,first_launch=ready,rocket_used=not ready,lift_before=0,lift_at_rating=0,glide_seconds=glide_seconds,fall=0,rise=balance['initial_lift'])
            if not effect['finished']:effect.update(pose='launch' if ready else 'rescue',message='Takeoff! Your first recall lit the rocket' if ready else f'Jetpack rescue! {run.rockets} rockets remaining')
    else:
        state,effect=_review_airborne(state,rating,kind,mode,rules_version,glide_seconds,timed=timed)
        run=getattr(state,mode)
    if active_boss:
        spec=bosses[active_boss]
        if rating==1:
            run.boss_combo=0
            effect.update(boss_event='strike',boss_name=active_boss)
            if run.phase=='flying':effect['message']='New-card shield · combo reset' if rules_version>=9 and kind=='new' else f'{spec["name"]} struck · combo reset'
        else:
            run.boss_combo+=bosses.get('recall_charge', {}).get(kind, 1)
            if run.boss_combo>=spec['combo']:
                run.boss_combo=0;run.boss_hits+=1
                effect.update(boss_event='hit',boss_name=active_boss,message=f'Hit! {spec["name"]} · {run.boss_hits} / {spec["hits"]}')
                if run.boss_hits>=spec['hits']:
                    setattr(run,active_boss+'_defeated',True);setattr(state,active_boss+'_wins',getattr(state,active_boss+'_wins')+1)
                    run.boss='';run.boss_hits=0
                    if rules_version >= 14 and getattr(state,active_boss+'_wins') == 1:
                        effect['wardrobe_unlock'] = 'dragon' if active_boss == 'dragon' else 'star'
                    effect.update(boss_event='victory',message=f'{spec["name"]} defeated! A new stamp for your post')
    elif run.phase=='flying':
        route=run.distance+([0,2000,4500,7500][run.level] if mode=='journey' else 0)
        boss='alien' if not run.alien_defeated and run.lift*10>=bosses['alien']['height'] else 'dragon' if not run.dragon_defeated and route>=bosses['dragon']['distance'] else ''
        if boss:
            run.boss=boss;run.boss_combo=run.boss_hits=0
            effect.update(boss_event='appeared',boss_name=boss,message=(f'{bosses[boss]["name"]} ahead · fill the hit meter' if rules_version>=11 else f'{bosses[boss]["name"]} ahead · 10 recalls make a hit'))
    return state,effect


def restart_flight(game: Game, mode: str, rules_version: int = RULES_VERSION) -> tuple[Game, dict | None]:
    if mode not in MODES:raise ValueError('Invalid mode')
    state=deepcopy(game)
    if rules_version >= 17:
        apply_single_life(state)
    run=getattr(state,mode)
    if mode=='distance' and run.distance and run.phase!='finished':_finish(state,run,'restart')
    level=run.level+1 if run.phase=='level_clear' else 0 if run.phase=='journey_clear' else run.level
    setattr(state,mode,fresh_run(mode,level,run.run_id+1,rules_version))
    return state,{'mode':mode,'pose':'prepare','kind':'restart','message':'Launchpad ready · your first recall launches Pip'}

def settings_from(value: dict) -> dict:
    result = dict(DEFAULT_SETTINGS)
    for key in ('enabled', 'timer', 'sound', 'music', 'audio_muted', 'reduced_motion'):
        if type(value.get(key)) is bool:
            result[key] = value[key]
    if type(value.get('seconds')) is int and 3 <= value['seconds'] <= 120:
        seconds = value['seconds']
        version = value.get('seconds_default_version')
        legacy_default = 12 if version == 16 else 10
        if version == DEFAULT_SETTINGS['seconds_default_version'] or seconds != legacy_default:
            result['seconds'] = seconds
    for key, maximum in (('sound_volume', 400), ('music_volume', 100)):
        if type(value.get(key)) is int and 0 <= value[key] <= maximum:
            result[key] = value[key]
    if value.get('mode') in MODES:
        result['mode'] = value['mode']
    return result

def load_game(value: dict) -> Game:
    result = Game()
    for mode in MODES:
        source, run = value[mode], Run()
        for item in fields(Run):
            current = source.get(item.name, getattr(run, item.name))
            if item.name in ('bubble', 'full_shield', 'new_best', 'dragon_defeated', 'alien_defeated'):
                if type(current) is not bool:
                    raise ValueError('Invalid run flag')
            elif item.name in ('phase', 'end_reason', 'boss', 'pickup_kind'):
                if type(current) is not str:
                    raise ValueError('Invalid run label')
            elif item.name in ('lift', 'peak_lift', 'pickup_distance', 'pickup_height'):
                if type(current) not in (int, float) or not math.isfinite(current) or current < 0:
                    raise ValueError('Invalid lift')
            elif type(current) is not int or current < 0:
                raise ValueError('Invalid run counter')
            setattr(run, item.name, current)
        if run.rockets > 5 or run.level >= len(LEVELS) or run.phase not in PHASES:
            raise ValueError('Invalid run state')
        if mode == 'distance' and run.phase not in ('ready', 'grounded', 'flying', 'landed', 'finished'):
            raise ValueError('Invalid distance phase')
        run.peak_lift = max(run.peak_lift, run.lift)
        if run.boss not in ('','dragon','alien') or run.boss_hits>3 or run.boss_combo>10 or run.gust_streak>4:
            raise ValueError('Invalid encounter state')
        if run.pickup_kind not in ('','lantern','fan','shield') or run.warmth > 2 or run.pickup_age > 3:
            raise ValueError('Invalid pickup state')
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
    def __init__(self, rules_version: int = RULES_VERSION) -> None:
        self.rules_version=rules_version
        self.base = Game(distance=fresh_run('distance',rules_version=rules_version),journey=fresh_run('journey',rules_version=rules_version))
        self.events: list[dict] = []
        self.settings = dict(DEFAULT_SETTINGS)
        self.equipped: list[str] = []
        self.legacy_unlocks: list[str] = []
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
                    result, _ = review(result, event['rating'], event['card_kind'], event['mode'], event['rules_version'], event.get('glide_seconds', 0), event.get('timed', True))
                elif event['type']=='restart':
                    result, _ = restart_flight(result,event['mode'],event['rules_version'])
                else:
                    result, _ = finish_flight(result)
            if self.rules_version >= 17:
                apply_single_life(result)
            elif self.rules_version>=9:
                for mode in MODES:
                    run=getattr(result,mode)
                    run.rockets=min(run.rockets,2)
            self._cached = result
        return deepcopy(self._cached)

    @property
    def review_ids(self) -> list[int]:
        return [event['id'] for event in self.events if event['type'] == 'review']

    def commit(self, revlog_id: int, cid: int, rating: int, kind: str, mode: str | None = None, glide_seconds: float = 0, overdue_days: int = 0, timed: bool = True) -> dict | None:
        mode = mode or self.settings['mode']
        if revlog_id <= 0 or revlog_id in self.review_ids:
            return None
        if type(overdue_days) is not int or overdue_days < 0 or kind == 'overdue' and overdue_days < 60:
            raise ValueError('Invalid overdue context')
        next_state, effect = review(self.state, rating, kind, mode, self.rules_version, glide_seconds, timed)
        self.events.append({'type': 'review', 'rules_version': self.rules_version, 'id': revlog_id, 'cid': cid,
                            'rating': rating, 'card_kind': kind, 'mode': mode, 'glide_seconds': glide_seconds, 'overdue_days': overdue_days, 'active': True})
        if self.rules_version >= 15:
            self.events[-1]['timed'] = timed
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
        self.events.append({'type': 'finish', 'rules_version': self.rules_version, 'anchor': anchor,
                            'mode': 'distance', 'active': True})
        self._cached = next_state
        return effect

    def restart(self) -> dict:
        state,effect=restart_flight(self.state,self.settings['mode'])
        self.events.append({'type':'restart','rules_version':self.rules_version,'mode':self.settings['mode'],'anchor':None,'active':True})
        self._cached=state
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

    def preserve_legacy_cosmetics(self) -> None:
        # Old saves used lower lifetime-seed milestones. Keep every earned item.
        seeds=self.state.seeds
        self.legacy_unlocks=[key for key,cost in {'acorn':100,'satchel':250,'night':500}.items() if seeds>=cost]

    def payload(self) -> dict:
        state = self.state
        unlocked = unlocked_items(state, self.legacy_unlocks)
        return {'game': asdict(state), 'mode': self.settings['mode'],
                'flight': asdict(getattr(state, self.settings['mode'])), 'settings': dict(self.settings),
                'seeds': state.seeds, 'best_distance': state.best_distance, 'completed_stops': state.completed_stops,
                'unlocked': unlocked, 'equipped': equipment(self.equipped, unlocked),
                'letters_read': [n for n in self.letters_read if n <= state.completed_stops]}

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        value = {'schema': 3, 'base': asdict(self.base), 'events': self.events, 'settings': self.settings,
                 'equipped': self.equipped, 'letters_read': self.letters_read,
                 'cosmetics_version':2,'legacy_unlocks':self.legacy_unlocks}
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
                result.preserve_legacy_cosmetics()
                backup = path.with_suffix('.v1-backup.json')
                if not backup.exists():
                    shutil.copy2(path, backup)
                return result
            if value.get('schema') == 2:
                try:
                    from . import legacy_v3
                except ImportError:
                    import legacy_v3
                previous = legacy_v3.Ledger.load(path)
                if previous.load_warning:
                    result.load_warning = previous.load_warning
                    return result
                if resolve_ids and previous.events:
                    previous.reconcile(resolve_ids(previous.review_ids))
                result.base = load_game(asdict(previous.state))
                for mode in MODES:
                    run = getattr(result.base, mode)
                    old_budget = 5 if mode == 'distance' else legacy_v3.LEVELS[run.level]['rockets']
                    new_budget = BALANCE['distance_rockets'] if mode == 'distance' else LEVELS[run.level]['rockets']
                    run.rockets = max(0, new_budget - (old_budget - run.rockets))
                result.settings = settings_from(previous.settings)
                result.equipped, result.letters_read = previous.equipped[:], previous.letters_read[:]
                result.preserve_legacy_cosmetics()
                backup = path.with_suffix('.v3-backup.json')
                if not backup.exists():
                    shutil.copy2(path, backup)
                return result
            if value.get('schema') != 3:
                raise ValueError('Unrecognised save format')
            result.base = load_game(value['base'])
            events, seen = value.get('events', []), set()
            for event in events:
                if type(event['active']) is not bool or type(event['rules_version']) is not int or event['rules_version'] not in BALANCES or event['mode'] not in MODES:
                    raise ValueError('Invalid journal context')
                if event['type'] == 'review':
                    if (type(event['id']) is not int or event['id'] <= 0 or event['id'] in seen or
                            type(event['cid']) is not int or event['cid'] <= 0 or
                            type(event['rating']) is not int or event['rating'] not in (1, 2, 3, 4) or event['card_kind'] not in KINDS):
                        raise ValueError('Invalid review event')
                    if event['card_kind'] not in BALANCES[event['rules_version']]['cards']:
                        raise ValueError('Unsupported recorded card category')
                    overdue_days = event.get('overdue_days', 0)
                    if type(overdue_days) is not int or overdue_days < 0 or event['card_kind'] == 'overdue' and overdue_days < 60:
                        raise ValueError('Invalid recorded overdue context')
                    if type(event.get('timed', True)) is not bool:
                        raise ValueError('Invalid recorded timing mode')
                    seconds = event.get('glide_seconds', 0)
                    if type(seconds) not in (int, float) or not math.isfinite(seconds) or seconds < 0:
                        raise ValueError('Invalid glide duration')
                    seen.add(event['id'])
                elif event['type']=='restart':
                    if event.get('anchor') is not None:
                        raise ValueError('Invalid restart event')
                elif event['type'] != 'finish' or event['mode'] != 'distance' or (event['anchor'] is not None and event['anchor'] not in seen):
                    raise ValueError('Invalid finish anchor')
            result.events = events
            result.settings = settings_from(value.get('settings', {}))
            result.equipped = equipment(value.get('equipped', []))
            result.letters_read = [n for n in value.get('letters_read', []) if type(n) is int and 0 <= n <= 4]
            if value.get('cosmetics_version',1)<2:
                result.preserve_legacy_cosmetics()
            else:
                result.legacy_unlocks=[key for key in value.get('legacy_unlocks',[]) if key in COSMETICS]
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            result = cls()
            backup = path.with_suffix('.unreadable.json')
            if backup.exists():
                backup = path.with_name(path.stem + f'.unreadable-{time.time_ns()}.json')
            path.replace(backup)
            result.load_warning = f'Your previous save was preserved at {backup.name} for repair.'
        return result
