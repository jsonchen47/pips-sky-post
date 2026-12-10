# Combat balance follow-up — 0.6.3

Ten consecutive recalls made bosses disproportionately difficult on new and learning cards. Use a shared ten-charge meter, with new +10, learning/relearning +4, regular +1. All-new encounters need one recall per hit, all-learning encounters three, and regular encounters ten. Mixed cards cooperate. Excess charge is discarded after a hit to keep each submitted answer to one hit maximum. Three hits win; missed cards clear only current charge and retain prior hits. New-card misses retain their damage shield.

The HUD describes charge rather than labelling weighted progress as a count of cards. It shows how many recalls of the current category remain and a short “Again resets charge” explanation. The same HUD is checked in five compact layouts. The Settings explanation also corrects a stale 10,000 m alien threshold to 3,000 m. Versioned rules preserve earlier events and partial active combat progress without converting saves.

# Release follow-up — 0.6.2

The space goal was too distant at 10,000 m. Move full space and the alien to 3,000 m, introduce darkening at 1,800 m and stars at 2,200 m, and derive all atmosphere labels from the same content thresholds. The dragon remains a distance encounter at 8,000 m. Replayed old events retain their encounter thresholds, while current reviews use the new threshold without losing flight or active boss progress. The browser walkthrough reaches the new boundary through actual answer buttons and checks all five compact layouts.

# Release follow-up — 0.6.1

The rocket budget is now two in Distance and 2/2/1/1 in Journey. New cards are practice rather than a high-accuracy challenge: 0.5 m/s glide, fixed 50 m boost, no extra miss or boss damage. Repeated failures keep the study streak and held bubble. A ten-second session with 90% new misses balances height; 95% misses remain playable in the targeted 200-card check. Red/regular difficulty is retained. Save upgrades cap remaining rockets without refills or lost collections, and historical launches/attacks use their original versioned definitions.

# UI/UX review — version 0.6.0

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
| Boss progress could be confused with the study streak. | Show a distinct 0–10 combat bar and three-hit counter; all misses reset only the combat combo, and landed hits stay. |
| Boss HUD competed with the learning badge and boost arc. | Hide the badge during encounters, lower Pip’s flight band and adjust it to scene height. |
| Enemies were too large in short docks. | Scale by scene height and place the enemy above the bottom-right altimeter in short views. |
| Ordinary recall hopping could override launch/rescue. | Exclude both launch types from the generic hop. Keep visible rocket gear while grounded. |
| Start over could retain time debt from the previous flight. | Clear elapsed glide on finish/restart and journal the transition separately. |
| A preview left paused appeared to gain without falling. | Present Timer/Pause state clearly; return the live preview with Timer on and regular sample cards. |

Every Hard/Good/Easy reward remains identical. Falling is timed only on the question side; revealed answers hover while checked. Untimed mode remains available. The 25-card rest invitation and Finish Flight provide stopping points. Boss attacks make mistakes costly; pilot testing should assess whether this is exciting or discouraging, especially with difficult new/red sessions. Synthetic testing does not establish that the game helps ADHD or improves learning.
