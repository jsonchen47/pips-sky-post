# Pip’s Sky Post 0.6.1

A free desktop Anki add-on in which recall powers Pip’s gliding mail adventure. This release reduces the rescue budget and makes first-time new-card attempts forgiving.

- Distance starts with **two rescue rockets: three lives including the initial launch**.
- Journey rocket budgets are **2 / 2 / 1 / 1** across its four destinations.
- Existing flights retain up to two remaining rockets; upgrading never refills spent rockets or resets collections, scores, story or flight distance.
- New cards glide at 0.5 m/s, earn a fixed 50 m recall boost, and have no extra Again or boss damage. Ten-second new cards roughly balance at 10% recall; red and regular difficulty stays unchanged.
- Cosmetic milestones are ten times higher: 1,000 seeds for the acorn helmet, 2,500 for the satchel and 5,000 for the night cape. Older earned items remain unlocked, including unworn ones.
- Moving from a file-installed prototype to AnkiWeb imports the matching profile save once, without overwriting an existing save. Disable the old add-on entry before restarting to prevent two copies from running.
- The header explains “2 rockets · 3 lives”. Launch still requires recall; grounded misses spend nothing, and a correct rescue spends one rocket.
- Rules 9 freeze the previous rules 8 pack. Older reviews and restart actions retain their original rewards during replay. Undo/redo remains consistent across the upgrade.

Tested on Anki **25.09.4 on macOS**, with synthetic profiles and both FSRS and SM-2. Other versions and operating systems are not claimed as tested. All gameplay works offline; no analytics, accounts or purchases are included.

## Files

- `dist/pips-sky-post-0.6.1.ankiaddon` — install through Tools → Add-ons → Install from file, then restart Anki.
- `dist/pips-sky-post-0.6.1-source.zip` — source and development tests.
- `dist/SHA256SUMS.txt` — archive checksums.
- `ANKIWEB-LISTING.html` — prepared public listing description.

The GitHub release includes the installer, source archive and archive checksums. AnkiWeb provides installation by add-on code.
