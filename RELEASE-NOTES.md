# Pip’s Sky Post 0.6.9 - Older Anki support

- Available on **Anki desktop 2.1.66 through 25.09.4**, using the same AnkiWeb code **1395185067**.
- Detect native auto-advance capabilities instead of assuming newer reviewer methods exist. Older releases still receive Speed Focus timer suppression and restoration.
- Correctly detect card audio across older and current Anki queues. An older reversed `queue_is_empty()` implementation no longer causes a permanent countdown hold.
- Add colour fallbacks and simpler JavaScript operations for older web engines. The blue interface and purple-rose sky retain their design.
- Lantern Nights power-ups, boss outfits, landing celebrations, separate launchpad/takeoff stages, settings and saves keep their existing rules. No migration or scoring change is required.

Native checks cover **2.1.66, 23.10.1, 24.11, 25.02.7 and 25.09.4 on macOS with Qt 6**, including SM-2 and FSRS where supported. Windows, Linux and Qt 5 builds have not been validated. Update the add-on and restart Anki; friends on an older supported release can retry the same code.
