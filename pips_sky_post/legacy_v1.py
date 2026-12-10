"""Pure flight rules and a review-history-backed, profile-local ledger."""
from __future__ import annotations

from dataclasses import asdict, dataclass, fields, replace
import json
import os
from pathlib import Path
from typing import Any, Iterable


@dataclass
class Flight:
    lift: int = 60
    distance: int = 0
    total_distance: int = 0
    seeds: int = 0
    streak: int = 0
    bubble: bool = False
    landed: bool = False
    reviews: int = 0

    @classmethod
    def load(cls, value: dict[str, Any]) -> "Flight":
        result = cls()
        for field in fields(cls):
            item = value.get(field.name, getattr(result, field.name))
            if field.type == "bool" or field.name in ("bubble", "landed"):
                if type(item) is not bool:
                    raise ValueError("Invalid flight flag")
            elif type(item) is not int or item < 0:
                raise ValueError("Invalid flight counter")
            setattr(result, field.name, item)
        if result.lift > 100:
            raise ValueError("Invalid lift")
        return result


def protected_card(card_type: int) -> bool:
    """Use the original card type, including in filtered decks; flags are unrelated."""
    return card_type in (0, 1, 3)


def review(flight: Flight, rating: int, protected: bool) -> tuple[Flight, dict]:
    if type(rating) is not int or rating not in (1, 2, 3, 4):
        raise ValueError("A committed Anki rating is required")
    state = replace(flight)
    if state.landed:
        state = replace(state, lift=60, distance=0, streak=0, bubble=False, landed=False)
    state.reviews += 1
    effect = {"pose": "glide", "message": "", "kind": "neutral"}
    travelled = 0
    if rating != 1:
        travelled = 60 if protected else 40
        earned = 15 if protected else 10
        state.lift = min(100, state.lift + (15 if protected else 10))
        state.seeds += earned
        state.streak += 1
        effect.update(pose="flap", kind="success", message=f"+{travelled} m · +{earned} seeds")
        if state.streak % 10 == 5:
            travelled += 100
            effect.update(pose="boost", message="Tailwind! +100 bonus metres")
        elif state.streak % 10 == 0:
            state.bubble = True
            effect.update(pose="shield", message="Bubble ready · one soft landing saved")
    elif protected:
        effect.update(pose="shield", message="Learning shield · take another look")
    elif state.bubble:
        state.bubble = False
        effect.update(pose="shield", message="Bubble caught you · streak kept")
    else:
        state.lift = max(0, state.lift - 20)
        state.streak = 0
        effect.update(pose="wobble", message="A little dip · the next gust is yours")
        if state.lift == 0:
            state.landed = True
            effect.update(pose="land", message="Safe landing · your deliveries and seeds are saved")
    state.distance += travelled
    state.total_distance += travelled
    if state.total_distance // 1000 > flight.total_distance // 1000:
        effect["delivery"] = 1 + (state.total_distance // 1000 - 1) % 4
    return state, effect


DEFAULT_SETTINGS = {"enabled": True, "timer": True, "seconds": 10, "sound": False, "reduced_motion": False}
COSMETICS = {"acorn": 100, "satchel": 250, "night": 500}


def settings_from(value: dict) -> dict:
    result = dict(DEFAULT_SETTINGS)
    for key in ("enabled", "timer", "sound", "reduced_motion"):
        if type(value.get(key)) is bool:
            result[key] = value[key]
    seconds = value.get("seconds")
    if type(seconds) is int and 3 <= seconds <= 120:
        result["seconds"] = seconds
    return result


class Ledger:
    """Only committed revlog IDs earn rewards. Undo removes, redo reapplies them.

    Keep a compact base plus the current process's journal. On restart, the
    persisted journal is reconciled with Anki before folding it into the base.
    No Anki tables, card custom data, or scheduling settings are written.
    """

    def __init__(self) -> None:
        self.base = Flight()
        self.events: list[dict] = []
        self.settings = dict(DEFAULT_SETTINGS)
        self.equipped: list[str] = []
        self.letters_read: list[int] = []
        self.load_warning = ""
        self._cached: Flight | None = None

    @property
    def state(self) -> Flight:
        if self._cached is not None:
            return replace(self._cached)
        result = replace(self.base)
        for event in self.events:
            if event["active"]:
                result, _ = review(result, event["rating"], event["protected"])
        self._cached = result
        return replace(result)

    def commit(self, revlog_id: int, cid: int, rating: int, protected: bool) -> dict | None:
        if revlog_id <= 0 or any(e["id"] == revlog_id for e in self.events):
            return None
        next_state, effect = review(self.state, rating, protected)
        self.events.append({"id": revlog_id, "cid": cid, "rating": rating,
                            "protected": protected, "active": True})
        self._cached = next_state
        return effect

    def reconcile(self, existing_ids: Iterable[int]) -> bool:
        existing = set(existing_ids)
        changed = False
        for event in self.events:
            active = event["id"] in existing
            changed |= event["active"] != active
            event["active"] = active
        if changed:
            self._cached = None
        return changed

    def compact(self) -> None:
        self.base = self.state
        self.events = []
        self._cached = replace(self.base)

    def payload(self) -> dict:
        state = self.state
        unlocked = [key for key, cost in COSMETICS.items() if state.seeds >= cost]
        return {"flight": asdict(state), "settings": self.settings,
                "unlocked": unlocked, "equipped": [k for k in self.equipped if k in unlocked],
                "letters_read": [n for n in self.letters_read if n <= min(4, state.total_distance // 1000)]}

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        value = {"schema": 1, "base": asdict(self.base), "events": self.events,
                 "settings": self.settings, "equipped": self.equipped, "letters_read": self.letters_read}
        temporary = path.with_suffix(".tmp")
        with temporary.open("w", encoding="utf-8") as stream:
            json.dump(value, stream, ensure_ascii=False, separators=(",", ":"))
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)

    @classmethod
    def load(cls, path: Path) -> "Ledger":
        result = cls()
        if not path.exists():
            return result
        try:
            value = json.loads(path.read_text(encoding="utf-8"))
            if value.get("schema") != 1:
                raise ValueError("Unrecognised save format")
            result.base = Flight.load(value["base"])
            events = value.get("events", [])
            seen = set()
            for event in events:
                if (type(event["id"]) is not int or event["id"] <= 0 or event["id"] in seen
                        or type(event["cid"]) is not int or event["cid"] <= 0
                        or type(event["rating"]) is not int or event["rating"] not in (1, 2, 3, 4)
                        or type(event["protected"]) is not bool or type(event["active"]) is not bool):
                    raise ValueError("Invalid review journal")
                seen.add(event["id"])
            result.events = events
            result.settings = settings_from(value.get("settings", {}))
            result.equipped = [k for k in value.get("equipped", []) if k in COSMETICS]
            result.letters_read = [n for n in value.get("letters_read", []) if type(n) is int and 0 <= n <= 4]
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            result = cls()
            # Preserve the original before any subsequent save; never erase a bad save silently.
            backup = path.with_suffix(".unreadable.json")
            try:
                if backup.exists():
                    backup = path.with_name(path.stem + f".unreadable-{__import__('time').time_ns()}.json")
                path.replace(backup)
                result.load_warning = f"Your previous save needs repair and was preserved at {backup.name}."
            except OSError:
                raise OSError(f"Cannot preserve unreadable save: {path}")
        return result
