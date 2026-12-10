from pathlib import Path
import tempfile,unittest
from pips_sky_post.storage import profile_save

class PublicationSaves(unittest.TestCase):
 def test_imports_only_matching_profile_and_keeps_original(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);old=root/'pips_sky_post/user_files/profiles/a.json';old.parent.mkdir(parents=True);old.write_text('old')
   target=profile_save(root/'12345','a');self.assertEqual(target.read_text(),'old');self.assertEqual(old.read_text(),'old')
   self.assertFalse(profile_save(root/'12345','b').exists())
 def test_existing_save_is_never_replaced(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);old=root/'pips_sky_post/user_files/profiles/a.json';old.parent.mkdir(parents=True);old.write_text('old')
   current=root/'12345/user_files/profiles/a.json';current.parent.mkdir(parents=True);current.write_text('current')
   self.assertEqual(profile_save(root/'12345','a').read_text(),'current')
 def test_manual_install_uses_its_own_file_without_copy(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder)/'pips_sky_post';self.assertEqual(profile_save(root,'a'),root/'user_files/profiles/a.json')
   self.assertFalse(root.exists())
