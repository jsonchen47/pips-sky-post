"""Deterministic nearby courses and swept, bounded flight-chain collisions.

Distances and heights are world metres. Rendering never awards a pickup.
"""
import math


def q(value):
    return math.floor(value * 1000 + .5) / 1000


def turn(kind, seconds, timed, config):
    low, high = config['windows'][kind]
    aligned = not timed or low <= seconds <= high
    return {'aligned': aligned, 'start': low, 'end': high,
            'lift': (config['new_lift'] if kind == 'new' else config['lift']) if aligned else 0,
            'metres': config['metres'] if aligned else 0}


def targets(run, config):
    if not run.pickup_kind:
        return []
    slot = run.pickup_index % 3
    return [{'id': run.pickup_index + j,
             'kind': run.pickup_kind if j == 0 else config['sequence'][(run.pickup_index + j) % len(config['sequence'])],
             'distance': run.pickup_distance + config['spacing'] * j,
             'height': run.pickup_height + config['offsets'][slot + j] - config['offsets'][slot]}
            for j in range(3 - slot)]


def height_at(start, end, distance, span, fans, config, arc=True):
    t = min(1, max(0, distance / span))
    height = start + (end - start) * t
    if arc:
        height += config['arc'] * 4 * t * (1 - t)
    height -= max(0, distance - span) * config['coast_drop']
    for at in fans:
        height += config['fan_lift'] * 10 * min(1, max(0, (distance - at) / config['fan_ramp']))
    return q(max(0, height))


def resolve(run, frame, travelled, kind, rating, effect, config, pickup_config, timed=True, launched=False):
    """Resolve a committed trajectory, then generate only the next nearby course."""
    offset = min(16, effect.get('glide_seconds', 0) * 2) if not launched else 0
    origin, start, end = run.distance + offset, frame['lift'] * 10, run.lift * 10
    span = max(1, effect.get('maneuver_span', travelled) - offset)
    nodes, events, fans = targets(run, config), [], []
    eligible = not launched and start > 0
    tolerance = config['tolerance'][kind] if timed else config['assist_tolerance']
    used = 0
    drift = {e['id']: e for e in effect.get('glide_events', [])}
    for node in nodes:
        if not eligible or node['distance'] > run.distance + travelled:
            break
        if node['id'] in drift:
            if effect.get('wind_metres') and effect.get('gust_event') != 'collected':
                travelled += effect['wind_metres']
                run.gust_streak = 0
                effect.update(gust_event='collected', pose='boost', message=f'Wind rush! +{effect["wind_metres"]} m ahead')
            events.append(drift[node['id']])
            used += 1
            continue
        at = node['distance'] - origin
        crossing = height_at(start, end, at, span, fans, config, arc=rating != 1)
        caught = rating != 1 and at >= 0 and abs(crossing - node['height']) <= tolerance + 1e-8
        events.append({**node, 'height_at_crossing': crossing, 'collected': caught})
        used += 1
        if caught:
            if effect.get('wind_metres') and effect.get('gust_event') != 'collected':
                travelled += effect['wind_metres']
                run.gust_streak = 0
                effect.update(gust_event='collected', pose='boost', message=f'Wind rush! +{effect["wind_metres"]} m ahead')
            travelled += config['fan_metres'] if node['kind'] == 'fan' else config['pickup_metres']
            if node['kind'] == 'fan':
                fans.append(at)
            elif node['kind'] == 'lantern':
                run.warmth = pickup_config['warm_cards']
            else:
                run.full_shield = True
    if eligible:
        # The same world path is supplied to the animation, including pickup impulses.
        samples = sorted(set([0, travelled - offset] + [q((travelled - offset) * i / 12) for i in range(1, 12)] +
                             [e['distance'] - origin for e in events if e['distance'] >= origin]))
        effect['flight_path'] = [{'distance': q(origin + x), 'height': height_at(start, end, x, span, fans, config, arc=rating != 1)} for x in samples]
        # Extra horizontal coasting also loses a little height; fan impulses ramp in.
        run.lift = q(effect['flight_path'][-1]['height'] / 10)
    if events:
        last = events[-1]
        effect.update(route_events=events, chain_hits=sum(e['collected'] for e in events),
                      pickup_event='collected' if any(e['collected'] for e in events) else 'missed',
                      pickup_type=next((e['kind'] for e in reversed(events) if e['collected']), last['kind']),
                      pickup_id=last['id'], pickup_height=last['height'], pickup_distance=last['distance'])
        run.pickup_index += used
        remaining = nodes[used:]
        if remaining:
            node = remaining[0]
            run.pickup_kind, run.pickup_distance, run.pickup_height = node['kind'], node['distance'], node['height']
        else:
            run.pickup_kind = ''
    if not launched and (start <= 0 or run.lift <= 0):
        run.pickup_kind = ''
    elif not run.pickup_kind:
        # A new cluster is anchored once, after the previous sweep. It cannot be
        # collected during its own creation or regenerated on a timer tick.
        run.pickup_index = ((run.pickup_index + 2) // 3) * 3
        run.pickup_kind = config['sequence'][run.pickup_index % len(config['sequence'])]
        run.pickup_distance = run.distance + travelled + config['ahead']
        run.pickup_height = max(25, q(run.lift * 10 + config['offsets'][0]))
        run.pickup_age = 0
        effect['pickup_spawned'] = run.pickup_kind
    return travelled
