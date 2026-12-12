from pathlib import Path
import sys
import types
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pips_sky_post.compat import TimerOwnership, card_audio_active


class TimerCompatibility(unittest.TestCase):
    def test_audio_queue_semantics_do_not_depend_on_legacy_method(self):
        for reversed_semantics in (True, False):
            player = types.SimpleNamespace(current_player=None, _enqueued=[])
            player.queue_is_empty = lambda: bool(player._enqueued) if reversed_semantics else not player._enqueued
            self.assertFalse(card_audio_active(player))
            player._enqueued.append('audio')
            self.assertTrue(card_audio_active(player))
            player._enqueued.clear();player.current_player=object()
            self.assertTrue(card_audio_active(player))
            player.current_player=None
            self.assertFalse(card_audio_active(player))

    def test_older_anki_has_no_native_auto_advance_attributes(self):
        calls = []
        reviewer = types.SimpleNamespace(state='question', mw=types.SimpleNamespace(state='review'),
            bottom=types.SimpleNamespace(web=types.SimpleNamespace(eval=lambda js: calls.append(js))))
        module = types.ModuleType('sky_post_old_sfm')
        module.PYCMD_IDENTIFIER = 'spdf'
        module.set_answer_timeouts = lambda *args: calls.append('restore-speed-focus')
        original = module.set_answer_timeouts
        sys.modules[module.__name__] = module
        owner = TimerOwnership(reviewer)
        try:
            owner.acquire();owner.enforce()
            self.assertFalse(owner.native_available)
            self.assertFalse(hasattr(reviewer, 'auto_advance_enabled'))
            module.set_answer_timeouts(reviewer)
            self.assertNotIn('restore-speed-focus', calls)
            owner.release()
            self.assertIs(module.set_answer_timeouts, original)
            self.assertIn('restore-speed-focus', calls)
            self.assertFalse(hasattr(reviewer, 'auto_advance_enabled'))
        finally:
            owner.release();del sys.modules[module.__name__]

    def test_partial_native_api_still_restores_flag(self):
        reviewer = types.SimpleNamespace(auto_advance_enabled=True, state='question',
            mw=types.SimpleNamespace(state='deckBrowser'),
            bottom=types.SimpleNamespace(web=types.SimpleNamespace(eval=lambda js: None)))
        owner = TimerOwnership(reviewer)
        owner.acquire();self.assertFalse(reviewer.auto_advance_enabled)
        owner.release();self.assertTrue(reviewer.auto_advance_enabled)

    def test_speed_focus_and_native_restore(self):
        calls = []
        module = types.ModuleType('sky_post_test_sfm')
        module.PYCMD_IDENTIFIER = 'spdf'
        module.set_answer_timeouts = lambda *args: calls.append('question')
        module.set_question_timeouts = lambda *args: calls.append('answer')
        original = module.set_answer_timeouts
        sys.modules[module.__name__] = module
        reviewer = types.SimpleNamespace(auto_advance_enabled=True, state='question',
            mw=types.SimpleNamespace(state='review'),
            bottom=types.SimpleNamespace(web=types.SimpleNamespace(eval=lambda js: calls.append('clear-js'))),
            _clear_auto_advance_timers=lambda: calls.append('clear-native'),
            auto_advance_if_enabled=lambda: calls.append('restore-native'))
        owner = TimerOwnership(reviewer)
        try:
            owner.acquire()
            owner.acquire()
            self.assertFalse(reviewer.auto_advance_enabled)
            module.set_answer_timeouts(reviewer)
            module.set_question_timeouts(reviewer)
            self.assertNotIn('question', calls)
            self.assertNotIn('answer', calls)
            owner.release()
            self.assertTrue(reviewer.auto_advance_enabled)
            self.assertIs(module.set_answer_timeouts, original)
            self.assertIn('question', calls)
            owner.release()
        finally:
            owner.release()
            del sys.modules[module.__name__]


if __name__ == '__main__':
    unittest.main()
