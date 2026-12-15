# Foreground audio and other music apps: 0.8.1

Foregrounding Anki resumed an empty audio context when only effects were enabled, and unchanged UI updates repeatedly scheduled gain automation. Music was synthesized live with a 100 ms JavaScript scheduler. The engine now leaves effects-only idle alone and plays a bundled original loop without live synthesis or a polling timer.

Music and effects keep the same independent controls, volumes and master mute. Sound previews remain an explicit exception in inactive Settings. Focus holds cancel pending loads and fade existing voices; a later return restores the music position. The engine serializes asynchronous context changes and bounds effect polyphony. No Spotify or system audio settings are changed.

The UI audio description now says that original sounds are available offline. Testing verifies lifecycle behavior and native playback, while actual Spotify crackling on the user’s output device requires their playback check after updating.

# Continuous world, glide catches and gentler balance: 0.8.0

The final landing now uses the ordinary flight camera and the same small Pip. He falls to the existing ground, gets up and dances; only a recalled card opens the score overlay. Score, launchpad and takeoff remain separate stages. Reloaded and reduced-motion landings are static and keep the same gates.

Submitted paths join at the position actually displayed. A bounded presentation queue preserves continuity during rapid grading and shortens a long backlog. It follows vertical distance as well as forward distance. Camera settling and resize no longer reset the world origin. The altimeter follows displayed height through the fall instead of jumping to zero before Pip reaches the ground.

Clouds, passing props and distant islands have deterministic two-dimensional world cells, with overscan beyond every viewport edge. Existing pickup objects retain their coordinates and remain until off-screen; newly created course items fade in. A dedicated walkthrough verifies shared scenery transforms across a 1,000 m camera fall and a retained target’s exact position.

Glide contacts use swept geometry independent of timer tick or animation frame rate. A fan ramps its lift over 0.6 seconds; warmth and shields show before the rating, including a shield that protects that same Again answer. The feedback explains that bonus metres commit with the rating. Shared target IDs prevent the answer sweep from awarding an earlier glide catch twice. Pauses hold active time, and repeated ticks do not replay sound effects.

Review and red cards now have slower descent and smaller misses; new-card balance stays unchanged. The timer defaults to twelve seconds. Pickup lanes were adjusted after the slower gravity initially placed the regular turn above its old targets. The real timed walkthrough again catches three items. Compact timing and altitude badges are checked for overlap in five dock sizes.

# Timed swoops and staged endings: 0.7.0

Use a visible arc to explain the maneuver before asking players to time it. The regular-card window is 3 to 6 active seconds, with wider learning/new/comeback windows. The preview reports pickups in reach and locks timing at answer reveal. It preserves normal grading controls and equal Hard/Good/Easy rewards. Outside the window, recalled cards still receive their base boost. Untimed mode offers assistance.

Course items use saved world coordinates, not screen-relative placements. Their chain rewards are evaluated by a submitted review and the camera follows the resulting path. A charged wind catch must collide with a course target. Pause, audio, focus, typing and menus hold the glide. Rapid ratings replace the animation without delaying cards or duplicating rewards.

The final unrescued landing shows impact, get-up and dance, with an explicit recall-to-score prompt. It does not reveal the score automatically. A separate recalled card shows the score, another prepares the pad and another launches. Reduced motion keeps the same gates. Visual QA found and fixed a score leaked through footer feedback and compact HUD overlap. Five window sizes were checked, including 360 by 300.

# Newer-release installation follow-up - 0.6.10

A friend using Anki 26.11 was newer than the allowed 25.09.4 maximum. Extending only the minimum in 0.6.9 could not fix that installation. Raise both the installer maximum and the AnkiWeb branch maximum to 26.11, retaining the same code and older minimum. Do not ask the friend to downgrade Anki.

The native 26.11 walkthrough uses isolated sample cards for grading, typed answers, cloze, images, card audio, undo/redo, timer ownership and launchpad transitions. Windows, Linux and Qt 5 remain unvalidated.

# Older-release installation follow-up - 0.6.9

The old AnkiWeb range allowed only 25.09.4, so an otherwise valid add-on code could produce the generic unavailable-for-your-version error. Widen both the manifest and server branch after validating 2.1.66 through 25.09.4. Keep code 1395185067 so friends do not need a separate listing or a manual-file workaround.

Handle absent native auto-advance without changing saved deck options or creating fake reviewer flags. Preserve tested Speed Focus suppression and restore it on exit. Use actual audio player/queue state across old and new implementations so silence cannot look like an infinite card-audio pause. Review the oldest runtime visually and exercise real countdown/typing/audio holds in the native matrix.

Keep the interface unchanged where modern CSS is supported. Older engines receive blue background fallbacks instead of falling back to green or transparent panels. Equivalent older JavaScript syntax and DOM operations preserve the same buttons and audio controls. Testing remains confined to disposable profiles.

# Lantern Nights UI/UX follow-up - 0.6.8

Use navy menus, warm ivory headings and gold highlights around the original purple-rose twilight sky. Keep the interface palette separate from the world palette: space should become visibly darker without recolouring every menu. Native theme changes still follow Anki. Light mode uses blue accents on parchment. Local Baskerville/Georgia headings and system controls avoid font downloads.

Make ordinary power-ups physical, fixed-height targets. The dotted guide and numeric direction cue explain misses; compact offscreen targets keep their real height. Do not reposition them around the HUD and accidentally change difficulty. Approaching movement previews at most the next base movement, then the submitted card resolves the sweep. Pause retains the preview position. A catch can happen after a mistake, while fans and rare shields give measured recovery rather than paid rescues.

The first compact check found the warmth badge covering the altimeter in a horizontal dock. Move short-layout status badges to the left and reserve the right for height. Keep the reward notice narrow enough to preserve that separation; suppress temporary pickup labels while it is visible. Verify five sizes and both themes, including boss overlays and three altitudes.

Give boss outfits clear requirements and independent head/back slots. Existing wins qualify without grinding again. A small notice offers Equip/Later and leaves the next Anki card usable. Remove repeated boss requirements from flavour text. Wardrobe scrolls rather than squeezing all five items into tiny rows.

A final unrescued landing must have a readable ending: impact, getting up, dancing, then score. Presentation runs independently of the reviewer and yields immediately to subsequent ratings. Wrong answers keep the score. One correct answer returns to the launchpad; a separate correct answer takes off. Do not reuse the old immediate-launch transition. Reduced motion shows the score directly. Native tests verify both launchpad and takeoff as separate committed reviews.

# Audio and lantern follow-up - 0.6.7

Keep sound optional. Music and effects start off, have independent volume controls and share a master mute beside the seed counter. A short Settings preview lets players check volume before studying, including when no review is active. Game audio yields to card speech, typing/focus/dialog holds, Pause and leaving study. Browsing Route and Wardrobe is quiet; music can continue while adjusting Settings. Reduced motion still permits sound.

Use a gentle original instrumental loop and distinct soft cues for recalls, wind, launches, landings and encounters. Deduplicate cues by review effect serial so repeated updates cannot replay rewards. Protected misses use a subdued descending cue rather than a success sound. The preview stops itself instead of starting background music outside study.

Floating paper lanterns have rounded paper silhouettes, golden centres, orange edges and small flames. Their halos strengthen in dark mode. Dim the environment independently from Pip, then give Pip a restrained warm rim light. This keeps him readable without brightening the whole scene. Check the actual compact scene and the always-visible mute alongside the timer in all five dock sizes.

Place optional Support Pip below the comfort settings. It opens the creator’s public Ko-fi page on a click and makes no promises of paid items. Core gameplay, rockets, score and earned cosmetics stay the same. No payment form, nag, automatic page opening or purchase SDK enters the study flow.

The native theme test initially changed a derived runtime value that Anki could replace from its real preference. It now uses the temporary profile’s theme setting and waits for the loaded game view before checking the live hook. Browser and native checks also cover the exact support destination without making a transaction.

# Pickup, scene space and theme follow-up :  0.6.6

Replace automatic tailwinds with a visible, catchable pickup. Four actual consecutive recalls reveal it ahead and above Pip; the next recall under nine active thinking seconds catches it. Again, lateness and ground contact miss it. Record the separate four-recall chain and use recorded glide time for replay. A successful catch adds 100 metres before score/delivery calculations and gives a three-second visual rush. Keep the ordinary protected study streak separate. Existing pause behaviour and untimed flight remain available.

Trim vertical chrome rather than shrinking the controls. Tall sidebar checks measure about 68% scene height at 420×850 and 58% at 350×650, while existing compact grids keep controls available. Height/peak information moves together into the scene. Anki’s resolved theme is authoritative and updates live; previews use the OS preference. Dark surfaces, warning text and scene captions receive explicit contrasting colours.

The smallest dock initially placed the pickup over the altimeter. Placement now checks the actual boss/height panel bounds and chooses a clear point ahead and above Pip. The ring and cue expire together; a missed pickup does not reappear when a late answer is rated. Ground contact hides an unreachable pickup and explains the miss. Targeted checks exercise ten theme/size combinations, deadline and More Time behaviour, pause holds, collection rush duration and ground contact. Native theme hooks and scene size are checked with both schedulers.

# Forward flight follow-up :  0.6.5

The world moved briefly after a rating, while much of the larger island scenery could sit outside the camera at high altitude. Add bounded passing objects at two depths close to Pip’s flight path: leaves, wind lanterns and cloud wisps below, rock fragments in space. Use a slow ambient drift while the question is active, with a short faster sweep after a rating. Keep actual distance posts independent from that drift so progress remains earned through cards.

A post every 100 metres gives a nearby goal. The Distance bar now shows metres to that post, and rating feedback begins with exact forward metres. Journey keeps its card-based delivery bar. Place posts above the bottom captions to avoid competing labels. Original scenery and all balance remain intact.

Motion pauses during answer checking, existing countdown holds, menus, overview, ground waiting and celebrations. Both reduced-motion preferences keep static feedback. Targeted checks compare two drift speeds, prove no waiting-time rewards, verify undo/redo and mode behaviour, exercise all stop conditions, and inspect every territory, space and five compact layouts. Rendering diagnostics check rating latency, bounded scene size, long tasks and zero paused/answer-side scene mutations.

# Comeback review follow-up :  0.6.4

Long-overdue reviews should feel approachable when returning to a backlog. Give review cards at least 60 days overdue a visible Comeback label, a 60 m boost, 5 m/s glide, 100 m or 10% miss penalty, double review seeds/bonus distance and +4 boss charge. This is a fixed threshold bonus rather than an escalating reward for additional delay. Regular study streaks still reset on uncushioned misses. Learning and new cards keep their own rules.

Use scheduler days and the original due date in filtered reviews, not card creation age, interval length or Unix timestamps. Capture eligibility before rating, store it with the committed review, and replay it without consulting the card’s new state. Check 59/60/61-day boundaries, filtered original day zero, late new/learning cards, time-based glide, all rating buttons, save/undo/redo, and the Comeback text in compact boss layouts. Native synthetic cases include a 60-day recall, a 120-day miss, a 59-day review and a long-interval card due today.

# Combat balance follow-up :  0.6.3

Ten consecutive recalls made bosses disproportionately difficult on new and learning cards. Use a shared ten-charge meter, with new +10, learning/relearning +4, regular +1. All-new encounters need one recall per hit, all-learning encounters three, and regular encounters ten. Mixed cards cooperate. Excess charge is discarded after a hit to keep each submitted answer to one hit maximum. Three hits win; missed cards clear only current charge and retain prior hits. New-card misses retain their damage shield.

The HUD describes charge rather than labelling weighted progress as a count of cards. It shows how many recalls of the current category remain and a short “Again resets charge” explanation. The same HUD is checked in five compact layouts. The Settings explanation also corrects a stale 10,000 m alien threshold to 3,000 m. Versioned rules preserve earlier events and partial active combat progress without converting saves.

# Release follow-up :  0.6.2

The space goal was too distant at 10,000 m. Move full space and the alien to 3,000 m, introduce darkening at 1,800 m and stars at 2,200 m, and derive all atmosphere labels from the same content thresholds. The dragon remains a distance encounter at 8,000 m. Replayed old events retain their encounter thresholds, while current reviews use the new threshold without losing flight or active boss progress. The browser walkthrough reaches the new boundary through actual answer buttons and checks all five compact layouts.

# Release follow-up :  0.6.1

The rocket budget is now two in Distance and 2/2/1/1 in Journey. New cards are practice rather than a high-accuracy challenge: 0.5 m/s glide, fixed 50 m boost, no extra miss or boss damage. Repeated failures keep the study streak and held bubble. A ten-second session with 90% new misses balances height; 95% misses remain playable in the targeted 200-card check. Red/regular difficulty is retained. Save upgrades cap remaining rockets without refills or lost collections, and historical launches/attacks use their original versioned definitions.

# UI/UX review :  version 0.6.0

Played timed and untimed sample cards, all Journey deliveries, both bosses, landings, finishes and restarts. Native QA uses synthetic temporary Anki profiles; personal study data is untouched.

| Finding | Change |
| --- | --- |
| New/red cards climbed far too easily. | Use 70/60 m boosts, a 10 m/s fall, and misses costing at least 120/200 m or 12/20% height. Regular remains 50 m, five-second neutral and 300 m/30% misses. |
| Correct answers appeared to restore old height. | Keep active glide in the review event and boost only from the current height. Actual 3/5/10-second regular recalls end +20/0/−50 m. |
| Long streaks seemed capped. | Preserve uncapped height, save the peak, expand the numbered altimeter and move the camera through a larger world. |
| The starting scene looked airborne before studying. | Show an overview launchpad and preparation pose; first recall launches for free. Misses wait. |
| Rescues happened without earning a launch. | Equip a visible jetpack at ground; misses wait and a correct answer spends exactly one rocket. |
| Returning to the main screen should preserve the run. | Keep navigation separate from reset. Add Start over for the selected mode, retaining collections and best scores. |
| Ground waiting initially filled most of the view with earth. | Place the waiting character and launchpad near the lower edge so the sky remains visible. |
| The world looked similar at all distances and heights. | Add five original SVG territories, distance palettes, height-based darkening and procedural stars. |
| A rest invitation could cover the height display and controls in a short dock. | Replace footer copy with a compact rest banner and assert separation from the flight buttons. |
| Boss progress could be confused with the study streak. | Show a distinct 0 to 10 combat bar and three-hit counter; all misses reset only the combat combo, and landed hits stay. |
| Boss HUD competed with the learning badge and boost arc. | Hide the badge during encounters, lower Pip’s flight band and adjust it to scene height. |
| Enemies were too large in short docks. | Scale by scene height and place the enemy above the bottom-right altimeter in short views. |
| Ordinary recall hopping could override launch/rescue. | Exclude both launch types from the generic hop. Keep visible rocket gear while grounded. |
| Start over could retain time debt from the previous flight. | Clear elapsed glide on finish/restart and journal the transition separately. |
| A preview left paused appeared to gain without falling. | Present Timer/Pause state clearly; return the live preview with Timer on and regular sample cards. |

Every Hard/Good/Easy reward remains identical. Falling is timed only on the question side; revealed answers hover while checked. Untimed mode remains available. The 25-card rest invitation and Finish Flight provide stopping points. Boss attacks make mistakes costly; pilot testing should assess whether this is exciting or discouraging, especially with difficult new/red sessions. Synthetic testing does not establish that the game helps ADHD or improves learning.
