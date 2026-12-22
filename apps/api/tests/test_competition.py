"""Synthetic traces exercise geometry checks without simulating browser physics."""

import pytest
from pydantic import ValidationError

from app.competition import PLANS, Result, gates, generate


def trace(level=1):
    plan = PLANS[level - 1]
    points = [[0, 0, 0]]
    for x, y, z, _ in gates(plan):
        start = points[-1]
        for i in range(1, 31):
            points.append(
                [a + (b - a) * i / 30 for a, b in zip(start, (x, y, z), strict=True)]
            )
    return {
        "version": 1,
        "level": level,
        "time_ms": 2000 * len(plan),
        "score": 9000,
        "replay": points,
    }


def test_seed_parity():
    assert generate(20261222) == "ULRUDBBLA"


@pytest.mark.parametrize("level", range(1, 26))
def test_all_campaign_routes(level):
    assert Result(**trace(level)).level == level


@pytest.mark.parametrize(
    "change",
    [
        {"score": 1000000},
        {"score": 10},
        {"time_ms": 60000},
        {"version": 2},
        {"replay": None},
        {"replay": [[0, 0, 0], [0, 0, -132]]},
        {"verified": True},
        {"route_checked": True},
        {"events": []},
        {"events": [{"kind": "shift", "time_ms": 11999}]},
        {
            "events": [
                {"kind": "shift", "time_ms": 100},
                {"kind": "ability", "time_ms": 500},
                {"kind": "ability", "time_ms": 2500},
            ]
        },
        {
            "events": [
                {"kind": "shift", "time_ms": 100},
                {"kind": "dash", "time_ms": 200},
                {"kind": "dash", "time_ms": 1200},
            ]
        },
        {
            "events": [
                {"kind": "shift", "time_ms": 100},
                {"kind": "shift", "time_ms": 200},
                {"kind": "shift", "time_ms": 900},
            ]
        },
        {
            "events": [
                {"kind": "shift", "time_ms": 100},
                {"kind": "dash", "time_ms": 12001},
            ]
        },
        {
            "events": [
                {"kind": "shift", "time_ms": 100},
                {"kind": "plate", "time_ms": 1200},
            ]
        },
    ],
)
def test_invalid_submission(change):
    with pytest.raises(ValidationError):
        Result(**{**trace(), **change})


@pytest.mark.parametrize("failure", ["spawn", "teleport", "miss", "finish"])
def test_bad_position(failure):
    payload = trace()
    points = payload["replay"]
    if failure == "spawn":
        points[0][0] = 2
    if failure == "teleport":
        points[50][2] -= 10
    if failure == "miss":
        for i in range(30, 90):
            points[i][0] = max(0, 8 - abs(60 - i) * 0.4)
    if failure == "finish":
        points[-6:] = [points[-6]] * 6
    with pytest.raises(ValidationError):
        Result(**payload)


def test_interactions():
    shift = {"kind": "shift", "time_ms": 4500}
    Result(**trace(), events=[shift])
    with pytest.raises(ValidationError):
        Result(**trace(16), events=[shift])
    Result(**trace(16), events=[{"kind": "plate", "time_ms": 1200}, shift])


def skill(name, ms, z0=0, z1=0, upgrade=0):
    return {
        "kind": "ability",
        "time_ms": ms,
        "origin": [0, 0, z0],
        "position": [0, 0, z1],
        "name": name,
        "upgrade": upgrade,
    }


def jump_trace(name, meters):
    payload = trace()
    points = payload["replay"]
    for i in range(31):
        z = -i * (22 - meters) / 30
        points[i][2] = z - (0 if i < 15 else meters / 2 if i == 15 else meters)
    anchor = -(22 - meters) / 2
    payload["events"] = [
        skill(name, 1000, anchor, anchor - meters),
        {"kind": "shift", "time_ms": 4500},
    ]
    return payload


@pytest.mark.parametrize(
    ("name", "meters"), [("Phase Dash", 7), ("Blink", 14), ("Echo Swap", 21)]
)
def test_interpolated_teleport(name, meters):
    payload = jump_trace(name, meters)
    Result(**payload)
    with pytest.raises(ValidationError):
        Result(**{**payload, "events": payload["events"][1:]})
    with pytest.raises(ValidationError):
        Result(**{**payload, "events": None})


@pytest.mark.parametrize(
    "failure", ["late", "too_far", "missing", "fake", "sideways", "backtrack", "double"]
)
def test_false_teleport(failure):
    payload = jump_trace("Phase Dash", 7)
    event = payload["events"][0]
    if failure == "late":
        event["time_ms"] = 2200
    if failure == "too_far":
        event["position"][2] -= 1
    if failure == "missing":
        del event["origin"]
    if failure == "fake":
        event["name"] = "Air Step"
    if failure == "sideways":
        payload["replay"][15][0] = 5
    if failure == "backtrack":
        payload["replay"][15][2] = 0
    if failure == "double":
        payload["replay"][23][2] -= 6
    with pytest.raises(ValidationError):
        Result(**payload)


@pytest.mark.parametrize(
    ("name", "cooldown"),
    [
        ("Phase Dash", 3000),
        ("Time Dilation", 9000),
        ("Overclock", 8000),
        ("Air Step", 4000),
        ("Gravity Flip", 5000),
        ("Magnetic Pull", 3000),
        ("Blink", 5000),
        ("Echo Swap", 4000),
    ],
)
def test_upgrade_cooldown(name, cooldown):
    from app.abilities import Event, check_events

    meters = 5 if name in {"Phase Dash", "Blink", "Echo Swap"} else 0
    for upgrade in (0, 1, 2, 3):
        ms = cooldown * (10 - upgrade) // 10
        a = Event(**skill(name, 0, 0, -meters, upgrade))
        b = Event(**skill(name, ms, 0, -meters, upgrade))
        check_events([a, b], 12000, False)
        with pytest.raises(ValueError):
            check_events([a, b.model_copy(update={"time_ms": ms - 10})], 12000, False)


def test_storage_and_release():
    from app.abilities import Event, check_events

    for name in ("Rift Anchor", "Momentum Bank"):
        store = Event(**skill(name, 0))
        release = Event(
            **skill(name, 350, -12, 0) if name == "Rift Anchor" else skill(name, 350)
        )
        check_events([store, release], 12000, False)
        with pytest.raises(ValueError):
            check_events(
                [store, release.model_copy(update={"time_ms": 330})], 12000, False
            )
        with pytest.raises(ValueError):
            check_events(
                [store, release, store.model_copy(update={"time_ms": 700})],
                12000,
                False,
            )
    with pytest.raises(ValueError):
        check_events(
            [
                Event(**skill("Rift Anchor", 0)),
                Event(**skill("Rift Anchor", 13000, -18, 0)),
            ],
            14000,
            False,
        )


def test_daily_loadout_and_charge():
    from app.abilities import Event, check_events

    phase = Event(**skill("Phase Dash", 0, 0, -7))
    check_events([phase], 12000, True)
    for altered in ({"upgrade": 1}, {"name": "Blink"}):
        with pytest.raises(ValueError):
            check_events([phase.model_copy(update=altered)], 12000, True)
    with pytest.raises(ValueError):
        check_events(
            [Event(**skill("Phase Dash", 2100 * i, 0, -7, 3)) for i in range(6)],
            12000,
            False,
        )
