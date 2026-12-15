# Pip’s Sky Post 0.8.0: glide catches and seamless landings

- The final fall stays in the normal flight scene. Pip remains small, touches the same ground used for rescues, gets up and dances. The score appears only after a recalled card; separate recalls still prepare the launchpad and take off.
- Flight paths start from the position actually on screen. Rapid ratings join a continuous path and shorten a long visual backlog without delaying Anki or changing earned rewards.
- Camera movement follows long falls smoothly and eases through window resizing. Ground approaches remain visible.
- Clouds, passing objects and distant islands use stable world cells with overscan above, below and beside the viewport. Existing pickups stay in place across falls and remain until they leave view; newly created targets fade in.
- Pause, answer checking, card audio, dialogs and focus holds pause the animation. Reduced motion keeps a static landing and the same score gate.
- Falling through a lantern, fan or shield during the question now catches it, including when that card is later rated Again. Fans ramp in over 0.6 seconds; warmth and shields can affect that answer. Bonus distance and saved items commit with the submitted review, and each target counts once.
- New reviews use rules 16. Rules 15 are frozen for existing events, preserving earlier scores, saves and undo/redo. Review cards now fall at 6 m/s and miss for 200 m or 20% of height. Red cards fall at 5 m/s and miss for 120 m or 12%. Boss attacks soften to 400 m or 30% before category scaling. New-card rules and rocket budgets stay the same.
- The reveal timer defaults to 12 seconds. Upgrading moves the old ten-second default to twelve once while retaining other saved durations; later manual choices stay saved.

The desktop range stays Anki 2.1.66 to 26.11. Native QA uses disposable macOS profiles with Qt 6. Windows, Linux and Qt 5 are not validated.
