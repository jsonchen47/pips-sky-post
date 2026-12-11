"""World-space pickups, evaluated only by a submitted review."""


def resolve(run, frame, travelled, kind, effect, config, eligible=True):
    previous = run.pickup_kind
    if previous:
        run.pickup_age += 1
        if frame['lift'] > 0 and run.distance <= run.pickup_distance <= run.distance + travelled:
            fraction = (run.pickup_distance - run.distance) / travelled
            crossing = (frame['lift'] + (run.lift - frame['lift']) * fraction) * 10
            effect.update(pickup_type=previous, pickup_id=run.pickup_index,
                          pickup_height=run.pickup_height, pickup_distance=run.pickup_distance)
            caught = abs(crossing - run.pickup_height) <= config['tolerance'] + 1e-8
            effect['pickup_event'] = 'collected' if caught else 'missed'
            run.pickup_kind = ''
            if caught:
                if previous == 'lantern':
                    run.warmth = config['warm_cards']
                elif previous == 'fan':
                    run.lift += config['fan_lift']
                    effect['fan_rise'] = config['fan_lift']
                else:
                    run.full_shield = True
        elif frame['lift'] <= 0 or run.pickup_age >= config['lifetime']:
            effect.update(pickup_event='missed', pickup_type=previous,
                          pickup_id=run.pickup_index, pickup_height=run.pickup_height,
                          pickup_distance=run.pickup_distance)
            run.pickup_kind = ''
    airborne = eligible and frame['lift'] > 0 and run.lift > 0
    if airborne:
        run.pickup_cards += 1
        if run.pickup_cards % config['every'] == 0 and not run.pickup_kind:
            index = run.pickup_index
            chosen = config['sequence'][index % len(config['sequence'])]
            if chosen == 'shield' and run.full_shield:
                chosen = 'fan'
            offset = 30 if kind == 'new' or index % 2 == 0 else -30 if kind == 'overdue' else -60
            run.pickup_kind = chosen
            run.pickup_distance = run.distance + travelled + config['ahead']
            run.pickup_height = max(25, run.lift * 10 + offset)
            run.pickup_age = 0
            run.pickup_index += 1
            effect['pickup_spawned'] = chosen
    if not airborne:
        run.pickup_kind = ''
