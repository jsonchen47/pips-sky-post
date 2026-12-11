# Offline content packs

Version 0.6.6 uses built-in schema 1, content 1.5.0, rules 13. `web/content/sky-post.json` defines levels, letters, balance, cosmetics, territory palettes/thresholds, atmosphere transitions, bosses and relative SVG paths. Assets are authored local vectors. Python validates schema, level bounds and local asset paths. This is a built-in format, not an arbitrary third-party pack loader.

The renderer loads Pip, five islands, three cosmetics, terrain symbols, and encounter symbols. `world.js` maps accumulated distance to terrain and actual height to atmosphere, independently of scoring. One lift unit is ten metres; height is uncapped. `rules.js` provides the sample preview reducer; Python remains authoritative in Anki.

Save schema 3 includes ready/grounded/flying/end phases, peak height, rockets, active boss, combat combo, hits, per-run boss flags and lifetime victory stamps. Review events record rules 13, pre-answer category, mode and active `glide_seconds`. Finish is anchored to the preceding active review. Explicit restart is an always-active mode-specific journal event. Undo/redo replays all outcomes rather than granting rewards a second time.

Frozen rules 4–12 retain historical balance in `legacy-v4.json` through `legacy-v12.json`. Python keeps the historical cap/bubble and airborne/timed branches. Schema-2 migration uses `legacy_v3.py` and its frozen pack. Never change an existing rule version’s semantics: add a version and keep historical replay intact. Finite lift is quantized to three decimal places using nonnegative half-up rounding in both implementations.

Future paid worlds need world IDs on saves/events, compatibility and migration, explicit artwork rights and offline entitlement behaviour. The existing authored assets retain their MIT license. Stamps now provide a starting collection; home-post-office upgrades, recurring characters and selectable themed worlds remain future work. See [LICENSING.md](LICENSING.md).

Rules 9 cap active remaining rockets at two without adding resources to upgraded saves. Historical level budgets and restart events replay under their recorded version; fresh Distance uses two rockets, and Journey uses 2/2/1/1.

New-card practice in rules 9 uses 0.05 lift/second, a 5-lift boost, no extra miss penalty and a zero boss damage factor. Frozen rules 8 retain the old 1-lift/second glide, 7-lift boost and 12-lift minimum penalty. Launch and attack replay explicitly select their recorded balance and boss definitions.

Cosmetic milestone version 2 uses 1,000/2,500/5,000 seeds. Schema-3 saves record `cosmetics_version` and `legacy_unlocks`; older schema-1/2/3 saves infer earned items from their former milestones before saving the new marker. New saves never receive legacy thresholds.

Rules 10 move the alien encounter to 3,000 metres. Rules 8 and 9 retain their 10,000-metre triggers during replay. Atmosphere zones derive from the same content thresholds as their palettes: darken at 1,800 m, stars from 2,200 m, full stars at 2,800 m and full space at 3,000 m. Existing active bosses keep their hits and combo.

Rules 11 weight successful combat recalls using `bosses.recall_charge`: new 10, learning/relearning 4, regular 1. Both bosses require ten charge for each of three hits; a hit resets charge with no overflow carry. Any miss clears charge, retaining completed hits and the existing category-specific damage shields. Existing `boss_combo` values remain valid ten-charge meter values, so active encounters need no conversion. Frozen rules 8–10 still count each historical recall as one during journal replay. The pre-answer category determines charge; Hard/Good/Easy are equal.

Rules 12 add the `overdue` category. `scheduling.py` reads the pre-answer type/queue and scheduler day; only review queue 2 qualifies at 60+ days past due, using `odue` when `odid` is set. Learning and preview Unix timestamps are never treated as day indices. See the target version’s [card queue definitions](https://github.com/ankitects/anki/blob/25.09.4/rslib/src/card/mod.rs) and [scheduler day API](https://github.com/ankitects/anki/blob/25.09.4/pylib/anki/scheduler/base.py). No scheduling fields are written. Journal events retain the category and integer `overdue_days`; replay does not query current dates. Historical rules 4–11 cannot receive the new category. Existing schema-3 events without overdue metadata default to zero and keep their old outcomes.

Comeback balance: 6-lift boost, 0.5 lift/second fall, 10-lift or 10% miss penalty, 20 bonus metres/seeds; boss factor 0.25 and charge 4. Comeback misses reset the study streak like regular reviews unless cushioned by a bubble. New/red rules remain unchanged.

Version 0.6.5 is a renderer-only release and retains rules 12. `motion.js` owns presentation gating and the next 100-metre post calculation. `flight.js` keeps ambient travel separate from camera/review coordinates and uses bounded SVG tiles for passing scenery. Distance posts derive from committed metres, not the ambient clock. Both standalone and native entry points load `motion.js` before `flight.js`. No save migration or new rule version is needed.

Rules 13 replace automatic tailwinds with `balance.wind_pickup`: chain 4, an exclusive nine-second deadline, 100 awarded metres and a three-second presentation rush. `Run.gust_streak` is a separate 0–4 counter. A miss clears it; a late correct answer starts at one; a successful catch clears it. A frame at zero lift cannot collect. Pickup rewards are added before delivery/score calculation. Successful deliveries carry a waiting pickup into the next leg; defeats/new Distance runs start fresh. Frozen rules 12 retain automatic tailwinds even for late historical answers.

The existing recorded `glide_seconds` supplies active thinking time. Audio, typing, focus, dialogs, Pause and answer-checking holds remain effective. Untimed questions do not accumulate additional active glide time. The renderer uses the same window for its ring and cue, and never grants a reward itself. It animates the pickup into Pip, places it away from boss/height panels, and keeps the rush’s local clock separate from score.

Native `theme_manager.night_mode` is sent in the view payload and republished on `theme_did_change`; browser previews fall back to `prefers-color-scheme`. Theme state is presentation, not save/journal state. The authored `wind-pickup.svg` is covered by the project’s MIT notice.
