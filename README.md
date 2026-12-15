# Pip’s Sky Post: Anki Study Game

A free, offline Anki gamification add-on. Recall flashcards to boost Pip through glowing lanterns, collect power-ups and encounter bosses, alongside your existing cards and normal grading buttons.

**Install:** [Get Pip on AnkiWeb](https://ankiweb.net/shared/info/1395185067). In Anki, choose **Tools → Add-ons → Get Add-ons**, enter **1395185067**, then restart.

![Pip’s Sky Post Anki study game, with sample flashcard answers launching Pip and revealing a wind power-up](docs/promo/gameplay.gif)

*Real gameplay from the working preview, using sample cards in untimed mode. No personal collection is shown.*

Choose timed or untimed flight, chase a Distance score or follow the Journey, and switch optional music and sound effects on or off. Hard, Good and Easy earn identical rewards.

Version **0.8.7** keeps the dotted flight guide attached to Pip while his pose changes. Altitude labels use short ruler ticks.

Version **0.8.6** uses full flight animation by default. Reduced motion remains available in Pip’s settings.

Version **0.8.5** attaches the dotted recall guide to Pip, clears it when you reveal the answer, and shows when reduced motion is active.

Version **0.8.4** keeps the scenery aligned during boosts and preserves flight arcs when cards are rated quickly. The default countdown is 15 seconds, and Flight motion in Settings can follow your system or use your choice for Pip.

Version **0.8.3** gave the dragon and alien new artwork and combat animations. The dragon breathes fire, the alien fires a beam, and Pip throws a boomerang on each successful recall. Blue menus frame an indigo-purple-rose sky, with warm lanterns and deeper space at 3,000 m.

![Lantern warmth beside sample Anki cards](docs/screenshots/night-study.png)

## Install

Install from [AnkiWeb](https://ankiweb.net/shared/info/1395185067) with code **1395185067** using Tools → Add-ons → Get Add-ons, then restart Anki.

For installation from a file:

1. Download [pips-sky-post-0.8.7.ankiaddon](https://github.com/jsonchen47/pips-sky-post/releases/download/v0.8.7/pips-sky-post-0.8.7.ankiaddon).
2. In Anki choose **Tools → Add-ons → Install from file**, select the package, and restart Anki.
3. Select a deck. Pip’s resizable sidebar opens on the overview; studying uses Anki’s normal cards and answer buttons. Narrow windows put the game underneath.

If moving from an earlier file-installed copy to AnkiWeb, disable the old “Pip’s Sky Post” entry before restarting so both copies do not run. The new copy imports that profile’s existing manual-install save once without overwriting an existing save.

Available for **Anki desktop 2.1.66 to 26.11**. Native compatibility checks cover 2.1.66, 23.10.1, 24.11, 25.02.7, 25.09.4 and 26.11 on macOS with Qt 6, using SM-2 and FSRS where available. Windows, Linux and Qt 5 builds have not been validated in this release. Upgrade over the previous version. Existing submitted progress, seeds, scores, clothing, letters and both modes’ flights are retained. Previous reviews replay with their recorded rules. Anki mobile/web clients cannot run this desktop add-on.

## Anki version compatibility

AnkiWeb previously offered this add-on only to Anki 25.09.4, then expanded to older releases in 0.6.9. Version 0.6.10 also permits Anki 26.11. Both the installer manifest and the AnkiWeb branch now cover 2.1.66 to 26.11; use the same code **1395185067**.

Older reviewers without native auto-advance still suppress and restore the tested Speed Focus timers. The adapter reads actual audio queue/player state because older Anki versions reversed the meaning of `queue_is_empty()`. This prevents an empty audio queue from keeping the flight paused. Older web engines receive plain colour fallbacks and do not need newer logical-assignment or DOM replacement APIs. Historical rewards retain their original rules; new reviews use rules 16.

## Launch, glide and rescue

A fresh flight waits on the launchpad. **The first correct answer launches Pip to 1,000 m without spending a rocket.** Misses before launch keep him on the ground. There is no height ceiling: the camera follows a larger world, with a numeric altimeter, height guides and saved peak height.

Regular cards fall **6 metres per active second** and red cards fall **5 metres per active second** while the question is visible. New cards fall gently at **0.5 metres per second**. Comeback reviews fall at **5 metres per second**. Recall adds a fixed boost from the height reached while thinking:

| Pre-answer card type | Recall boost | Extra Again penalty |
| --- | ---: | --- |
| New | 50 m | None; practice shield also blocks boss damage |
| Comeback (60+ days overdue) | 60 m | 100 m or 10% of height |
| Learning/relearning (“red”) | 60 m | At least 120 m or 12% of current height |
| Regular review | 50 m | At least 200 m or 20% of current height |

These are base values before timing and pickup bonuses. Use whichever penalty is larger. Hard, Good and Easy earn identical rewards. Before timing bonuses, a five-second regular recall gains 20 m and red gains 35 m. At the 15-second default, an unassisted regular recall loses 40 m, a red recall loses 15 m and a new recall gains 42.5 m. New misses lose only the slow glide, with no extra penalty. At ten seconds per new card, one recall and nine misses roughly balance height; even a 95% miss sequence loses only about 2.5 m per card. This gives unfamiliar cards room for failed attempts.

The optional countdown defaults to twelve seconds. Upgrading changes the old ten-second default to twelve once; other saved durations are retained, and later manual choices stay saved. Timeout reveals once and opens the parachute; **you still choose the rating**. Revealing the answer pauses falling. More Time extends the question at the same fall rate; changing duration retains the fall already made. Untimed mode and Pause remove further time pressure. Audio, typing, dialogs, loss of focus and browsing the other tabs pause active glide time.

**At ground, Pip equips a jetpack. A wrong answer leaves him there; a correct answer spends one rescue rocket and relaunches to 1,000 m.** Distance starts with two rockets: three lives including the initial flight. A landing with none left ends the run. Reaching the floor during a question also requires a rescue on the committed rating, including a correct one. The final Journey delivery wins before a landing spends a rocket.

Returning to the main deck screen preserves the flight. **Start over** resets only the selected mode to its launchpad and restores its rocket budget, preserving seeds, clothing, letters, completed deliveries, stamps and best scores. A Distance restart banks its current score. An unsubmitted question’s timer restarts when reopened.

## Flight rewards and modes

While airborne, every rating moves forward 20 m; recall adds another 10/15/20 m and seeds for regular/red/new. Comeback recalls instead earn 20 bonus metres and 20 seeds. Waiting on the ground counts study effort and Journey card progress without moving forward. Four consecutive recalls charge a tailwind. On the next recall, lining up the turn and catching a course pickup releases 100 extra forward metres and a three-second visual rush. A miss, an unaligned turn or a missed course resets the separate wind chain. Audio, typing, focus, dialogs and Pause hold active thinking time. Untimed mode assists the turn. New/red misses can preserve the ordinary study streak while resetting this separate chain. A bubble arrives at 10, 20, 30…, holding one maximum. It cushions the next nonzero miss penalty by 50 m and preserves the study streak; protected new misses do not spend it. New/red misses preserve the study streak; boss combos always reset on any miss.

**Distance** is the default, with 500 m milestones and a previous-best marker. **Finish Flight** banks a score voluntarily. Pip dances while the next Anki question remains available; its timer waits. After the final landing, the same small Pip falls to the ground, gets up and dances with a sign showing the run distance while fireworks fill the sky. A recalled card opens the flight summary. Another recalled card returns him to the launchpad; a separate recall launches him. Wrong answers keep the current landing, score or launchpad screen. These ratings count once; the animation never blocks Anki. Reduced motion uses a static landing with the same score gate.

**Journey** carries letters through four deliveries:

| Destination | Rated cards | Rockets |
| --- | ---: | ---: |
| Lantern Village | 40 | 2 |
| Windmill Ridge | 50 | 2 |
| Star Observatory | 60 | 1 |
| Old Post Office | 70 | 1 |

Every rated card advances effort, including misses while waiting for launch. Delivery completes after a launch/airborne review; waiting on the launchpad alone cannot deliver a letter. Defeat retries only the current level. The last rating wins before a rescue or defeat; celebrations wait for the next rating. After the final delivery, another tour begins. Route holds collected letters.

Modes preserve separate flights and encounters. Seeds, clothing, letters and stamps are shared. The acorn helmet, satchel and night cape unlock automatically at 1,000, 2,500 and 5,000 lifetime seeds; equipping never spends seeds. Previously earned cosmetics remain available after upgrading. A rest invitation appears every 25 reviews.

## Fly through a power-up

A nearby course is generated at launch and after each completed cluster, using saved world distances and heights. Each cluster starts 48 m ahead and contains three targets spaced 30 m apart. The sequence alternates lantern/fan/lantern and lantern/fan/shield. The next course appears after the current sweep, so it cannot be collected during its own creation.

The dotted arc previews a recalled-card maneuver. In timed mode, the regular-card turn window is 3 to 6 active seconds; learning and comeback cards use 2 to 8, and new cards use 1 to 9. A lined-up recall adds 40 forward metres and 20 m lift, or 5 m lift for new cards. Timing locks when the answer is revealed, not when you select the rating. Hard, Good and Easy remain equal. Untimed mode offers assisted turns and wider pickup reach.

During the question, the camera advances slowly by up to 16 provisional metres while Pip descends. These provisional metres do not award score. A committed rating then follows the same world-space path used for collision checks. A caught lantern or shield adds 25 forward metres; a fan adds 35 forward metres and ramps up to 30 m lift over the next 30 m of travel. A catch can extend the sweep into another pickup, up to three per card. Extra coasting beyond the initial arc loses 0.08 m height per forward metre.

The active waiting glide also checks contact with each target. Falling through a lantern, fan or shield counts before reveal, even if you later choose Again. The fan lifts over 0.6 seconds; warmth or a shield can help with that answer. Bonus distance and saved buffs commit when you submit the rating. Each target counts once across the glide and answer animation; waiting outside a target gives no reward. Reopening an unsubmitted question restarts its provisional glide.

Recalls must cross near a target's height. Timed tolerances are 18 m for reviews, 24 m for learning, 42 m for new cards and 32 m for comeback cards; untimed assistance uses 85 m. The Again maneuver cannot collect new targets, but keeps contacts already made during the waiting glide. Waiting without a contact awards nothing, and a fan cannot rescue a flight already grounded during thinking time. Passing scenery is prebuilt in fixed world cells beyond all four viewport edges. Course targets retain their world positions through falls and remain visible until they leave the camera; new targets fade in. Rapid answers join the displayed flight path without teleporting Pip or delaying grading. Targets remain fixed until passed; the old three-card expiry and every-four-card appearance rule belong to recorded rules 14.

Lantern warmth gives 10% more recall height and 10% less combined miss/boss damage on the next two airborne rated cards. It refreshes without stacking and does not change passive descent, seeds or boss charge. A full shield blocks one later wrong-answer height penalty, including a boss attack, and preserves the study streak. Hold one full shield; further shields refresh protection. It takes priority over the ordinary 50 m bubble without spending it. Wrong answers still reset boss charge. Newly collected warmth and shields affect later cards.

Courses and buffs save per mode and replay through undo/redo. Successful Journey legs carry buffs and sequence progress, while pending course targets clear at location changes. Fresh flights, retries and explicit resets clear run-specific items. Reduced motion uses static targets and status text.

## A larger world and encounters

Forward distance changes the scenery: **Cloud Coast → Lantern Gardens (2,000 m) → Coral Canyons (4,500 m) → Frostwake Isles (7,500 m) → Aurora Reach (11,000 m)**. Journey uses cumulative route offsets. Height independently darkens the atmosphere from 1,800 m; stars appear from 2,200 m, with full space at 3,000 m.

A **Poststorm Dragon** appears after 8,000 m travelled. A **Star Courier Alien** appears at 3,000 m above ground. One encounter runs at a time; space gets priority if both thresholds are crossed together.

Each needs **three hits to defeat**. A hit takes **one new-card recall, three learning/relearning recalls, or ten regular recalls** without a miss. Mixed categories fill the same ten-charge meter: new +10, learning/relearning +4, regular +1. A hit empties the meter without carrying excess charge forward. A miss resets the current meter; landed hits stay. Hard, Good and Easy give equal charge. The HUD shows the number of recalls needed for the current card category. Its attack costs at least 400 m or 30% of height, scaled to 75% strength for red, subject to the ordinary miss penalty minimum. The new-card shield blocks boss damage while a miss still resets the combat combo. Bubbles cushion 50 m. Grounded misses cannot spend rockets. Surviving Journey encounters carry into the next leg. Each boss can be beaten once per Distance run or Journey tour, awarding a persistent stamp; the next qualifying review can start the other encounter. Start over clears that mode’s active encounter.

During combat, Again triggers the dragon’s fire breath or the alien’s beam. Pip starts dropping when the attack reaches him. A successful recall throws a boomerang. Every throw makes the boss flinch, and filling the charge meter lands a full hit. The third full hit sets off a burst, and the first victory sends the new item into Wardrobe. Later victories still burst. Pip keeps flying and can collect power-ups during combat. Reduced motion shows still combat feedback.

The first victory against the dragon unlocks the **Dragonwing Cape**; the first alien victory unlocks the **Star Courier Helmet**. Existing saved victories qualify automatically. The Dragonwing Cape gives Pip a fire attack and the Star Courier Helmet gives him a laser. Both attacks use the existing charge meter. When both items are equipped, the most recently equipped boss item sets the attack. A small notice offers Equip or Later without delaying the next card. Headwear and capes replace other items in their slot; bags remain independent. Undoing the only qualifying victory temporarily removes access, and redo restores it.

## See the flight move forward

Nearby leaves, wind lanterns and cloud wisps pass faster than distant scenery. Space uses floating rock fragments and a slowly drifting starfield. Each rated airborne card moves the world toward its earned distance; recalls add a stronger forward sweep. The feedback line shows the exact metres earned by that rating.

Distance mode has a **post every 100 metres**, with a progress bar and metres remaining to the next post. Journey keeps its delivery progress bar. Passing scenery is a visual glide; saved distance and posts advance through rated cards. Returning to an earlier review with Undo restores the posts and progress.

Movement rests while checking the answer, during Pause, typing/audio/focus holds, browsing menus, ground waiting and score screens. Flight motion defaults to Full animation and uses the setting chosen in Pip. If you see Reduced motion beside the flight controls, select it to open Settings. Flight motion lets you choose Full animation or Reduced motion for Pip. Reduced motion uses still scenery and numeric progress. Motion never gates the next card.

## Optional music and sound

Audio starts off. The music-note button beside the seed counter enables game audio and provides a quick master mute. Settings has separate **Sound effects** and **Background music** switches, independent 0 to 100% sliders, and a sound preview. Preferences save separately for each profile. Existing users keep their old effects choice; music is off until enabled.

The original, gently looping instrumental score and effect clips are bundled with the add-on. Music plays as one buffered loop instead of being synthesized live. Recall, wind pickups, launches/rescues, landings, bubbles, boss encounters/hits, deliveries and endings use distinct soft cues. Playback works offline with no streaming service. Effects-only idle does not keep the audio device running; ordinary foreground clicks do not wake it. Card audio, typing/focus/dialog holds, Pause and leaving study silence the game. Music can continue in Settings for volume adjustment; Route/Wardrobe are quiet. Reduced motion does not force audio off.

## Optional creator support

**Support Pip** in Settings opens [jaysun47 on Ko-fi](https://ko-fi.com/jaysun47) for optional tips. Studying stays free; support does not change rewards, rockets or wardrobe unlocks. No purchase grants game items in this release. The add-on holds no payment credentials. See [MONETIZATION.md](MONETIZATION.md) for payout setup and future content options.

## More room for the sky, in either theme

The header and footer use less vertical space, giving the scene about 68% of a 420×850 sidebar and 58% of a 350×650 sidebar. Controls remain available in smaller docks. Current height and peak height stay in the scene; Distance keeps its 100-metre post bar, and Journey keeps delivery progress.

The panel follows Anki’s resolved light/dark theme live, including when Anki follows the system setting. A standalone preview follows the OS preference. Dark mode uses navy menus, cream storybook headings and gold accents. Its sky retains the approved indigo-purple-rose twilight and gradually loses the rose as it approaches blue-black space. Light mode uses parchment surfaces with blue accents. No separate game theme setting is required.

## Comeback reviews

A regular review **60 or more days past its due date** gets the comeback bonus. This uses Anki’s scheduler day and the original due date for reviews in filtered decks; card age and long intervals alone do not qualify. New and learning/relearning cards keep their own rules. Eligibility is captured before answering and recorded with that review, so a later due-date change cannot alter its undo/redo reward.

Comeback recalls add **60 m**, **20 seeds** and **20 bonus forward metres**. The question glide falls at **5 m/s**. Again costs **100 m or 10% of post-glide height**, whichever is greater, and resets the study streak unless a bubble cushions it. Boss charge is **+4**, giving a hit in three comeback recalls; a boss miss costs at least **125 m or 10% of height**. Completed boss hits stay. The bonus is fixed for all eligible ages and does not grow with additional delay. Hard, Good and Easy remain equal, and Anki scheduling is unchanged.

## Controls, saves and compatibility

Normal Anki grading and shortcuts remain. **Tools → Pip’s Sky Post → Enable Sky Post** toggles the game. Sound starts muted. Reduced motion uses static scene feedback with accurate timer/height numbers. Animations never gate grading.

Undo/redo replays recorded active glide, pre-answer category, mode and rules version, including launch, rescues, boss hits/stamps, scores and level boundaries. Finish follows its preceding review’s undo state. Start over is a persistent journal action; it is not a separate Anki undo-menu item.

During review, Sky Post temporarily suppresses the tested Speed Focus implementation and native auto-advance, restoring them on exit. Saved deck options are unchanged. Other timer add-ons and timers embedded in templates are not integrated.

Saves are local under `user_files/profiles/`, keyed by profile folder path, and do not sync through Anki. Back up that folder to move progress. Renaming/moving a profile creates a separate save. Version-1 and schema-2 migrations preserve backup copies; unreadable saves are kept for repair. Schema 3 and frozen rules 4 to 15 preserve previous rewards alongside new rules 16. Upgrading caps remaining rockets at two without refilling spent rockets or resetting collections.

Artwork is authored editable SVG. Content, territory palettes, sky thresholds and encounters live in `web/content/sky-post.json`. The add-on loads no remote assets or telemetry. See [CONTENT-PACKS.md](CONTENT-PACKS.md), [PILOT.md](PILOT.md), [LICENSING.md](LICENSING.md), [UX-REVIEW.md](UX-REVIEW.md) and [TEST-REPORT.md](TEST-REPORT.md). Release details and listing copy are in [RELEASE-NOTES.md](RELEASE-NOTES.md) and [ANKIWEB-LISTING.html](ANKIWEB-LISTING.html).

## Develop and validate

```sh
python3 -m unittest discover -s tests -v
python3 tests/balance_simulation.py
python3 -m http.server 8785 --bind 127.0.0.1
node tests/current_walkthrough.mjs
node tests/audio_glow_walkthrough.mjs
node tests/lantern_nights_walkthrough.mjs
AUDIO_ON=1 node tests/performance.mjs
python3 build.py
```

The Node UI tests need Playwright and Chromium; their defaults point to the local bundled runtime. Native QA uses `tests/gui_smoke.py` with Anki’s Python environment, optionally `--fsrs`, and creates disposable synthetic profiles. The [interactive preview](http://127.0.0.1:8785/preview/) uses sample cards, Space to reveal, 1 to 4 to rate, Undo/Redo, and selectable card types. It never connects to a personal collection.
