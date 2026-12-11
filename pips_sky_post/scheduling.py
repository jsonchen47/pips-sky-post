"""Read-only classification of the card shown before Anki reschedules it."""
from .content import PACK
from .core import card_kind


def classify_card(card, today: int) -> tuple[str, int]:
    kind = card_kind(card.type)
    # Review due dates use collection days; learning/preview due dates may be
    # Unix timestamps. Filtered reviews retain their real date in original_due.
    if kind != 'review' or card.queue != 2:
        return kind, 0
    due = card.odue if card.odid else card.due
    days = max(0, today - due)
    return ('overdue' if days >= PACK['comeback']['overdue_days'] else kind), days
