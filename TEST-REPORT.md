# Audio foreground and idle regression: Pip’s Sky Post 0.8.1

214 automated tests pass on Python 3.13 and 3.10. Nine focused engine groups cover effects-only idle with 10,000 unchanged updates, constant music graph size, stale load cancellation, zero-volume silence, cue deduplication, bounded polyphony, explicit preview and asynchronous suspend/resume races. Bundled WAV metadata, hashes, channel/rate/format, levels and loop boundaries are validated. Gameplay tests retain the current 1,450-snapshot Python/JavaScript parity and both historical browser regressions.

Five real Chromium foreground groups verify that 300 effects-only focus updates never create an AudioContext; music uses one loop with no oscillators/compressor/music interval; 1,000 unchanged updates do not grow the graph or volume automation; ten focus cycles reuse one context without stale voices; and a real cue wakes then suspends the device. The audio clock advances through a 350 ms main-thread stall. The observed playback base latency is 21.3 ms in this runtime; browsers may choose their own latency. These checks do not record Spotify’s output or prove that device-specific crackling is eliminated.

The optional-audio walkthrough passes nine groups, including all fifteen cues and the original music loop decoded from the actual bundled files, no clipping, mute, separate controls, previews, holds, reduced motion and five layouts. Native disposable-profile checks additionally verify that WebEngine serves the WAV assets, music plays as one buffered voice, and effects-only idle remains suspended after an unlock/focus-style event. Native combinations cover Anki 2.1.66 with SM-2, 25.09.4 with FSRS, and 26.11 with both schedulers on macOS with Qt 6. Windows, Linux and Qt 5 remain unvalidated.

Evidence: `unit-v081.log`, `unit-py310-v081.log`, `audio-foreground-v081.json`, `audio-glow-v081.json`, `native-matrix-v081.json`, `gui-v081-*.json`, `performance-v081.log`, `package-v081.json` and `ankiweb-download-v081.json`. Archives exclude profile data. The current content pack and gameplay reducer match 0.8.0 byte for byte.

# Glide catches and gentler flights: Pip’s Sky Post 0.8.0

212 automated tests pass on Python 3.13 and Python 3.10. Current Python/JavaScript parity covers 1,450 snapshots across both modes, plus 60 targeted glide-contact frame/review pairs. Frozen rules 14 and 15 each match 300 snapshots from their previous browser implementation. Existing reviews retain their recorded balance; new reviews use rules 16.

Four glide UI groups verify lantern, fan and shield contacts during a question, immediate feedback, one sound, a later Again submission, no waiting-time saved score mutation and pause holds. Four continuity groups check a 1,000 m animated fall, small in-world touchdown/get-up/dance, stable pickup and scenery coordinates, twelve immediate ratings without teleporting Pip, and resizing. The sampled fall moved at most 7.1 m per rendered frame. Seven course groups cover reveal-time locking, three-item chains, two rescues, landing/score/pad/takeoff gates, reduced motion, reload and five dock sizes. Optional audio passes nine groups.

The gentler balance is 6 m/s and a 200 m/20% miss for reviews, 5 m/s and a 120 m/12% miss for red cards. The larger penalty applies. Boss attacks use 400 m/30% before category scaling. New-card rules remain identical to rules 15. The default timer is twelve seconds; an old ten-second default upgrades once and later manual settings persist. Pickup lanes were retuned for the slower fall so a well-timed regular turn still chains three targets.

Thirty deterministic single-life runs per scenario compare rules 15 and 16, with bosses disabled and a 300-card cap. At twelve seconds and 70% review recall, the median first landing moves from 8 cards to 13; for red cards at 50% recall it moves from 5 to 11. At five seconds and 70% review recall, the median moves from 17.5 to 56.5. These simulations measure prototype game balance, not learning outcomes.

Native QA uses disposable synthetic profiles on macOS: Anki 2.1.66 with SM-2, 25.09.4 with FSRS, and 26.11 with both schedulers. Each passes 16 card cases and 30 checks, including a waiting-time shield that protects the same Again submission and native undo/redo of its one-time reward. Cloze, images, typed answers, audio, timers, theme, normal grading, launchpad stages, final delivery ordering and archive installation remain covered. Windows, Linux and Qt 5 are not validated.

Evidence: `unit-v8.log`, `unit-py310-v8.log`, `glide-v8.json`, `seamless-v8.json`, `course-walkthrough-v8.json`, `easier-balance-v8.json`, `native-matrix-v8.json`, `gui-v8-release-*.json`, `audio-v8.log`, `performance-v8.log`, `package-v8.json` and `ankiweb-download-v8.json`. Deterministic archives exclude profile data. Both frozen rules-15 content and browser fixture match 0.7.0 byte for byte.

# Flight-course validation: Pip’s Sky Post 0.7.0

195 automated tests pass on Python 3.13 and Python 3.10. Current Python/JavaScript parity covers timed and assisted reviews across both modes; an additional 300-snapshot test compares frozen rules 14 with the previous browser implementation. Legacy physics regressions explicitly retain their original rule version.

The current browser walkthrough passes seven grouped checks: real reveal-time locking, delayed manual grading, a three-pickup chain, fixed world coordinates, pause, rapid grading, two rescues and final landing, score/pad/takeoff gates, reduced motion, and five sidebar sizes. Visual review caught overlapping compact badges and a score in the landing feedback; both were fixed. Timing and altitude panels are checked for overlap. The final landing is still present after waiting 2.8 seconds or rating Again; the score is empty until a recalled card.

Native Anki walkthroughs pass 16 card cases and 27 checks each in disposable macOS profiles: 2.1.66 with SM-2, 25.09.4 with FSRS, and 26.11 with SM-2 and FSRS. Checks include normal grading, card categories, cloze, images, typed answers, card audio, native/Speed Focus timer ownership, undo/redo, final landing acknowledgment, separate launchpad/takeoff, final Journey victory ordering and archive installation. These checks use Qt 6. Windows, Linux and Qt 5 are not validated.

The optional audio walkthrough also passes nine grouped checks. Current evidence is stored under `unit-v7.log`, `unit-py310-v7.log`, `course-walkthrough-v7.json`, `native-matrix-v7.json`, `gui-v7-*.json`, `audio-v7.log`, `package-v7.json` and `ankiweb-download-v7.json`. Release archives exclude profile data. Existing review events keep their historical rules; new events record rules 15 and the reveal-time timing mode.

# Anki 26.11 compatibility validation - Pip’s Sky Post 0.6.10

Anki 26.11 (3bd44804), Python 3.13.5 and runtime Qt 6.11.2 were installed in a separate temporary environment on macOS. The test runtime matches the friend’s Anki and Qt release; the Python patch release differs from their 3.13.17. Personal collections and preferences were untouched.

Both SM-2 and FSRS pass 16 card cases and 26 acceptance checks. Checks cover normal grading, new/learning/relearning/overdue classifications, cloze, images, typed answers, card audio, undo/redo, focus and dialog holds, timer ownership, narrow layout, score-to-launchpad transitions, Journey victory ordering and archive installation. The test launcher now forwards the newer Anki startup arguments. The add-on’s gameplay code needed no changes.

All 172 automated tests pass. The manifest and AnkiWeb branch permit point versions 66 to 261100, displayed as 2.1.66 to 26.11. Windows, Linux and Qt 5 builds remain unvalidated. Earlier release evidence below covers five older Anki versions. No balance, save or audio changes are included.

Evidence: `unit-v6.10.log`, `compatibility-matrix-v6.10.json`, `native-v6.10-26.11-sm2.log`, `native-v6.10-26.11-fsrs.log`, `gui-26.11-sm2.json`, `gui-26.11-fsrs.json`, `package-v6.10.json` and `ankiweb-download-v6.10.json`.

# Older-version compatibility validation - Pip’s Sky Post 0.6.9

**172 automated tests pass on Python 3.13 and Python 3.10.** New tests cover reviewers without native auto-advance, partial native APIs, Speed Focus restoration without manufactured flags, and both historical audio-queue method meanings. All add-on Python files parse with Python 3.9 grammar. Scoring stays rules 14; no save migration is introduced.

The native matrix uses isolated synthetic collections on macOS. Every listed combination passes **16 card cases and 26 acceptance checks**:

| Anki | SM-2 | FSRS | Runtime |
| --- | --- | --- | --- |
| 2.1.66 | Pass | Not available | Python 3.10, Qt 6.5.3 |
| 23.10.1 | Pass | Pass | Python 3.10, Qt 6.5.3 |
| 24.11 | Pass | Pass | Python 3.10, Qt 6.5.3 |
| 25.02.7 | Pass | Pass | Python 3.10, Qt 6.5.3 |
| 25.09.4 | Pass | Pass | Installed Python 3.13, Qt 6.9.0 |

Checks include native reviews, pre-answer categories, cloze/images/audio/typing, live theme changes, paused countdowns, audio/focus/dialog holds, Speed Focus/native timer ownership where available, undo/redo, saved rewards, separate return-to-pad and takeoff reviews, last-card delivery ordering, and actual archive installation. Personal collections and installed Anki versions are not modified. Windows, Linux and Qt 5 distributions are not included in this matrix.

Older PyPI distributions omit the packaged media player; QA routes its synthetic silent WAV through macOS afplay using Anki’s real Player/AV queue and hooks. Update-check network/UI is disabled only inside disposable QA processes so obsolete-version prompts cannot steal focus during tests. Product code does not change those Anki preferences or media players.

Version-pinned source inspection found two actual adapter issues: missing native auto-advance members in older reviewers, and reversed `queue_is_empty()` semantics in old audio queues. The adapter now detects capabilities and reads the actual player/queue state. CSS has a plain-colour fallback before `color-mix()`, and equivalent simpler JavaScript avoids logical-assignment syntax and `replaceChildren()`. Current audio and Lantern Nights UI walkthroughs each pass nine grouped checks, including the compact layouts and fixed-height pickup behaviour. The oldest runtime’s native screenshot was visually inspected for readable cards, normal answer buttons and an intact sidebar.

Both installer metadata and the AnkiWeb branch cover point versions **66 to 250904**, displayed as **2.1.66 to 25.09.4**. Deterministic archives exclude profile data. Earlier gameplay, balance and performance reports below remain evidence for their respective releases.

Evidence: `unit-v6.9.log`, `unit-py310-v6.9.log`, `compatibility-matrix-v6.9.json`, `gui-2.1.66-sm2.json`, the other version-and-scheduler GUI reports, `native-v6.9-*.log`, `lantern-nights-v6.9.log`, `audio-glow-v6.9.log`, `package-v6.9.json` and `ankiweb-download-v6.9.json`.

---

# Lantern Nights validation - Pip’s Sky Post 0.6.8

**169 automated tests pass.** New cases exercise swept height collision, exact 12 m boundaries, catches on either rating outcome, three-card expiry, long wind sweeps, fan saves, no self-extending fan reach, zero-height exclusions, cadence, new/comeback targets, warmth refresh/expiry, full-shield priority, boss attacks, save/undo/redo, outfit slots, existing wins and the separate launchpad stage. Current Python/JavaScript parity checks 1,450 state/effect snapshots. A separate comparison against the unmodified 0.6.7 implementation matches **1,500 historical snapshots across rules 4 to 13**, including effect messages.

Nine full browser walkthrough groups pass, covering real 3/5/10-second timed play, rockets, final landings, return to the pad, separate takeoff, all Journey legs and both bosses. Nine Lantern Nights checks cover a real fixed-height lantern catch and undo/redo; the blue interface and purple-rose twilight; deeper space; outfit layers and Equip; the first-win notice; landing/get-up/dance/score sequencing; and pause behaviour. The dedicated layout matrix checks both themes at 1,000/2,200/3,000 m in five dock sizes (30 combinations), plus reward notices in all five sizes. Nine audio/glow checks, six streak-wind/theme groups and seven forward-motion groups also pass.

Native Anki 25.09.4 with FSRS and SM-2 each pass **16 card cases and 26 acceptance checks** in disposable synthetic profiles. Native checks now assert that a correct answer after a score produces ready phase at zero height, followed by a separate native correct answer that launches to 1,000 m without a rocket. Existing typing, audio, focus, modal, timer ownership, undo/redo, delivery ordering and archive installation checks remain. Personal collections and preferences are untouched.

The audio-on 20-rating diagnostic observes **63 ms p95 response**, no long tasks, and zero scene mutations during answer-side and Pause samples. This is a local diagnostic, not a hardware benchmark. Visual inspection corrected a compact warmth/altimeter overlap, kept the boss reward notice clear of height information, removed duplicate outfit requirements, and ensured paused pickups do not jump backward. The sky gradient is authored rather than a dimmed daytime filter.

Seeded simulations compare rules 13 and 14 over 200-card flights, 60 trials per scenario. All-new sessions with 90% or 95% misses remain playable through the horizon. With regular recall and variable 3 to 7-second thinking time, 95% recall ends 60% of runs versus 65% before; 98% recall ends none in this sample and uses 0.88 rescues on average versus 0.95 before. At 90%, all sampled flights still end. Fixed five-second sessions can miss every unaligned target; the variable-time checks exercise actual catches. These are prototype diagnostics, not a promised accuracy threshold. Clustered misses are checked separately.

Evidence: `unit-v6.8.log`, `historical-parity-v6.8.json`, `current-walkthrough.json`, `lantern-nights-v6.8.json`, `audio-glow-v6.8.json`, `pickup-theme-v6.8.json`, `forward-v6.8.json`, `gui-fsrs.json`, `gui-sm2.json`, `performance.json`, `balance-v6.8.json`, `package-v6.8.json` and the matching versioned logs/screenshots. Some reusable scripts retain older report filenames; the current results are copied to versioned evidence files. Screenshots and profiles use authored artwork and synthetic study data. Earlier reports below retain historical numbers.

---

# Audio, warm lanterns and support validation - Pip’s Sky Post 0.6.7

**145 automated tests pass.** Audio settings cover independent channel choices, volume validation and profile save/load. Creator-link checks cover the configured Ko-fi page, fixed IDs, duplicate handling and rejected unsafe destinations. Audio policy checks cover quiet states and cue priority. Current scoring remains rules 13, with the existing 1,450 Python/JavaScript parity snapshots.

The full browser walkthrough passes nine grouped scenarios, and all seven forward-motion checks pass. Nine additional audio/glow checks exercise a trusted audio-enable click, music playback, master mute/unmute, separate channel controls, volume endpoints, sound previews, card-audio/focus/dialog holds, Pause, leaving study and reduced motion. Repeated effect messages cannot duplicate a cue. Eleven effect families and the complete original score render non-silent, unclipped audio through the real Web Audio graph. This verifies playback and signal levels; it is not a listening study.

Warm paper lanterns and Pip’s rim light were visually inspected in the narrow sidebar. Five dock sizes keep the mute control and timer clear of each other, without horizontal clipping. Dark mode strengthens the lantern halos and dims the scenery; light mode retains a subtle glow. Settings shows the configured Support Pip link; removing configuration hides the section. The native bridge opens only the configured Ko-fi URL and ignores arbitrary link values. The public creator page was checked in Chrome without submitting a payment.

Native Anki 25.09.4 with FSRS and SM-2 each pass **16 card cases and 25 acceptance checks** in disposable synthetic profiles. Audio hooks silence the game while a card plays. Native theme tests change the temporary profile’s actual theme preference and restore it, avoiding a race caused by assigning Anki’s derived theme state directly. Personal collections, preferences and payment accounts are untouched.

A local 20-rating diagnostic with music/effects enabled observes **70 ms p95 response**, no long tasks, visible active scenery and zero scene mutations during answer-side and Pause samples. This is a local diagnostic, not a hardware benchmark. Build checks compare the installed archive against source, exclude profile data and verify deterministic output.

Evidence: `unit-v6.7.log`, `audio-glow-v6.7.json`, `audio-glow-v6.7.log`, `walkthrough-v6.7.log`, `current-walkthrough.json`, `forward-v6.7.log`, `forward-v6.5.json` (the existing script’s report filename), `performance-v6.7.log`, `performance.json`, `native-v6.7-fsrs.log`, `native-v6.7-sm2.log`, `gui-fsrs.json`, `gui-sm2.json`, `audio-glow-*.png`, `audio-settings-light.png` and `package-v6.7.json`. Older reports below retain historical numbers.

---

# Wind pickup, scene size and theme validation :  Pip’s Sky Post 0.6.6

**137 automated tests pass.** Ten new pickup tests cover four-recall appearance, fifth-card collection, the exclusive 9.000-second deadline, late correct answers, all categories, protected study streaks, repeated catches, simultaneous bubbles, ground contact, equal Hard/Good/Easy rewards, Journey carry/score ordering, save/load, duplicate submissions, undo/redo and historical rule-12 tailwinds. Python/JavaScript parity still compares 1,450 state/effect snapshots under current rules 13.

Native FSRS and SM-2 each pass **16 cases and 24 acceptance checks** in disposable profiles. The additional native check toggles the resolved Anki theme through `theme_did_change`, verifies the panel updates and restores correctly, and confirms the flight occupies most of the sidebar. No personal collection or application preferences are changed.

The full browser walkthrough passes nine grouped scenarios. Seven forward-motion checks still pass. Six dedicated pickup/theme checks use real card buttons: four recalls reveal the pickup; the next recall earns exactly one 100-metre bonus and a three-second presentation rush; Pause holds the window; More Time does not extend it; late and wrong answers miss; ground contact hides unreachable pickups; and both themes fit all five dock sizes. Placement avoids boss and altitude panels. The measured scene fractions are **68.1% at 420×850** and **58.3% at 350×650**. Screenshots are synthetic sample cards and authored artwork.

The 20-rating diagnostic observes **64 ms p95 response**, no long tasks, and zero scene mutations during answer-side and paused samples. These local diagnostics are not hardware benchmarks. Renderer-only placement adjustments are covered by the dedicated browser pass; native hooks and rules are covered by the native/unit suites.

Evidence: `unit-v6.6.log`, `walkthrough-v6.6.log`, `forward-v6.6.log`, `pickup-theme-v6.6.log`, `pickup-theme-v6.6.json`, `performance-v6.6.log`, `performance.json`, `native-v6.6-fsrs.log`, `native-v6.6-sm2.log`, `gui-fsrs.json`, `gui-sm2.json`, `pickup-ready-*.png`, `pickup-sidebar-*.png` and `pickup-{light,dark}-*.png`. Earlier release reports below retain historical numbers.

---

# Forward flight validation :  Pip’s Sky Post 0.6.5

**127 automated tests pass**, with a new presentation-policy check for question-only drift, all stop states, reduced motion and exact 100-metre post boundaries. Scoring remains rules 12; Python/JavaScript parity still checks 1,450 state/effect snapshots.

The full nine-scenario browser walkthrough passes, including both bosses, all Journey deliveries, launches, rescues, finishes, undo/redo and five compact dock sizes. A targeted forward-motion walkthrough verifies two different drift speeds, zero earned-distance changes while waiting, exact recall/Again gains and post progress, undo/redo, answer-side and Pause stops, audio/typing/focus/menu/overview/ground/celebration holds, both reduced-motion preferences, all territories and space, bounded scene size, and real forward-feedback text in five compact layouts. Native FSRS and SM-2 each pass 16 card cases and 23 acceptance checks in disposable synthetic profiles.

The local rendering diagnostic submits 20 ratings: **63 ms p95** click-to-state latency, no observed long tasks, visible active sky mutations, and **zero scene mutations** during the answer and paused samples. This is a local diagnostic, not a hardware benchmark. Ambient travel is private renderer state, never journal progress; distance posts use committed review metres. Screenshot inspection moved passing objects into Pip’s flight band and separated the posts from bottom captions.

Evidence: `unit-v6.5.log`, `walkthrough-v6.5.log`, `forward-v6.5.log`, `forward-v6.5.json`, `layout-v6.5.log`, `performance-v6.5.log`, `performance.json`, `native-v6.5-fsrs.log`, `native-v6.5-sm2.log`, `gui-fsrs.json`, `gui-sm2.json`, `forward-flight.png`, `forward-size-*.png` and `forward-{coast,gardens,coral,frost,aurora,space}.png`. All cards and progress are synthetic; personal Anki data is untouched.

---

# Comeback validation :  Pip’s Sky Post 0.6.4

**126 automated tests pass**, including eleven new comeback tests. Coverage includes exact 59/60/61-day eligibility, distant overdue dates, filtered original due including day zero, future dates, long intervals due today, learning/preview timestamp exclusion, read-only classification, rewards and equal Hard/Good/Easy ratings, ordinary and boss penalties, mixed charge, bubble behaviour, retained partial progress, event date validation, and historical rules. Python/JavaScript parity still checks 1,450 state/effect snapshots, now with overdue cards in the random mix.

Native FSRS and SM-2 each pass **16 baseline cases and 23 acceptance checks** using disposable synthetic Anki profiles. Four new cases cover a 60-day-overdue recall, a 120-day-overdue miss, a 59-day review, and a long-interval review due today. The question snapshot and committed reward must match their pre-answer eligibility; normal Anki grading and scheduling remain active. Personal collections are untouched.

The full browser walkthrough passes all nine grouped scenarios. A separate four-check comeback walkthrough uses real ten-second countdowns and answer buttons: fall 50 m, then boost 60 m; earn 20 seeds; an Again penalty of 100 m after the glide; undo/redo; three-recall boss hits; and five compact layouts with the comeback combat hint and rest invitation. No JavaScript page errors were observed. The new public screenshot uses sample cards and synthetic progress.

Evidence: `unit-v6.4.log`, `native-v6.4-fsrs.log`, `native-v6.4-sm2.log`, `gui-fsrs.json`, `gui-sm2.json`, `walkthrough-v6.4.log`, `current-walkthrough.json`, `comeback-v6.4.log`, `comeback-v6.4.json`, `comeback-flight.png` and `comeback-size-*.png`. Previous simulations and reports below retain their original rules and prototype numbers.

---

# Combat balance validation :  Pip’s Sky Post 0.6.3

**115 automated tests pass.** Seven new tests cover both bosses and every category: one new recall, three learning/relearning recalls or ten regular recalls per hit; three-hit victories; mixed charge and discarded overflow; equal Hard/Good/Easy rewards; miss resets and practice shields; frozen rules 8 to 10 retaining one-charge recalls; active encounters across upgrades; save/load and duplicate-safe undo/redo of victories; and charge carried across Journey deliveries. Python/JavaScript parity compares 1,450 consecutive state/effect snapshots, including a new mixed-category combat sequence.

The full browser walkthrough checks both bosses through actual answer buttons, learning charge at 4/8/10, a ten-regular-card hit, a single-new-card victory, stamp undo/redo, misses, launches, rescues, all Journey destinations and five dock sizes. Adding another combat hint initially caused a panel/Pip overlap at 360×300; condensing the counter and compact line spacing fixes that overlap. The targeted layout pass verifies all five sizes with the learning charge hint and rest invitation visible. Native FSRS and SM-2 each use the baseline 12-case / 23-check suite in disposable synthetic profiles. No personal collection is modified.

Evidence: `unit-v6.3.log`, `walkthrough-v6.3.log`, `layout-v6.3.log`, `native-v6.3-fsrs.log`, `native-v6.3-sm2.log`, `current-walkthrough.json`, `current-layout.json`, `gui-fsrs.json`, `gui-sm2.json`, and the rules-11 balance simulation (17 scenarios, 100 trials each). Earlier release findings below retain their historical numbers.

---

# Release validation :  Pip’s Sky Post 0.6.2

**108 automated tests pass.** New coverage checks the exact 3,000 m encounter boundary, active bosses and flight preservation, historical rules 8/9 retaining the 10,000 m threshold, and undo across the upgrade. A JavaScript atmosphere test checks 1,800 / 2,200 / 2,800 / 3,000 m boundaries, data-driven labels, dark colours and distance-independent territory selection. Python/JavaScript parity still compares 1,398 consecutive snapshots.

The full browser walkthrough passes nine grouped scenarios, including reaching the alien at exactly 3,000 m through real answer buttons, both three-hit boss victories, all four Journey deliveries, exact rescues, undo/redo and five dock sizes. FSRS and SM-2 each pass the native 12-case / 23-check suite in disposable synthetic Anki profiles. Screenshots `space-3000.png` and `dragon-encounter.png` come from those sample-card browser interactions. Seventeen seeded balance scenarios use 100 trials each with rules 10.

Current evidence is in `test-results/unit-v6.2.log`, `walkthrough-v6.2.log`, `native-v6.2-fsrs.log`, `native-v6.2-sm2.log`, `balance-v6.2.log`, `current-walkthrough.json`, `gui-fsrs.json`, `gui-sm2.json` and rules-10 `balance-simulation.json`. Earlier release findings and the synthetic-testing limitations follow.

---

# Release validation :  Pip’s Sky Post 0.6.1

December 10, 2026. **103 automated tests pass**, including six two-rocket upgrade/replay checks and four new-card practice/historical replay checks, and six cosmetic threshold/upgrade/profile checks, and three manual-to-AnkiWeb save import checks. The Python/JavaScript parity test still compares 1,398 successive snapshots. Frozen rules 8 preserve earlier launch, new-card boost and boss damage; current rules 9 use two rockets and forgiving new-card practice.

**Native FSRS and SM-2 both pass again**, each with 12 baseline cases and 23 acceptance checks from the packaged current add-on in disposable synthetic profiles. The updated full browser walkthrough passes nine grouped scenarios, including exact accounting for two rescues / three lives, final landing, undo/redo, all deliveries, both bosses and five layouts. A targeted three-check real-time new-card walkthrough then verifies a ten-second miss costs only 5 m, a recall adds exactly 50 m from current height, and undo/redo restores those events. No JavaScript execution errors were observed.

Seventeen balance scenarios use 100 seeded trials each. Ten-second new-card sessions with 90% and 95% misses spend no rescue rockets within the 200-card horizon. At 90% missed, mean final height is about 997 m; at 95% missed, about 542 m. These are prototype simulations, not a human learning study.

Current evidence: `test-results/unit-v6.1.log`, `walkthrough-v6.1.log`, `current-walkthrough.json`, `practice-v6.1.json`, `practice-v6.1.png`, `native-v6.1-fsrs.log`, `native-v6.1-sm2.log`, `gui-fsrs.json`, `gui-sm2.json` and rules-9 `balance-simulation.json`. The detailed previous-release findings and validation limits follow; its numbers describe version 0.6.0.

---

# Validation :  Pip’s Sky Post 0.6.0

December 10, 2026, macOS, Anki 25.09.4, Python 3.13 / PyQt6 and Chromium. All study cards and profiles were synthetic; the personal Anki collection was not modified.

## Rules and replay

**84 automated tests pass.** The suite includes 20 current launch/encounter/balance tests, retained historical rule-7 checks, migration/journal tests, older rules, countdown and timer compatibility. Python/JavaScript parity compares **1,398 successive state/effect snapshots**, including both bosses, all Journey deliveries, restarts, finishes, random card mixes and millisecond glide durations.

Current assertions cover 50/60/70 m boosts from the glided height, harder new/red penalties, five-second regular neutrality, height scaling, equal Hard/Good/Easy rewards, waiting on initial misses, free first launch, grounded misses spending nothing, correct rescue spending one charge, exactly three rescue charges before loss, correct ratings at the floor, final-card delivery precedence, independent modes, uncapped height, encounters at both thresholds, alien priority, ten-card hit combos, three-hit wins, scaled attacks, partial bubbles, preserved hits on a miss, carry across Journey legs, victory deduplication, restart preservation, profile save/reload and undo/redo.

Historical rules 4 to 7 retain their rewards. Invalid times cannot append reviews; unreadable saves are preserved. Earlier UI scripts now live under `tests/legacy_ui/` as historical references; they describe the prior prototype, not the current rules.

## Native Anki

**FSRS and SM-2 both pass**, each with 12 baseline card cases and 23 acceptance checks using the packaged add-on in a disposable temporary profile. New, learning, relearning, established review, all rating buttons, cloze, image, audio and typed-answer cards are exercised. Expected outcomes use the active glide duration observed at actual submission.

Native checks verify the launchpad sidebar on deck overview; flight preservation when returning to the main deck screen; normal answer buttons; undo/redo; profile save reload; Pause/More Time; typing/audio/focus/dialog holds; Speed Focus and native auto-advance suppression/restoration; timeout revealing once without grading; manual recall after timeout; bottom docking; Route/Wardrobe/Settings; voluntary finishes and best-score rollback; separate modes; next-rating restart; final landing; last-card Journey wins; and archive installation preserving save bytes. Installed Speed Focus source is copied only into the disposable QA environment.

## UI and rendering

The current full walkthrough uses actual card buttons through launch, repeated misses, rescues, loss, manual finish, Start over, all four Journey deliveries, final letter, earned wardrobe, alien, dragon, combo-breaking attacks and both victories. Real timed glides of three/five/ten seconds end at **1,020 / 1,000 / 950 m** after a regular recall from 1,000 m. Timeout leaves grading manual.

Scenery fixtures exercise all five territories and space independently of gameplay progression. Screenshots are inspected in addition to rectangle/clipping assertions. Five standalone dock sizes are **420×850, 350×650, 594×300, 360×300 and 900×300**. Layout checks include character bounds, controls, horizontal overflow, boss/altimeter separation, and combat visibility. Reduced motion keeps numeric height and feedback accurate. The UI walkthrough records nine grouped acceptance scenarios and no JavaScript execution errors. A subsequent targeted two-scenario pass rechecks all territories and all five sizes with the rest invitation visible after the compact footer fix; it also asserts that the invitation never covers the controls.

The rendering diagnostic submits 20 ratings and records local click-to-state latency, long tasks, and idle/paused scene mutations in `test-results/performance.json`. It is a local diagnostic, not a hardware benchmark. Animations do not gate the next card.

## Balance and evidence

Fifteen production-rule scenarios use **100 seeded trials each**. Distance stops after 200 ratings or a finished run; Journey levels are independent first attempts. Waiting phases continue rather than being misclassified as defeats. All-new/all-miss sessions remain on the launchpad and complete no deliveries. Harder red sessions commonly exhaust rescues; later levels are particularly demanding. Perfect five-second regular recalls hold altitude; perfect ten-second recalls eventually exhaust three rockets. See [PILOT.md](PILOT.md) for the generated results and interpretation.

Current evidence is under `test-results/`:

| Artifact | Evidence |
| --- | --- |
| `unit-v6.log` | 84 automated tests |
| `gui-fsrs.json`, `gui-sm2.json`, `native-v6-*.log` | Native 12-case / 23-check runs |
| `current-walkthrough.json`, `current-walkthrough.log` | Current full browser walkthrough |
| `current-layout.json`, `layout-current.log` | Follow-up scenery/layout pass with the rest invitation visible |
| `current-*.png` | Launchpad, launch, jetpack, score, Journey, bosses, territories, space and dock sizes |
| `review-*.png`, `review-narrow-*.png`, `distance-score-*.png`, `journey-score-*.png` | Native Anki captures |
| `performance.json` | Local latency and scene observations |
| `balance-simulation.json` | Seeded rules-8 balance results |

Older evidence retained in that folder refers to earlier prototypes and is not presented as current validation.

## Limits

Synthetic automation is not a personal-deck or 10 to 20-person pilot. Other operating systems, Anki versions, arbitrary third-party add-ons and timers embedded in templates are untested. Speed Focus coverage applies to the installed `spdf` implementation. Native integration is version-sensitive.

The audio card uses a silent WAV, supplemented by playback-hook checks. Sound quality and assistive-technology behaviour were not assessed. Offscreen Qt, MathJax component and shutdown-close warnings occur; completed native logs have no Python traceback or Sky Post error report. Boss/territory screenshots are Chromium previews; native QA covers integration and ordinary reviewer/dock flows.

Untimed mode and Pause intentionally remove further fall. Saves are profile-local and do not sync through Anki. Unsubmitted glide time restarts when reopening a card. Finish is anchored to its preceding review; Start over is a persistent journal action rather than a new Anki undo-menu item. Commercial clearance and human playtesting remain future work.
