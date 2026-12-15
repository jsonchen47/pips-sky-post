"""Swept pickup contacts during active thinking time, committed with the review.

Analytic linear segments avoid dependence on timer ticks or animation frame rate.
"""
import math


def q(value):
    return math.floor(value * 1000 + .5) / 1000


def entry(x0, y0, x1, y1, node, radius):
    low, high = 0., 1.
    for start, end, centre, extent in ((x0, x1, node['distance'], radius['x']), (y0, y1, node['height'], radius['y'])):
        delta = end - start
        if abs(delta) < 1e-10:
            if abs(start - centre) > extent + 1e-8:
                return None
        else:
            a, b = (centre - extent - start) / delta, (centre + extent - start) / delta
            low, high = max(low, min(a, b)), min(high, max(a, b))
            if low > high + 1e-8:
                return None
    return max(0, low) if low <= 1 + 1e-8 and high >= 0 else None


def project(run, seconds, gravity, nodes, config, pickups):
    events, fans, time, floor = [], [], 0., False
    if run.phase != 'flying' or not run.pickup_kind:
        return {'lift': q(max(0, run.lift - gravity * seconds)) if run.phase == 'flying' else run.lift,
                'events': [], 'metres': 0, 'warmth': run.warmth, 'full_shield': run.full_shield, 'fan_remaining': 0}
    start, duration = run.lift * 10, config['fan_seconds']
    x = lambda t: run.distance + min(16, t * 2)
    def height(t):
        return start - gravity * 10 * t + sum(config['fan_lift'] * min(1, max(0, (t - at) / duration)) for at in fans)
    while time < seconds + 1e-10:
        if height(time) <= 0:
            floor = True
            break
        ends = [seconds] + ([8.] if time < 8 < seconds else []) + [at + duration for at in fans if time + 1e-9 < at + duration < seconds]
        end = min(ends)
        h0, h1 = height(time), height(end)
        if h1 <= 0 and h0 > 0:
            end = time + (end - time) * h0 / (h0 - h1)
            h1 = 0.
        choices = []
        for node in nodes:
            if any(e['id'] == node['id'] for e in events):
                continue
            fraction = entry(x(time), h0, x(end), h1, node, config['radius'])
            if fraction is not None:
                at = time + (end - time) * fraction
                if height(at) > 0:
                    choices.append((at, node['id'], node))
        if choices and len(events) < config['max_catches']:
            at, _, node = min(choices, key=lambda c: (c[0], c[1]))
            events.append({**node, 'at': q(at), 'collected': True, 'during_glide': True,
                           'height_at_crossing': q(height(at))})
            if node['kind'] == 'fan':
                fans.append(at)
            time = at
            if time >= seconds and len(events) >= len(nodes):
                break
        else:
            time = end
            if h1 <= 0:
                floor = True
                break
            if time >= seconds:
                break
    warmth = pickups['warm_cards'] if any(e['kind'] == 'lantern' for e in events) else run.warmth
    return {'lift': 0 if floor else q(max(0, height(seconds)) / 10), 'events': events,
            'metres': sum(config['fan_metres'] if e['kind'] == 'fan' else config['pickup_metres'] for e in events),
            'warmth': warmth, 'full_shield': run.full_shield or any(e['kind'] == 'shield' for e in events),
            'fan_remaining': 0 if floor else q(sum(config['fan_lift'] * (1 - min(1, max(0, (seconds - at) / duration))) for at in fans) / 10)}
