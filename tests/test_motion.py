from pathlib import Path
import subprocess
import unittest

class ForwardMotion(unittest.TestCase):
    def test_motion_stops_and_earned_distance_posts(self):
        subprocess.run(['node', 'tests/motion_policy.mjs'], cwd=Path(__file__).resolve().parents[1], check=True, capture_output=True, text=True)
