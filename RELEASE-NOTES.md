# Pip’s Sky Post 0.7.0: timed swoops and flight chains

- Line up a dotted flight arc while each question slows the forward glide. Timing locks when you reveal, so your normal answer rating remains honest.
- Turn windows are 3 to 6 active seconds for regular reviews, 2 to 8 for learning and comeback cards, and 1 to 9 for new cards. Untimed mode offers assisted turns.
- A lined-up recall adds 40 forward metres and 20 m lift, or 5 m lift for new cards. Normal recall boosts still apply outside the window.
- Nearby courses contain fixed lantern, fan and shield targets. Catching one can extend the flight into another, up to three per card. A fan ramps up to 30 m lift. A charged tailwind releases only on an actual course catch.
- Pip banks and swoops along the same path used for collision checks. The camera follows that arc; scenery slows between maneuvers. New optional swoop and chain sound effects respect mute and audio holds.
- After the final unrescued landing, Pip lands, gets up and dances. The score stays hidden until a recalled card reveals it. Separate recalled cards then prepare the launchpad and take off. Wrong answers preserve the current stage; reduced motion keeps the same gates.
- Existing profile progress and earned rewards are retained. Rules 14 are frozen for old reviews; new rules 15 record the timing mode. Undo/redo restores courses, chains and ending stages without duplicate rewards.

The desktop range stays Anki 2.1.66 to 26.11. Native QA uses disposable macOS profiles with Qt 6. Windows, Linux and Qt 5 are not validated.
