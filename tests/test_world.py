from pathlib import Path
import subprocess,unittest
class WorldAtmosphere(unittest.TestCase):
 def test_atmosphere_and_zone_boundaries(self):
  root=Path(__file__).resolve().parents[1]
  subprocess.run(['node','tests/world_thresholds.mjs'],cwd=root,check=True,capture_output=True,text=True)
