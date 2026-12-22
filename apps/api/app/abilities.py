"""Validate client event timing and account for discontinuities in resampled paths."""

import itertools
from math import ceil, dist, floor, hypot, sqrt
from typing import Annotated, Literal

from pydantic import BaseModel, Field

Coord = Annotated[float, Field(ge=-10000, le=10000)]
Point = tuple[Coord, Coord, Coord]

# Cooldown in milliseconds, charge cost. Keep in sync with abilities.ts.
ABILITIES = {
    "Phase Dash": (3000, 24),
    "Overclock": (8000, 32),
    "Time Dilation": (9000, 36),
    "Gravity Flip": (5000, 26),
    "Blink": (5000, 30),
    "Echo Swap": (4000, 24),
    "Momentum Bank": (4000, 20),
    "Rift Anchor": (6000, 28),
    "Air Step": (4000, 24),
    "Magnetic Pull": (3000, 20),
}


class Event(BaseModel):
    kind: Literal["dash", "ability", "shift", "plate"]
    time_ms: int = Field(ge=0, lt=60000)
    name: str | None = None
    upgrade: int = Field(default=0, ge=0, le=3)
    origin: Point | None = None
    position: Point | None = None


def teleport(event, stored):
    a, b = event.origin, event.position
    if not a or not b:
        raise ValueError("Ability requires origin and destination")
    horizontal = hypot(a[0] - b[0], a[2] - b[2])
    vertical = abs(a[1] - b[1])
    if event.name == "Phase Dash":
        valid = 1 - 1e-5 <= horizontal <= 7.00001 and vertical < 1e-5
    elif event.name == "Blink":
        valid = 2 - 1e-5 <= horizontal <= 14.00001 and vertical <= 4.041
    elif event.name == "Echo Swap":
        valid = 0.5 < dist(a, b) <= 24.00001
    elif event.name == "Rift Anchor" and stored:
        valid = dist(b, stored.position) < 1e-5
    elif dist(a, b) < 1e-5:
        return False
    else:
        valid = False
    if not valid:
        raise ValueError("Invalid ability displacement")
    return True


def check_events(events, duration, daily):
    next_use = {}
    previous = 0
    last_charge = 0
    energy = 100
    equipped = None
    stored = None
    jumps = []
    for event in events:
        ms = event.time_ms
        if ms < previous or ms > duration or ms + 1 < next_use.get(event.kind, 0):
            raise ValueError("Invalid event ordering or cooldown")
        previous = ms
        cooldown = {"dash": 1200, "shift": 280, "plate": 0, "ability": 6000}[event.kind]
        if event.kind == "ability":
            # Legacy unnamed events grant no movement exemption.
            if equipped is None:
                equipped = (event.name, event.upgrade)
            if equipped != (event.name, event.upgrade) or (
                daily and equipped != ("Phase Dash", 0)
            ):
                raise ValueError("Invalid loadout")
            if event.name is not None:
                if event.name not in ABILITIES:
                    raise ValueError("Unknown ability")
                base, cost = ABILITIES[event.name]
                cooldown = base * (10 - event.upgrade) // 10
                if (
                    event.name == "Rift Anchor"
                    and stored
                    and ms - stored.time_ms > 12001
                ):
                    stored = None
                if teleport(event, stored):
                    jumps.append(event)
                if stored:
                    stored = None
                else:
                    energy = min(100, energy + 0.004 * (ms - last_charge)) - cost
                    last_charge = ms
                    if energy < -0.01:
                        raise ValueError("Ability energy exhausted")
                    if event.name in ("Momentum Bank", "Rift Anchor"):
                        stored = event
                        cooldown = 350
        next_use[event.kind] = ms + cooldown
    return jumps


def reachable(a, b, dt):
    return (
        hypot(b[0] - a[0], b[2] - a[2]) <= 45 * dt + 0.15
        and abs(b[1] - a[1]) <= 55 * dt + 0.3
    )


def fractions(a, b, jump, dt):
    """Bound the fraction of one teleport in this segment after ordinary movement.

    The horizontal residual must be inside the speed circle. Intersect the
    resulting interval with the vertical speed bound and the unit interval.
    """
    dx, dy, dz = (y - x for x, y in zip(a, b, strict=True))
    x, y, z = (v - u for u, v in zip(jump.origin, jump.position, strict=True))
    lo, hi = 0, 1
    radius = 45 * dt + 0.15
    length = x * x + z * z
    if length > 1e-10:
        projection = dx * x + dz * z
        discriminant = length * radius**2 - (dx * z - dz * x) ** 2
        if discriminant < 0:
            raise ValueError("Illegal lateral displacement")
        span = sqrt(discriminant)
        lo = max(lo, (projection - span) / length)
        hi = min(hi, (projection + span) / length)
    elif hypot(dx, dz) > radius:
        raise ValueError("Illegal horizontal displacement")
    height = 55 * dt + 0.3
    if abs(y) > 1e-5:
        left, right = sorted(((dy - height) / y, (dy + height) / y))
        lo, hi = max(lo, left), min(hi, right)
    elif abs(dy) > height:
        raise ValueError("Illegal vertical displacement")
    if lo > hi:
        raise ValueError("Motion inconsistent with teleport")
    return lo, hi


def validate_motion(points, dt, jumps):
    if any(p[1] < -16 for p in points):
        raise ValueError("Below level")
    cursor = 0
    for jump in jumps:
        # Allow for one 30 Hz recording interval and one 120 Hz tick.
        t = jump.time_ms / 1000
        left = max(0, floor((t - 0.043) / dt))
        right = min(len(points) - 1, ceil((t + 0.043) / dt))
        if not reachable(points[left], jump.origin, t - left * dt) or not reachable(
            jump.position, points[right], right * dt - t
        ):
            raise ValueError("Teleport endpoints inconsistent with replay")
        while cursor < left:
            if not reachable(points[cursor], points[cursor + 1], dt):
                raise ValueError("Illegal displacement")
            cursor += 1
        low = high = 0
        for i in range(left, right):
            lo, hi = fractions(points[i], points[i + 1], jump, dt)
            low += lo
            high += hi
        if low > 1.00001 or high < 0.99999:
            raise ValueError("Replay must account for exactly one teleport")
        cursor = right
    for a, b in itertools.pairwise(points[cursor:]):
        if not reachable(a, b, dt):
            raise ValueError("Illegal displacement")
