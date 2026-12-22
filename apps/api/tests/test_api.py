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


def test_editor():
    from sqlalchemy.orm import Session

    from app.database import LevelRating, User
    from app.main import issue

    config = Config("alembic.ini")
    command.upgrade(config, "head")

    def headers(name):
        with Session(engine) as db:
            user = User(username=name, password_hash="unused")
            db.add(user)
            db.flush()
            token = issue(db, user)["token"]
            return {"Authorization": "Bearer " + token}

    with TestClient(app, base_url="http://testserver/api/v1/") as c:
        owner = headers("builder")
        first = headers("first")
        second = headers("second")
        route = {"name": "  Violet Rail  ", "plan": "PL.RBU"}
        assert c.post("levels", json=route).status_code == 403
        old = c.post(
            "levels",
            json={"name": "Classic", "platforms": [[0, 0, 0], [4, 0, 3]]},
            headers=owner,
        )
        assert old.status_code == 200
        level_id = c.post("levels", json=route, headers=owner).json()["id"]
        path = f"levels/{level_id}"
        rate = path + "/rating"
        assert len(c.get("levels").json()) == 2
        assert c.get("levels?offset=1&limit=1").json()[0]["name"] == "Classic"
        [row] = c.get("levels?editor=true").json()
        assert row["plan"] == route["plan"] and row["name"] == "Violet Rail"
        assert row["username"] == "builder" and not row["mine"]
        assert row["rating"] is None and row["votes"] == 0
        assert row["platforms"][-1] == [0, 1.2, -132]
        assert c.get("levels", headers=owner).json()[0]["mine"]
        assert c.put(rate, json={"rating": 4}).status_code == 403
        assert c.put(rate, json={"rating": 4}, headers=owner).status_code == 403
        for bad in (False, 1.2, 0, 6):
            assert c.put(rate, json={"rating": bad}, headers=first).status_code == 422
        for who, vote in [(first, 1), (first, 5), (second, 4)]:
            assert c.put(rate, json={"rating": vote}, headers=who).json() == {
                "ok": True
            }
        for who, vote in [(first, 5), (second, 4), (owner, None), ({}, None)]:
            [row] = c.get("levels?editor=true", headers=who).json()
            assert (
                row["votes"] == 2 and row["rating"] == 4.5 and row["my_rating"] == vote
            )
        assert c.delete(path).status_code == 403
        assert c.delete(path, headers=first).status_code == 403
        assert c.delete(path, headers=owner).json() == {"ok": True}
        assert c.delete(path, headers=owner).status_code == 404
        assert c.put(rate, json={"rating": 5}, headers=first).status_code == 404
        assert not c.get("levels?editor=true").json()
        with Session(engine) as db:
            assert db.query(LevelRating).count() == 0
        for _ in range(3):
            status = c.post("levels", json=route, headers=owner).status_code
        assert status == 429
    command.downgrade(config, "base")
    engine.dispose()


def test_editor_validation():
    import pytest
    from pydantic import ValidationError

    from app.editor import Map

    for params in (
        {"name": "  "},
        {"name": "one\ntwo"},
        {"plan": "?"},
        {"plan": "a"},
        {"plan": "." * 11},
        {"plan": None},
        {"platforms": [[0, 0, 0], [0, 1, 2]]},
        {"user_id": 1},
    ):
        with pytest.raises(ValidationError):
            Map(**{"name": "Rail", "plan": "LR", **params})
