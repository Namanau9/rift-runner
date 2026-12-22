"""Exercise the built game against an isolated API. Requires Vite preview on 4173."""
import os
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from alembic import command
from alembic.config import Config


def main():
    with tempfile.TemporaryDirectory() as work:
        os.environ["DATABASE_URL"] = "sqlite:///" + (Path(work) / "browser.db").as_posix()
        os.environ["ORIGINS"] = "http://localhost:4173"
        from app.main import app
        from app.database import engine
        command.upgrade(Config("alembic.ini"), "head")
        server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8000))
        thread = threading.Thread(target=server.run, daemon=True)
        thread.start()
        try:
            for _ in range(120):
                if server.started:
                    break
                time.sleep(0.05)
            if not server.started:
                raise RuntimeError("Test API needs port 8000")
            subprocess.run(
                ["node", "browser.mjs"], cwd="../web",
                env={**os.environ, "LOCAL_API_TEST": "1", "URL": "http://localhost:4173"},
                check=True, timeout=120
            )
        finally:
            server.should_exit = True
            thread.join(5)
            engine.dispose()


if __name__ == "__main__":
    main()
