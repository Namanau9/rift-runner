"""Sanity checks for sampled routes. Positions alone cannot prove a legal run."""

from datetime import datetime, timezone
from math import dist

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .abilities import Event, Point, check_events, validate_motion

# Version 1 contract with apps/web/src/routes.ts
PLANS = (
    "...B..",
    "L.R.BA.",
    "S.LB.R.",
    "ARB.LBA.",
    "LBR.ASL.",
    "U.UALR.",
    "BUDAUB.",
    "RUA.LDA.",
    "DABU.URU",
    "UBR.DALU",
    "SL.SBR.A",
    "RSLS.BAR",
    "ABL.SASB",
    "URLBASRS",
    "SULBSARS",
    "PL.BRAU.",
    "LBP.ASUP",
    "ARUBLP.D",
    "PLSARBP.U",
    "UPBLASRBP",
    "ABLB.RBP",
    "PSAUBDRBP",
    "RBLRBPUBA",
    "BPAUSLRBP",
    "UPBRSLABP.",
)


def today():
    return int(datetime.now(timezone.utc).strftime("%Y%m%d"))


def generate(seed):
    plan = ""
    for _ in range(9):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        plan += ".LRASBUD"[(seed >> 16) % 8]
    return plan


def gates(plan):
    y = 0
    for i, symbol in enumerate(plan, start=1):
        y += {"U": 1.2, "D": -1.2}.get(symbol, 0)
        yield {"L": -4, "R": 4}.get(symbol, 0), y, -22 * i, symbol


class Result(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level: int = Field(ge=1, le=25)
    time_ms: int = Field(ge=1000, le=60000)
    score: int = Field(ge=0, le=10000000)
    replay: list[Point] | None = Field(default=None, min_length=2, max_length=3601)
    version: int | None = Field(default=None, ge=1, le=1)
    seed: int | None = Field(default=None, ge=10000101, le=99991231)
    events: list[Event] | None = Field(default=None, max_length=512)

    @model_validator(mode="after")
    def check(self):
        if self.seed is not None and (
            self.seed != today() or self.level != self.seed % 25 + 1
        ):
            raise ValueError("Daily challenge expired or wrong level")
        if self.version is None and (self.seed is not None or self.events is not None):
            raise ValueError("Version required")
        if self.version is not None:
            self.validate_route()
        elif self.replay:
            maximum = 45 * self.time_ms / 1000 / (len(self.replay) - 1) + 0.1
            if any(dist(a, b) > maximum for a, b in zip(self.replay, self.replay[1:])):
                raise ValueError("Implausible velocity")
        return self

    def validate_route(self):
        points = self.replay
        if not points or (len(points) - 1) * 100 < self.time_ms:
            raise ValueError("At least 10 samples per second required")
        if self.time_ms >= 60000 or dist(points[0], (0, 0, 0)) > 1.2:
            raise ValueError("Invalid start or timeout")
        dt = self.time_ms / (len(points) - 1) / 1000
        jumps = check_events(self.events or [], self.time_ms, self.seed is not None)
        validate_motion(points, dt, jumps)
        plan = generate(self.seed) if self.seed else PLANS[self.level - 1]
        count = len(plan)
        # Six unique movement bonuses, max horizontal speed, combo, memory, time.
        timer = (60000 - self.time_ms) / 10
        if (
            not timer + 100 * count - 1
            <= self.score
            <= timer + 750 + count * 1350 + 50 * count * (count + 1) + 1
        ):
            raise ValueError("Score outside possible range")
        self.check_gates(plan, points, dt)

    def check_gates(self, plan, points, dt):
        cursor = 0
        events = self.events or []
        event_index = 0
        fracture = False
        plate = False
        for i, (gx, gy, gz, kind) in enumerate(gates(plan)):
            # Last checkpoint must coincide with the final submitted position.
            if i == len(plan) - 1:
                cursor = len(points) - 1
            while cursor < len(points):
                x, y, z = points[cursor]
                ms = cursor * dt * 1000
                cursor += 1
                while (
                    event_index < len(events)
                    and events[event_index].time_ms <= ms + 0.5
                ):
                    event = events[event_index]
                    if event.kind == "shift":
                        fracture = not fracture
                    if event.kind == "plate":
                        if kind != "P" or plate:
                            raise ValueError("Unexpected plate activation")
                        plate = True
                    event_index += 1
                if self.events is not None and (
                    (kind == "B" and not fracture) or (kind == "P" and not plate)
                ):
                    continue
                # Allow for resampling the client's 30 Hz track onto a 15 Hz grid.
                if (
                    abs(z - gz) <= 2.1
                    and abs(x - gx) <= 4
                    and gy - 1.1 <= y <= gy + 6.5
                ):
                    plate = False
                    break
            else:
                raise ValueError("Missing or out-of-order checkpoint")
