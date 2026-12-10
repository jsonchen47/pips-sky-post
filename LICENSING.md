# Prototype provenance and release preparation

The repository’s existing MIT license and copyright notice are preserved. This inventory records the current prototype; it is not a completed paid-release clearance.

| Item | Current source and handling |
| --- | --- |
| Add-on Python, JavaScript, CSS, HTML | Project-authored code under the existing MIT notice |
| Pip, islands, wardrobe SVGs | Project-authored vector paths, extracted from the earlier inline artwork into separate editable assets; no external sprites or fonts bundled |
| Story and world JSON | Project-authored content under the existing MIT notice |
| Planning images | Earlier AI-generated mockups; excluded from the add-on |
| Optional game sounds | Generated locally through Web Audio; no sampled recordings bundled |
| Anki / Qt / WebEngine | Host runtime dependencies; not copied into the distributed add-on |
| Speed Focus Mode | Compatibility adapter calls/gates installed functions. Its source is copied only into disposable QA profiles when present, never into the add-on or source archive |
| Playwright and browser runtime | Development-only tools; not bundled |
| Synthetic QA media | Tiny generated SVG and silent WAV created in the temporary test profile; not bundled |

Anki’s license identifies AGPL version 3 or later with additional notices for particular components. Review how the final add-on and distribution model interact with those requirements before selling a release. Keeping this project’s MIT notice does not by itself settle those obligations. See [Anki’s license](https://github.com/ankitects/anki/blob/main/LICENSE).

Before paid distribution, confirm ownership and contributor permissions for every new artwork, sound, story, font, and dependency; record the source, license, and any required attribution alongside each content pack. Obtain release-specific licensing advice for the actual code and distribution model. Commercial content must not assume that previously MIT-licensed assets have become exclusive.

The initial business hypothesis is a free introductory world with optional paid worlds, stories, and cosmetic bundles. Rockets refill through gameplay and are not sold. There are no purchases, accounts, analytics SDKs, or external requests in this build. A creator support model has an existing example in [Glutanimate’s support page](https://glutanimate.com/tip-jar/); that is market context, not proof of demand for Sky Post.
