# Pilot for 10–20 testers

The goal is to learn whether Sky Post makes starting and returning to study more appealing while preserving honest Anki ratings. Current balance values are prototype settings. This build collects no telemetry; use a voluntary tester diary or interview.

Give each tester the free introductory world for several ordinary study sessions. Let them try both modes and choose timed or untimed flight. Include people who use many new/red cards and people with roughly 90%, 95%, 97%, 98%, and 99% regular recall. Ask them to rate as they normally would.

Record these observations with consent:

- Did they start a planned study session, and how reluctant did they feel beforehand?
- Did they return on another day? Which mode did they choose?
- Was a boost, dip, bubble, rescue, or delivery outcome understandable?
- Did a lost level feel inviting to retry or discouraging?
- Did they ever change a rating to help Pip, or feel pressure to continue beyond their planned stop?
- Did Finish Flight and the 25-card rest invitation give a comfortable stopping point?
- Did they enjoy it, and would they want another world? What content would they pay for, and why?

These are original interview prompts, not a reproduction of a licensed assessment. Research on player need satisfaction supports clear feedback, understandable controls, and choice as useful design considerations; it does not establish effectiveness for ADHD or for this add-on. See the [PENS research summary](https://selfdeterminationtheory.org/player-experience-of-needs-satisfaction-pens/). Its questionnaire has separate commercial-use terms; this pilot does not include that questionnaire.

## Balance results to investigate

Seeded production-rule simulations used 100 trials per scenario. Each Journey result is an independent first attempt at that level; it does not assume earlier levels were won. Distance trials stop after 200 ratings or a finished run. See `test-results/balance-simulation.json` and `tests/balance_simulation.py`.

| Session pattern | Distance runs ending by 200 ratings | First-attempt Journey clear: levels 1 / 2 / 3 / 4 |
| --- | ---: | --- |
| New, all missed, 10 s | 0% | 0 / 0 / 0 / 0% |
| New, 10%, 10 s | 0% | 98 / 100 / 100 / 100% |
| New, 5%, 10 s | 0% | 81 / 94 / 99 / 94% |
| New, 70%, 5 s | 0% | 100 / 100 / 100 / 100% |
| Red, 30%, 10 s | 100% | 0 / 0 / 0 / 0% |
| Red, 50%, 10 s | 100% | 0 / 0 / 0 / 0% |
| Regular, 90%, 3.5 s | 70% | 100 / 100 / 86 / 51% |
| Regular, 95%, 3.5 s | 0% | 100 / 100 / 100 / 96% |
| Regular, 96%, 3.5 s | 0% | 100 / 100 / 100 / 98% |
| Regular, 95%, 4.2 s | 10% | 100 / 100 / 100 / 88% |
| Regular, 97%, 4.2 s | 0% | 100 / 100 / 100 / 100% |
| Regular, 98%, 4.2 s | 0% | 100 / 100 / 100 / 99% |
| Regular, 99%, 4.2 s | 0% | 100 / 100 / 100 / 100% |
| Regular, 100%, 5 s | 0% | 100 / 100 / 100 / 100% |
| Regular, 100%, 10 s | 100% | 100 / 100 / 0 / 0% |
| Regular, 98%, clustered, 4.2 s | 1% | 97 / 99 / 99 / 99% |
| Regular, 95%, untimed | 0% | 100 / 100 / 100 / 100% |

Version 0.6.1 uses two Distance rescue rockets and 2/2/1/1 Journey budgets. Regular/red retain 10 m/s gliding, fixed 50/60 m boosts, and minimum 300/200 m penalties. New cards are practice: a 0.5 m/s glide, fixed 50 m boost, no extra miss damage, and no boss damage. At ten seconds, 10% recall roughly balances new-card height; a deterministic 95%-miss 200-card sequence retains 500 m without spending a rocket. Seeded 90%- and 95%-miss scenarios also use no rescues within the tested horizon.

All-new/all-miss sessions remain on the launchpad and complete no deliveries; that is not a survived airborne session. Grounded waits count rated-card effort. There is no universal 98% threshold independent of speed and card mix. Hard red sessions frequently lose, especially on later one-rocket levels. Test whether retries feel enjoyable before treating those red/regular values as final. Boss-heavy survival also needs targeted encounters and longer play beyond this 200-card horizon.

The clustered model has a 75% chance of another miss immediately after a miss, with the success-to-miss transition selected for the stated overall rate. These simulations describe prototype behaviour rather than a particular learner. Each scenario uses 100 seeded trials; a flight can survive below its equilibrium rate by using starting height and rescue rockets.

Pilot testers should focus on whether continuous falling and the fixed boost feel understandable, whether late correct landings feel fair, whether bubbles clearly soften rather than erase mistakes, and whether timing creates pressure to rush or misgrade. Compare modes and timer choices. The 25-card rest invitation and Finish Flight remain stopping points.

Test interest in optional story worlds and cosmetics before building checkout. Potential follow-ups are a stamp album, visible home post-office improvements, recurring characters, and themed routes. Keep clear stopping points and equal Hard/Good/Easy rewards in any experiment.
