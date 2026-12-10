from pathlib import Path
import json,tempfile,unittest
from pips_sky_post.core import Ledger

class CosmeticMilestones(unittest.TestCase):
 def test_new_thresholds_and_boundaries(self):
  ledger=Ledger()
  for seeds,items in [(99,[]),(500,[]),(999,[]),(1000,['acorn']),(2499,['acorn']),(2500,['acorn','satchel']),(4999,['acorn','satchel']),(5000,['acorn','satchel','night'])]:
   ledger.base.seeds=seeds;ledger._cached=None;self.assertEqual(ledger.payload()['unlocked'],items)
 def test_old_unworn_unlocks_survive_price_increase(self):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'old.json';ledger=Ledger();ledger.base.seeds=500;ledger.save(path)
   value=json.loads(path.read_text());value.pop('cosmetics_version');value.pop('legacy_unlocks');path.write_text(json.dumps(value))
   loaded=Ledger.load(path);self.assertEqual(loaded.payload()['unlocked'],['acorn','satchel','night'])
   loaded.equipped=['night'];loaded.save(path);again=Ledger.load(path)
   self.assertEqual(again.payload()['equipped'],['night']);self.assertEqual(again.payload()['unlocked'],loaded.payload()['unlocked'])
 def test_partial_old_progress_does_not_unlock_unearned_items(self):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'old.json';ledger=Ledger();ledger.base.seeds=150;ledger.save(path)
   value=json.loads(path.read_text());value.pop('cosmetics_version');path.write_text(json.dumps(value))
   loaded=Ledger.load(path);self.assertEqual(loaded.payload()['unlocked'],['acorn'])
 def test_new_save_does_not_receive_old_prices_on_reload(self):
  with tempfile.TemporaryDirectory() as directory:
   path=Path(directory)/'new.json';ledger=Ledger();ledger.base.seeds=500;ledger.save(path)
   self.assertEqual(Ledger.load(path).payload()['unlocked'],[])
 def test_cosmetics_never_spend_seeds(self):
  ledger=Ledger();ledger.base.seeds=5000;ledger.equipped=['acorn','satchel','night']
  self.assertEqual(len(ledger.payload()['equipped']),3);self.assertEqual(ledger.state.seeds,5000)
 def test_grandfathered_items_stay_profile_specific(self):
  first,second=Ledger(),Ledger();first.base.seeds=100;first.preserve_legacy_cosmetics()
  self.assertEqual(first.payload()['unlocked'],['acorn']);self.assertEqual(second.payload()['unlocked'],[])
