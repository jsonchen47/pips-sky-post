"""Session-scoped timer ownership across older and current desktop Anki."""
from __future__ import annotations

from functools import wraps
import sys


def card_audio_active(player) -> bool:
    """Older queue_is_empty() implementations had reversed semantics.

    The queue storage and current-player state agree across the supported range.
    Never infer a hold from that legacy method’s name.
    """
    return getattr(player, 'current_player', None) is not None or bool(getattr(player, '_enqueued', ()))


CLEAR_SPEED_FOCUS = """(() => {
  for (const name of ['spdfAutoAlertTimeout','spdfAutoAnswerTimeout','spdfAutoActionTimeout']) {
    if (typeof window[name] !== 'undefined') clearTimeout(window[name]);
  }
  if (typeof spdfCurrentInterval !== 'undefined') clearInterval(spdfCurrentInterval);
  if (typeof spdfReset === 'function') spdfReset();
  if (typeof spdfHide === 'function') spdfHide();
})();
"""


class TimerOwnership:
    def __init__(self, reviewer) -> None:
        self.reviewer = reviewer
        self.active = False
        self.native_available = hasattr(reviewer, 'auto_advance_enabled')
        self.previous_native = False
        self.patches = []

    def acquire(self) -> None:
        if self.active:
            return
        self.active = True
        self.previous_native = bool(getattr(self.reviewer, 'auto_advance_enabled', False))
        self.enforce()
        # The installed Speed Focus callbacks resolve these two functions from
        # their module on each question/answer. Gate them without modifying any
        # hook list during dispatch or changing the user's saved deck options.
        for module in list(sys.modules.values()):
            if getattr(module, 'PYCMD_IDENTIFIER', None) != 'spdf':
                continue
            for name in ('set_answer_timeouts', 'set_question_timeouts'):
                original = getattr(module, name, None)
                if not callable(original):
                    continue
                @wraps(original)
                def gate(*args, _original=original, **kwargs):
                    if not self.active:
                        return _original(*args, **kwargs)
                    return None
                setattr(module, name, gate)
                self.patches.append((module, name, original, gate))
        self.clear_legacy()

    def enforce(self) -> None:
        if self.active and self.native_available:
            if self.reviewer.auto_advance_enabled:
                self.previous_native = True
            self.reviewer.auto_advance_enabled = False
            clear = getattr(self.reviewer, '_clear_auto_advance_timers', None)
            if callable(clear):
                clear()

    def clear_legacy(self) -> None:
        self.reviewer.bottom.web.eval(CLEAR_SPEED_FOCUS)

    def release(self) -> None:
        if not self.active:
            return
        self.active = False
        for module, name, original, gate in self.patches:
            if getattr(module, name, None) is gate:
                setattr(module, name, original)
        self.patches.clear()
        if self.native_available:
            self.reviewer.auto_advance_enabled = self.previous_native
            clear = getattr(self.reviewer, '_clear_auto_advance_timers', None)
            if callable(clear):
                clear()
        # If the user disabled the game in the middle of a card, restart the
        # restored timers for its current side. After leaving review, the next
        # ordinary question naturally starts them instead.
        if self.reviewer.mw.state == 'review':
            resume = getattr(self.reviewer, 'auto_advance_if_enabled', None)
            if self.native_available and callable(resume):
                resume()
            for module in list(sys.modules.values()):
                if getattr(module, 'PYCMD_IDENTIFIER', None) != 'spdf':
                    continue
                name = 'set_answer_timeouts' if self.reviewer.state == 'question' else 'set_question_timeouts'
                function = getattr(module, name, None)
                if callable(function):
                    function(self.reviewer)
