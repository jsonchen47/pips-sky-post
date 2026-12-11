# Pip’s Sky Post

A local Anki desktop add-on about a sugar glider carrying lost letters. Version **0.6.7** adds original background music, distinct sound effects, separate volume controls and a quick mute. Floating paper lanterns glow yellow-orange, especially in dark mode, and Pip has a gentle rim light so he stays easy to follow.

![Pip’s warm glow and passing lanterns in dark mode](docs/screenshots/audio-glow-dark.png)

## Install

Install from [AnkiWeb](https://ankiweb.net/shared/info/1395185067) with code **1395185067** using Tools → Add-ons → Get Add-ons, then restart Anki.

For installation from a file:

1. Download [pips-sky-post-0.6.7.ankiaddon](https://github.com/jsonchen47/pips-sky-post/releases/download/v0.6.7/pips-sky-post-0.6.7.ankiaddon).
2. In Anki choose **Tools → Add-ons → Install from file**, select the package, and restart Anki.
3. Select a deck. Pip’s resizable sidebar opens on the overview; studying uses Anki’s normal cards and answer buttons. Narrow windows put the game underneath.

If moving from an earlier file-installed copy to AnkiWeb, disable the old “Pip’s Sky Post” entry before restarting so both copies do not run. The new copy imports that profile’s existing manual-install save once without overwriting an existing save.

Targets **Anki 25.09.4 on macOS**. Upgrade over the previous version. Existing submitted progress, seeds, scores, clothing, letters and both modes’ flights are retained. Previous reviews replay with their recorded rules. Anki mobile/web clients cannot run this desktop add-on.

## Launch, glide and rescue

A fresh flight waits on the launchpad. **The first correct answer launches Pip to 1,000 m without spending a rocket.** Misses before launch keep him on the ground. There is no height ceiling: the camera follows a larger world, with a numeric altimeter, height guides and saved peak height.

Regular and red cards fall **10 metres per active second** while the question is visible. New cards fall gently at **0.5 metres per second**. Comeback reviews fall at **5 metres per second**. Recall adds a fixed boost from the height reached while thinking:

| Pre-answer card type | Recall boost | Extra Again penalty |
| --- | ---: | --- |
| New | 50 m | None; practice shield also blocks boss damage |
| Comeback (60+ days overdue) | 60 m | 100 m or 10% of height |
| Learning/relearning (“red”) | 60 m | At least 200 m or 20% of current height |
| Regular review | 50 m | At least 300 m or 30% of current height |

Use whichever penalty is larger. Hard, Good and Easy earn identical rewards. At five seconds a regular recall is neutral and red gains 10 m. At ten seconds regular/red recalls end 50/40 m lower; a new recall gains 45 m. New misses lose only the slow glide, with no extra penalty. At ten seconds per new card, one recall and nine misses roughly balance height; even a 95% miss sequence loses only about 2.5 m per card. This gives unfamiliar cards room for failed attempts.

The optional countdown defaults to ten seconds. Timeout reveals once and opens the parachute; **you still choose the rating**. Revealing the answer pauses falling. More Time extends the question at the same fall rate; changing duration retains the fall already made. Untimed mode and Pause remove further time pressure. Audio, typing, dialogs, loss of focus and browsing the other tabs pause active glide time.

**At ground, Pip equips a jetpack. A wrong answer leaves him there; a correct answer spends one rescue rocket and relaunches to 1,000 m.** Distance starts with two rockets: three lives including the initial flight. A landing with none left ends the run. Reaching the floor during a question also requires a rescue on the committed rating, including a correct one. The final Journey delivery wins before a landing spends a rocket.

Returning to the main deck screen preserves the flight. **Start over** resets only the selected mode to its launchpad and restores its rocket budget, preserving seeds, clothing, letters, completed deliveries, stamps and best scores. A Distance restart banks its current score. An unsubmitted question’s timer restarts when reopened.

## Flight rewards and modes

While airborne, every rating moves forward 20 m; recall adds another 10/15/20 m and seeds for regular/red/new. Comeback recalls instead earn 20 bonus metres and 20 seeds. Waiting on the ground counts study effort and Journey card progress without moving forward. Four consecutive recalls reveal a wind pickup ahead and above Pip. Recall the next card in under nine active thinking seconds to catch it for 100 forward metres and a three-second visual rush. Again, a late recall or reaching the ground misses it. A late correct answer starts the next chain at one; collection starts a fresh four-recall chain. Untimed mode waits for you. New/red misses can keep the ordinary study streak while breaking this separate pickup chain. A bubble arrives at 10, 20, 30…, holding one maximum. It cushions the next nonzero miss penalty by 50 m and preserves the study streak; protected new misses do not spend it. New/red misses preserve the study streak; boss combos always reset on any miss.

**Distance** is the default, with 500 m milestones and a previous-best marker. **Finish Flight** banks a score voluntarily. Pip dances while the next Anki question remains available; its timer waits. The next submitted rating starts the next flight exactly once, with launch requiring a recall.

**Journey** carries letters through four deliveries:

| Destination | Rated cards | Rockets |
| --- | ---: | ---: |
| Lantern Village | 40 | 2 |
| Windmill Ridge | 50 | 2 |
| Star Observatory | 60 | 1 |
| Old Post Office | 70 | 1 |

Every rated card advances effort, including misses while waiting for launch. Delivery completes after a launch/airborne review; waiting on the launchpad alone cannot deliver a letter. Defeat retries only the current level. The last rating wins before a rescue or defeat; celebrations wait for the next rating. After the final delivery, another tour begins. Route holds collected letters.

Modes preserve separate flights and encounters. Seeds, clothing, letters and stamps are shared. The acorn helmet, satchel and night cape unlock automatically at 1,000, 2,500 and 5,000 lifetime seeds; equipping never spends seeds. Previously earned cosmetics remain available after upgrading. A rest invitation appears every 25 reviews.

## A larger world and encounters

Forward distance changes the scenery: **Cloud Coast → Lantern Gardens (2,000 m) → Coral Canyons (4,500 m) → Frostwake Isles (7,500 m) → Aurora Reach (11,000 m)**. Journey uses cumulative route offsets. Height independently darkens the atmosphere from 1,800 m; stars appear from 2,200 m, with full space at 3,000 m.

A **Poststorm Dragon** appears after 8,000 m travelled. A **Star Courier Alien** appears at 3,000 m above ground. One encounter runs at a time; space gets priority if both thresholds are crossed together.

Each needs **three hits to defeat**. A hit takes **one new-card recall, three learning/relearning recalls, or ten regular recalls** without a miss. Mixed categories fill the same ten-charge meter: new +10, learning/relearning +4, regular +1. A hit empties the meter without carrying excess charge forward. A miss resets the current meter; landed hits stay. Hard, Good and Easy give equal charge. The HUD shows the number of recalls needed for the current card category. Its attack costs at least 500 m or 40% of height, scaled to 75% strength for red, subject to the ordinary miss penalty minimum. The new-card shield blocks boss damage while a miss still resets the combat combo. Bubbles cushion 50 m. Grounded misses cannot spend rockets. Surviving Journey encounters carry into the next leg. Each boss can be beaten once per Distance run or Journey tour, awarding a persistent stamp; the next qualifying review can start the other encounter. Start over clears that mode’s active encounter.

## See the flight move forward

Nearby leaves, wind lanterns and cloud wisps pass faster than distant scenery. Space uses floating rock fragments and a slowly drifting starfield. Each rated airborne card moves the world toward its earned distance; recalls add a stronger forward sweep. The feedback line shows the exact metres earned by that rating.

Distance mode has a **post every 100 metres**, with a progress bar and metres remaining to the next post. Journey keeps its delivery progress bar. Passing scenery is a visual glide; saved distance and posts advance through rated cards. Returning to an earlier review with Undo restores the posts and progress.

Movement rests while checking the answer, during Pause, typing/audio/focus holds, browsing menus, ground waiting and celebrations. Both the add-on’s reduced-motion setting and the operating system’s preference use static scenery and numeric progress. Motion never gates the next card.

## Optional music and sound

Audio starts off. The music-note button beside the seed counter enables game audio and provides a quick master mute. Settings has separate **Sound effects** and **Background music** switches, independent 0–100% sliders, and a sound preview. Preferences save separately for each profile. Existing users keep their old effects choice; music is off until enabled.

An original, gently looping instrumental score is synthesized on this device. Recall, wind pickups, launches/rescues, landings, bubbles, boss encounters/hits, deliveries and endings use distinct soft cues. No audio files or services are downloaded. Card audio, typing/focus/dialog holds, Pause and leaving study silence the game. Music can continue in Settings for volume adjustment; Route/Wardrobe are quiet. Reduced motion does not force audio off.

## Optional creator support

**Support Pip** in Settings opens [jaysun47 on Ko-fi](https://ko-fi.com/jaysun47) for optional tips. Studying stays free; support does not change rewards, rockets or wardrobe unlocks. No purchase grants game items in this release. The add-on holds no payment credentials. See [MONETIZATION.md](MONETIZATION.md) for payout setup and future content options.

## More room for the sky, in either theme

The header and footer use less vertical space, giving the scene about 68% of a 420×850 sidebar and 58% of a 350×650 sidebar. Controls remain available in smaller docks. Current height and peak height stay in the scene; Distance keeps its 100-metre post bar, and Journey keeps delivery progress.

The panel follows Anki’s resolved light/dark theme live, including when Anki follows the system setting. A standalone preview follows the OS preference. Dark mode uses darker controls and dimmer scenery. No separate game theme setting is required.

## Comeback reviews

A regular review **60 or more days past its due date** gets the comeback bonus. This uses Anki’s scheduler day and the original due date for reviews in filtered decks; card age and long intervals alone do not qualify. New and learning/relearning cards keep their own rules. Eligibility is captured before answering and recorded with that review, so a later due-date change cannot alter its undo/redo reward.

Comeback recalls add **60 m**, **20 seeds** and **20 bonus forward metres**. The question glide falls at **5 m/s**. Again costs **100 m or 10% of post-glide height**, whichever is greater, and resets the study streak unless a bubble cushions it. Boss charge is **+4**, giving a hit in three comeback recalls; a boss miss costs at least **125 m or 10% of height**. Completed boss hits stay. The bonus is fixed for all eligible ages and does not grow with additional delay. Hard, Good and Easy remain equal, and Anki scheduling is unchanged.

## Controls, saves and compatibility

Normal Anki grading and shortcuts remain. **Tools → Pip’s Sky Post → Enable Sky Post** toggles the game. Sound starts muted. Reduced motion uses static scene feedback with accurate timer/height numbers. Animations never gate grading.

Undo/redo replays recorded active glide, pre-answer category, mode and rules version, including launch, rescues, boss hits/stamps, scores and level boundaries. Finish follows its preceding review’s undo state. Start over is a persistent journal action; it is not a separate Anki undo-menu item.

During review, Sky Post temporarily suppresses the tested Speed Focus implementation and native auto-advance, restoring them on exit. Saved deck options are unchanged. Other timer add-ons and timers embedded in templates are not integrated.

Saves are local under `user_files/profiles/`, keyed by profile folder path, and do not sync through Anki. Back up that folder to move progress. Renaming/moving a profile creates a separate save. Version-1 and schema-2 migrations preserve backup copies; unreadable saves are kept for repair. Schema 3 and frozen rules 4–12 preserve previous rewards alongside new rules 13. Upgrading caps remaining rockets at two without refilling spent rockets or resetting collections.

Artwork is authored editable SVG. Content, territory palettes, sky thresholds and encounters live in `web/content/sky-post.json`. The add-on loads no remote assets or telemetry. See [CONTENT-PACKS.md](CONTENT-PACKS.md), [PILOT.md](PILOT.md), [LICENSING.md](LICENSING.md), [UX-REVIEW.md](UX-REVIEW.md) and [TEST-REPORT.md](TEST-REPORT.md). Release details and listing copy are in [RELEASE-NOTES.md](RELEASE-NOTES.md) and [ANKIWEB-LISTING.html](ANKIWEB-LISTING.html).

## Develop and validate

```sh
python3 -m unittest discover -s tests -v
python3 tests/balance_simulation.py
python3 -m http.server 8785 --bind 127.0.0.1
node tests/current_walkthrough.mjs
node tests/audio_glow_walkthrough.mjs
AUDIO_ON=1 node tests/performance.mjs
python3 build.py
```

The Node UI tests need Playwright and Chromium; their defaults point to the local bundled runtime. Native QA uses `tests/gui_smoke.py` with Anki’s Python environment, optionally `--fsrs`, and creates disposable synthetic profiles. The [interactive preview](http://127.0.0.1:8785/preview/) uses sample cards, Space to reveal, 1–4 to rate, Undo/Redo, and selectable card types. It never connects to a personal collection.
