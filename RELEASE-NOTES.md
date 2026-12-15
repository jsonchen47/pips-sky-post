# Pip’s Sky Post 0.8.1: lighter audio playback

- Effects being enabled no longer keeps an empty audio engine running. Returning to Anki, ordinary clicks and keyboard activity do not reopen idle effects audio.
- The same original music now plays as one local buffered loop. Fifteen effect clips are also bundled. Studying no longer runs live oscillators, a dynamics compressor or a music polling timer.
- Playback favours uninterrupted audio and uses the output device’s sample rate. Volume automation updates only when a setting changes, and simultaneous effects are bounded.
- Focus changes and mute cancel pending sound loads. Fade-outs and ordered suspend/resume handling avoid stale playback when Anki returns to the foreground. The effects context suspends after the last cue.
- Audio switches, volume settings, gameplay balance, rules 16 and saved progress stay intact. Playback remains optional and works offline.

The changes address Pip’s unnecessary audio work and device activation during foreground use. Regression checks cover audio lifecycle and buffered playback; they do not capture Spotify’s output on an individual sound device.
