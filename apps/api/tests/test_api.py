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
from app.database import engine
from app.main import app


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
        assert c.post("auth/logout").status_code == 200
        assert c.get("profile").status_code == 401
        for _ in range(4):
            status = c.post("auth/register", json={}).status_code
        assert status == 429
    command.downgrade(config, "base")
    engine.dispose()
