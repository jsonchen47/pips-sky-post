# Offline content packs

Version 0.8.1 uses built-in schema 1, content 1.8.0, rules 16. `web/content/sky-post.json` defines levels, letters, balance, cosmetics, territory palettes/thresholds, atmosphere transitions, bosses and relative SVG paths. Assets are authored local vectors. Python validates schema, level bounds and local asset paths. This is a built-in format, not an arbitrary third-party pack loader.

The renderer loads Pip, five islands, three cosmetics, terrain symbols, and encounter symbols. `world.js` maps accumulated distance to terrain and actual height to atmosphere, independently of scoring. One lift unit is ten metres; height is uncapped. `rules.js` provides the sample preview reducer; Python remains authoritative in Anki.

Save schema 3 includes ready/grounded/flying/end phases, peak height, rockets, active boss, combat combo, hits, per-run boss flags and lifetime victory stamps. New review events record rules 16, pre-answer category, mode, active `glide_seconds` and the `timed` flag frozen at answer reveal. Finish is anchored to the preceding active review. Explicit restart is an always-active mode-specific journal event. Undo/redo replays all outcomes rather than granting rewards a second time.

Frozen rules 4 to 14 retain historical balance in `legacy-v4.json` through `legacy-v14.json`. Python keeps the historical cap/bubble and airborne/timed branches. Schema-2 migration uses `legacy_v3.py` and its frozen pack. Never change an existing rule version’s semantics: add a version and keep historical replay intact. Finite lift is quantized to three decimal places using nonnegative half-up rounding in both implementations.

Future paid worlds need world IDs on saves/events, compatibility and migration, explicit artwork rights and offline entitlement behaviour. The existing authored assets retain their MIT license. Stamps now provide a starting collection; home-post-office upgrades, recurring characters and selectable themed worlds remain future work. See [LICENSING.md](LICENSING.md).

Rules 9 cap active remaining rockets at two without adding resources to upgraded saves. Historical level budgets and restart events replay under their recorded version; fresh Distance uses two rockets, and Journey uses 2/2/1/1.

New-card practice in rules 9 uses 0.05 lift/second, a 5-lift boost, no extra miss penalty and a zero boss damage factor. Frozen rules 8 retain the old 1-lift/second glide, 7-lift boost and 12-lift minimum penalty. Launch and attack replay explicitly select their recorded balance and boss definitions.

Cosmetic milestone version 2 uses 1,000/2,500/5,000 seeds. Schema-3 saves record `cosmetics_version` and `legacy_unlocks`; older schema-1/2/3 saves infer earned items from their former milestones before saving the new marker. New saves never receive legacy thresholds.

Rules 10 move the alien encounter to 3,000 metres. Rules 8 and 9 retain their 10,000-metre triggers during replay. Atmosphere zones derive from the same content thresholds as their palettes: darken at 1,800 m, stars from 2,200 m, full stars at 2,800 m and full space at 3,000 m. Existing active bosses keep their hits and combo.

Rules 11 weight successful combat recalls using `bosses.recall_charge`: new 10, learning/relearning 4, regular 1. Both bosses require ten charge for each of three hits; a hit resets charge with no overflow carry. Any miss clears charge, retaining completed hits and the existing category-specific damage shields. Existing `boss_combo` values remain valid ten-charge meter values, so active encounters need no conversion. Frozen rules 8 to 10 still count each historical recall as one during journal replay. The pre-answer category determines charge; Hard/Good/Easy are equal.

Rules 12 add the `overdue` category. `scheduling.py` reads the pre-answer type/queue and scheduler day; only review queue 2 qualifies at 60+ days past due, using `odue` when `odid` is set. Learning and preview Unix timestamps are never treated as day indices. See the target version’s [card queue definitions](https://github.com/ankitects/anki/blob/25.09.4/rslib/src/card/mod.rs) and [scheduler day API](https://github.com/ankitects/anki/blob/25.09.4/pylib/anki/scheduler/base.py). No scheduling fields are written. Journal events retain the category and integer `overdue_days`; replay does not query current dates. Historical rules 4 to 11 cannot receive the new category. Existing schema-3 events without overdue metadata default to zero and keep their old outcomes.

Comeback balance: 6-lift boost, 0.5 lift/second fall, 10-lift or 10% miss penalty, 20 bonus metres/seeds; boss factor 0.25 and charge 4. Comeback misses reset the study streak like regular reviews unless cushioned by a bubble. New/red rules remain unchanged.

Version 0.6.5 is a renderer-only release and retains rules 12. `motion.js` owns presentation gating and the next 100-metre post calculation. `flight.js` keeps ambient travel separate from camera/review coordinates and uses bounded SVG tiles for passing scenery. Distance posts derive from committed metres, not the ambient clock. Both standalone and native entry points load `motion.js` before `flight.js`. No save migration or new rule version is needed.

Rules 13 replace automatic tailwinds with `balance.wind_pickup`: chain 4, an exclusive nine-second deadline, 100 awarded metres and a three-second presentation rush. `Run.gust_streak` is a separate 0 to 4 counter. A miss clears it; a late correct answer starts at one; a successful catch clears it. A frame at zero lift cannot collect. Pickup rewards are added before delivery/score calculation. Successful deliveries carry a waiting pickup into the next leg; defeats/new Distance runs start fresh. Frozen rules 12 retain automatic tailwinds even for late historical answers.

The existing recorded `glide_seconds` supplies active thinking time. Audio, typing, focus, dialogs, Pause and answer-checking holds remain effective. Untimed questions do not accumulate additional active glide time. The renderer uses the same window for its ring and cue, and never grants a reward itself. It animates the pickup into Pip, places it away from boss/height panels, and keeps the rush’s local clock separate from score.

Native `theme_manager.night_mode` is sent in the view payload and republished on `theme_did_change`; browser previews fall back to `prefers-color-scheme`. Theme state is presentation, not save/journal state. The authored `wind-pickup.svg` is covered by the project’s MIT notice.

Version 0.6.7 retains rules 13. `audio.js` contains the original procedural score/effect synthesis and the presentation-only audio policy. Settings add independent `music`, `sound_volume`, `music_volume` and `audio_muted` values; existing `sound` choices survive. AudioContext creation is lazy, muted/held voices and schedulers are stopped, effects deduplicate by committed effect serial, and native AV hooks publish an immediate card-audio hold. Leaving the reviewer explicitly tears audio down. Sound previews are a short user-triggered exception from inactive Settings, not background playback.

Optional `creator_links` contain one `tip` entry for `https://ko-fi.com/jaysun47`; an empty array hides the support section. Python validates known HTTPS provider hosts and fixed IDs before opening an external browser. The UI hides unconfigured support controls and sends IDs rather than URLs. No credentials, payment SDK, remote validation or purchase entitlement is bundled. Dark-mode lantern halos and Pip’s rim light are renderer effects; they do not change world/height rules.

## Lantern Nights: rules 14

`pickups.py` resolves a pickup at the submitted forward sweep, using the linearly interpolated height between the projected pre-rating lift and the normal post-rating lift. Tolerance is 12 m; the new reward cannot extend its own reach. A live offer records kind, absolute height and forward distance, age, sequence index and eligible-card cadence. It expires after three subsequent airborne ratings or on passing. Spawn every four eligible cards, 60 m ahead, with two lanterns between rare items and rare sequence fan/fan/fan/shield. Upper targets are +30 m; lower targets are −60 m, or −30 m for comeback cards; new cards always spawn above. Minimum height is 25 m.

Warmth multiplies the ordinary boost by 1.1 and the combined miss penalty by 0.9 before bubble absorption. It lasts two airborne ratings and refreshes without stacking. Full shields absorb the next nonzero penalty before ordinary bubbles. A newly caught fan adds five lift units before landing checks. Zero projected height cannot collect. Launches do not consume warmth or advance pickup cadence. Landing and delivery clear pending geometry; successful Journey legs carry warmth, guard and cadence into the next ready run.

Ended runs remain on their score through wrong answers. A correct answer creates the next ready run, counts study effort and earns ordinary recall seeds without launch distance. The following recalled card launches. The final landing presentation is independent from authoritative state; impact/get-up, dance and delayed score reveal never gate the reviewer. Reduced motion reveals the score immediately.

Cosmetic definitions now have head/bag/back slots and either a seed cost or a boss requirement. Unlocks derive from replayed victory counts; existing wins qualify. Valid equipment intent persists while an undone victory temporarily removes eligibility. Authored SVG layers implement the Dragonwing Cape and Star Courier Helmet.

`SkyWorld.palette(distance, height, theme='light')` adds a middle stop and authored dark colours. The default two-argument palette stays compatible. Night UI colours are separate from twilight/space colours; camera or viewport geometry cannot affect collection. Offline procedural audio adds lantern and fan cues. No payment entitlements or remote content are introduced.

## Compatibility release: 0.6.9

The manifest range becomes point versions 66 through 250904, matching the AnkiWeb branch. No content or journal semantics change. `TimerOwnership` detects native auto-advance support, calls only available clear/resume functions and never manufactures missing flags on older reviewers. Speed Focus gating remains independent of native auto-advance.

`card_audio_active()` reads `current_player` and `_enqueued`, which agree across the tested versions, instead of relying on the misleading old `queue_is_empty()` result. See the version-pinned [Anki 23.10.1 audio implementation](https://github.com/ankitects/anki/blob/23.10.1/qt/aqt/sound.py) and [Anki 24.11 implementation](https://github.com/ankitects/anki/blob/24.11/qt/aqt/sound.py). Native reviewer capability differences are checked against the [2.1.66 reviewer](https://github.com/ankitects/anki/blob/2.1.66/qt/aqt/reviewer.py).

CSS supplies ordinary background colours before optional `color-mix()` declarations. The renderer avoids logical-assignment syntax and `replaceChildren()` for wider web-engine compatibility. Native QA isolates profiles and temporary directories; PyPI runtimes use macOS afplay for the synthetic WAV through Anki’s real AV queue, and version-update checks are disabled only inside QA processes. These test adaptations are not shipped as runtime behaviour.

## Compatibility release: 0.6.10

The maximum point version becomes 261100 (Anki 26.11); the minimum stays 66. The AnkiWeb branch uses the same range. There are no content, save or gameplay changes.

## Flight courses: rules 15

`route_flight.py` and the matching browser helpers build bounded clusters from the saved pickup index, world distance and height. Targets do not re-roll when a card arrives or a window changes. A submitted recall sweeps a quantized arc, applies impulses only at actual collisions and can extend its remaining reach, with at most three targets per card. A charged wind bonus requires a course collision in the turn window. Newly spawned clusters cannot be hit by the same event. `flight_path` and `route_events` in the transient effect drive the camera and bank animation; no animation callback changes saves or awards anything. Rapid ratings replace the presentation path instead of queueing rewards.

Rules 15 add `landed` to the run phases. An exhausted landing records the final distance and best score while keeping the score view hidden. Wrong answers hold that stage. A recalled card records a score acknowledgment and awards ordinary recall seeds without forward distance, launch or rocket use. Later recalled cards prepare the pad and launch, respectively. Manual Finish Flight and successful deliveries retain their existing score behavior. The landing phase persists through save/load and undo/redo. Old rules-14 events retain their earlier immediate end phase and pickup semantics.

The existing schema-3 journal remains in use. Historical events without `timed` default to true; rules before 15 ignore that flag. No profile migration or new scheduler mutation is required.

Rules 16 add analytic swept contacts during active glide time. Their provisional fan, warmth and shield effects are derived from the saved course plus the card’s elapsed glide; the submitted review commits them once, including on Again. Target IDs are shared with the answer sweep to prevent duplicate collection. Rules 15 retain their original content and browser fixture for replay regression checks. Presentation paths queue independently of the journal; scenery uses fixed overscan cells.

Rules 16 also soften review glide to 0.6 lift/second with a 20 lift/20% miss and red glide to 0.5 with a 12 lift/12% miss. New cards retain their prior rules. Current boss strikes use 40 lift/30%. A settings marker upgrades the old ten-second default to twelve once; saves after this release preserve later explicit ten-second choices. Course height offsets are 42/37/67 m to match the gentler descent.

## Buffered audio: version 0.8.1

Gameplay remains content 1.8.0 and rules 16. The original composition is rendered at build time by `tools/render_audio.mjs` using `tools/audio_score.js`. The music and fifteen mono PCM WAV effect clips live under `web/assets/audio/`, with a manifest of durations, levels and hashes. Native web exports include WAV files. No browser oscillator, dynamics compressor or music scheduling interval runs during study.

The audio engine caches decoded clips, uses one looping music source, limits effects to four voices, changes gain automation only on real setting changes, and requests playback latency without forcing a sample rate. Effects-only idle does not create a context. Finished effects and focus/mute holds suspend it; generation checks cancel stale decode callbacks. Music keeps its position across holds. Existing audio settings and progress need no migration.
