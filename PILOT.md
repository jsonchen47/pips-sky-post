# Lantern Nights follow-up - 0.6.8

Check whether players understand why a power-up was caught or missed, and whether warmth’s two-card duration is clear. Ask whether wrong-answer catches feel like satisfying recovery without pressure to misgrade. Observe final impact/get-up/dance, score, return-to-pad and takeoff as separate moments. Test with reduced motion and audio disabled. Collect feedback on readable headings, the blue interface against the rose-purple sky, and how noticeable the boss outfit reward feels. Keep all feedback voluntary; no telemetry is added.

# Wind pickup pilot — 0.6.6

Four consecutive recalls reveal a pickup, and the next recall under nine active thinking seconds collects 100 forward metres plus a three-second visual rush. This replaces automatic tailwinds and makes fast successful chains advance distance sooner. Wrong, late and grounded attempts miss the pickup. Existing holds pause active thinking time; untimed mode keeps the opportunity available. The separate pickup chain can reset while a protected study streak stays intact.

Check whether the ahead-and-above placement, countdown ring and miss cue are understandable; whether a collected rush feels rewarding; and whether the time window creates pressure to rush or misgrade. Hard/Good/Easy remain equal, and grading remains manual. Compare timed and untimed play. The bigger scene and automatic theme matching should be evaluated in the tester’s normal Anki window. Earlier balance tables below use their recorded rules and are not simulations of the new pickup system.

# Comeback tuning — 0.6.4

At 60+ days overdue, regular reviews earn 60 m lift, fall at 5 m/s, lose at least 100 m or 10% height on Again, and give 20 seeds and bonus forward metres on recall. Boss charge is +4, matching learning cards. This fixed bonus is intended to make returning to a backlog more approachable. It uses days past due, not age or interval, and does not grow with further delay. Check whether the Comeback label and softer dip are clear and whether rewards remain useful without affecting honest ratings. Earlier simulation tables below describe their original rules; the new category has direct rules, real-time UI and native scheduler checks.

# Boss tuning — 0.6.3

Both bosses need one new recall, three learning/relearning recalls, or ten regular recalls for a hit, using weighted charge for mixed cards. This is a prototype choice to reflect unfamiliarity. With independent answers and no landings, expected attempts per hit are about 10 at 10% new-card recall, 14 at 50% learning recall, and 13.4 at 95% regular recall. These are mathematical examples, not observed learning rates; real card mixes, clustered misses and landings change the experience. Testers should still rate recall honestly. Compare perceived effort across categories before treating this balance as final.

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

Version 0.6.3 retains space and the alien encounter down to 3,000 m, with darkening at 1,800 m and stars from 2,200 m. The dragon remains at 8,000 m forward distance. Rocket budgets and card scoring are unchanged from 0.6.1: two Distance rescues; 2/2/1/1 in Journey; regular/red 10 m/s falls and fixed 50/60 m boosts; new-card practice at 0.5 m/s with a 50 m boost and no extra miss/boss damage.

At ten seconds, 10% recall roughly balances new-card height. All-new/all-miss sessions wait on the launchpad and complete no deliveries; they are not airborne survival trials. There is no universal 98% threshold independent of speed and card mix. The earlier alien now affects more fast-climbing runs, so assess whether reaching space sooner feels rewarding and whether the category-weighted hit meter feels fair. Hard red sessions still frequently lose on later levels. These remain prototype difficulty values for a human pilot.

The clustered model has a 75% chance of another miss immediately after a miss, with the success-to-miss transition selected for the stated overall rate. These simulations describe prototype behaviour rather than a particular learner. Each scenario uses 100 seeded trials; a flight can survive below its equilibrium rate by using starting height and rescue rockets.

Pilot testers should focus on whether continuous falling and the fixed boost feel understandable, whether late correct landings feel fair, whether bubbles clearly soften rather than erase mistakes, and whether timing creates pressure to rush or misgrade. Compare modes and timer choices. The 25-card rest invitation and Finish Flight remain stopping points.

Test interest in optional story worlds and cosmetics before building checkout. Potential follow-ups are a stamp album, visible home post-office improvements, recurring characters, and themed routes. Keep clear stopping points and equal Hard/Good/Easy rewards in any experiment.
