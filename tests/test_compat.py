from pathlib import Path
import sys
import types
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pips_sky_post.compat import TimerOwnership


class TimerCompatibility(unittest.TestCase):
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
