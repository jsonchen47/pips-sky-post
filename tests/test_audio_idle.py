from pathlib import Path
import hashlib
import json
import subprocess
import unittest
import wave

ROOT=Path(__file__).resolve().parents[1]

class AudioIdle(unittest.TestCase):
    def test_idle_focus_loading_and_transition_races(self):
        subprocess.run(['node','tests/audio_idle.mjs'],cwd=ROOT,check=True,capture_output=True,text=True)

    def test_bundled_original_clips_are_complete_valid_and_bounded(self):
        base=ROOT/'pips_sky_post/web/assets/audio'
        manifest=json.loads((base/'manifest.json').read_text())
        self.assertEqual(len(manifest['clips']),16)
        self.assertTrue(manifest['original'])
        for name,clip in manifest['clips'].items():
            path=base/(name+'.wav')
            self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),clip['sha256'])
            with wave.open(str(path)) as audio:
                self.assertEqual((audio.getnchannels(),audio.getsampwidth(),audio.getframerate()),(1,2,24000))
                self.assertEqual(audio.getnframes(),clip['frames'])
            self.assertLess(clip['peak'],.8)
            self.assertGreater(clip['rms'],.0001)
        self.assertLess(manifest['clips']['music']['seam'],.02)
