import os
import tempfile
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

directory = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = (
    "sqlite:///" + (Path(directory.name) / "test.db").as_posix()
)
from app.competition import gates
from app.database import engine
from app.main import app


def daily_challenge(c):
    daily = c.get("challenges").json()
    level = daily["level"]
    seed = daily["seed"]
    points = [[0, 0, 0]]
    for x, y, z, _ in gates(daily["plan"]):
        a, b, d = points[-1]
        points.extend(
            [
                [a + (x - a) * i / 30, b + (y - b) * i / 30, d + (z - d) * i / 30]
                for i in range(1, 31)
            ]
        )
    payload = {
        "version": 1,
        "level": level,
        "seed": seed,
        "time_ms": 18000,
        "score": 10000,
        "replay": points,
    }
    assert c.post("runs", json={**payload, "seed": seed - 1}).status_code == 422
    submitted = c.post("runs", json=payload)
    assert submitted.status_code == 200, submitted.text
    record = submitted.json()
    assert record["route_checked"] and not record["verified"]
    board = f"leaderboards?level={level}"
    assert c.get(board + "&route_checked=true").json() == []
    assert c.get(board + f"&seed={seed - 1}").json() == []
    assert c.get(board + f"&seed={seed}&verified=true").json() == []
    assert c.post("runs", json={**payload, "time_ms": 20000}).status_code == 200
    rows = c.get(board + f"&seed={seed}&route_checked=true").json()
    assert [row["time_ms"] for row in rows] == [18000]
    replay = c.get(f"replays/{record['id']}").json()
    assert replay["seed"] == seed and replay["samples"] == points


def test_end_to_end():
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    with TestClient(app, base_url="http://testserver/api/v1/") as c:
        assert c.get("health").json()["ok"]
        assert c.get("progress").status_code == 403
        user = {"username": "racer", "password": "strong-test-value"}
        assert c.post("auth/register", json=user).status_code == 200
        assert c.post("auth/register", json=user).status_code == 409
        token = c.post("auth/login", json=user).json()["token"]
        c.headers["Authorization"] = "Bearer " + token
        save = {"revision": 0, "data": {"level": 2}}
        assert c.put("progress", json=save).json()["revision"] == 1
        assert c.put("progress", json=save).status_code == 409
        assert c.get("progress").json()["data"] == save["data"]
        run = {"score": 22, "time_ms": 3000, "level": 2}
        assert (
            c.post("runs", json=dict(run, replay=[[0, 0, 0], [500, 0, 0]])).status_code
            == 422
        )
        for ms in (3000, 2200):
            assert c.post("runs", json=dict(run, time_ms=ms)).status_code == 200
        assert c.get("leaderboards?level=2").json()[0]["time_ms"] == 2200
        assert c.get("leaderboards?level=2&verified=true").json() == []
        daily_challenge(c)
        assert c.post("auth/logout").status_code == 200
        assert c.get("profile").status_code == 401
        for _ in range(4):
            status = c.post("auth/register", json={}).status_code
        assert status == 429
    command.downgrade(config, "base")
    engine.dispose()
