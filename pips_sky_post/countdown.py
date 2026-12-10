"""Monotonic countdown; Qt only supplies elapsed time and pause conditions."""
from __future__ import annotations


class Countdown:
    def __init__(self) -> None:
        self.token = 0
        self.total = 10.0
        self.remaining = 10.0
        self.running = False
        self.fired = False
        self.last: float | None = None
        self.progress = 0.0
        self.elapsed = 0.0

    def start(self, seconds: float, now: float) -> int:
        self.token += 1
        self.total = self.remaining = seconds
        self.running = True
        self.fired = False
        self.last = now
        self.progress = 0.0
        self.elapsed = 0.0
        return self.token

    def stop(self) -> None:
        self.running = False
        self.last = None

    def retime(self, seconds: float, now: float) -> None:
        if self.running and not self.fired:
            self.remaining = seconds
            self.total = max(self.total, seconds)
            self.last = now

    def more_time(self, seconds: float = 10.0) -> None:
        if self.running and not self.fired:
            self.remaining += seconds
            self.total = max(self.total, self.remaining)

    def tick(self, now: float, paused: bool = False) -> bool:
        if not self.running or self.fired:
            self.last = now
            return False
        elapsed = max(0.0, now - self.last) if self.last is not None else 0
        self.last = now
        if paused:
            return False
        # A stalled UI, sleep/wake, or suspended process must not cause a reveal.
        if elapsed > 1.0:
            return False
        elapsed = min(elapsed, self.remaining)
        self.elapsed += elapsed
        self.progress = min(1.0, self.progress + (1.0 - self.progress) * min(1.0, elapsed / max(.00001, self.remaining)))
        self.remaining = max(0.0, self.remaining - elapsed)
        if self.remaining <= 0:
            self.fired = True
            self.running = False
            return True
        return False
