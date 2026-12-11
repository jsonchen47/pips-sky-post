from pathlib import Path
import subprocess
import unittest

class AudioPolicy(unittest.TestCase):
    def test_quiet_states_and_effect_priorities(self):
        subprocess.run(['node', 'tests/audio_policy.mjs'], cwd=Path(__file__).resolve().parents[1], check=True, capture_output=True, text=True)
