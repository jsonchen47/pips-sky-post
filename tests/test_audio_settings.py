from pathlib import Path
import tempfile
import unittest
from pips_sky_post.core import Ledger, settings_from
from pips_sky_post.support import creator_links
from pips_sky_post.content import PACK


class AudioSettings(unittest.TestCase):
    def test_audio_starts_off_and_existing_effect_choice_is_preserved(self):
        settings = settings_from({})
        self.assertFalse(settings['music'])
        self.assertFalse(settings['sound'])
        settings = settings_from({'sound': True})
        self.assertTrue(settings['sound'])
        self.assertFalse(settings['music'])

    def test_independent_volumes_and_invalid_values(self):
        values = settings_from({'music': True, 'audio_muted': True, 'sound_volume': 0, 'music_volume': 100})
        self.assertEqual((values['sound_volume'], values['music_volume']), (0, 100))
        self.assertTrue(values['music'])
        self.assertTrue(values['audio_muted'])
        boosted = settings_from({'sound_volume': 400, 'music_volume': 101})
        self.assertEqual((boosted['sound_volume'], boosted['music_volume']), (400, 18))
        for invalid in (-1, 401, True, '50', 0.5):
            value = settings_from({'sound_volume': invalid, 'music_volume': invalid})
            self.assertEqual((value['sound_volume'], value['music_volume']), (35, 18))

    def test_profile_save_restores_audio_without_changing_game(self):
        ledger = Ledger()
        before = ledger.state
        ledger.settings.update(sound=True, music=True, audio_muted=True, sound_volume=350, music_volume=23)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'profile.json'
            ledger.save(path)
            restored = Ledger.load(path)
            self.assertEqual(restored.settings, ledger.settings)
            self.assertEqual(restored.state, before)


class CreatorLinks(unittest.TestCase):
    def test_release_support_link_is_the_creator_page_only(self):
        self.assertEqual(creator_links(PACK.get('creator_links')), [
            {'id': 'tip', 'label': 'Support Pip', 'url': 'https://ko-fi.com/jaysun47'}])

    def test_no_payment_destination_means_no_buttons(self):
        self.assertEqual(creator_links([]), [])
        self.assertEqual(creator_links(None), [])

    def test_both_creator_platforms_and_hosted_checkouts_are_supported(self):
        for url in ('https://ko-fi.com/pip', 'https://www.patreon.com/pip', 'https://pip.gumroad.com/l/pack', 'https://buy.stripe.com/example', 'https://paypal.me/pip'):
            self.assertEqual(creator_links([{'id': 'tip', 'url': url}])[0]['url'], url)

    def test_unsafe_urls_unknown_ids_and_duplicates_are_rejected(self):
        for url in ('javascript:alert(1)', 'http://ko-fi.com/pip', 'https://ko-fi.com.attacker.example', 'https://name:pass@ko-fi.com/pip', 'https://ko-fi.com:8080/pip', 'https://127.0.0.1/pip', 'https://ko-fi.com/\npip'):
            self.assertEqual(creator_links([{'id': 'tip', 'url': url}]), [])
        self.assertEqual(creator_links([{'id': 'arbitrary', 'url': 'https://ko-fi.com/pip'}]), [])
        self.assertEqual(len(creator_links([{'id': 'tip', 'url': 'https://ko-fi.com/pip'}]*2)), 1)
