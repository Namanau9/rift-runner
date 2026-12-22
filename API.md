# Optional API

Guest play does not require a database. From apps/api, use Python 3.11 with an activated virtual environment.

```sh
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
python -m pytest -q
```

SQLite defaults to rift.db in the current directory. Set DATABASE_URL to a postgresql+psycopg URL for PostgreSQL. From the repository root, copy .env.example to .env, choose a random URL-safe POSTGRES_PASSWORD and set ORIGINS to the exact comma-separated frontend origins. Run `docker compose up --build`. This starts PostgreSQL, persists data in pgdata, applies migrations and serves the API on loopback port 8000. No seed records are required.

Open http://localhost:8000/docs for interactive schemas. All routes use /api/v1.

- POST /auth/register or /auth/login with username (3–24 letters, digits, underscores or hyphens) and password (8–128 characters). Send the returned token as a Bearer authorization header. Sessions last seven days. POST /auth/logout invalidates the session.
- GET /progress returns revision and data. PUT /progress requires the current revision and replacement data object. Import guest data at revision zero only on empty accounts. On HTTP 409 keep local edits, fetch the remote version and resolve differences before retrying.
- POST /runs accepts level (1–25), time_ms (1000–60000), score and optional equally spaced replay positions in meters. GET /leaderboards accepts level, offset, limit and verified. Shorter times rank first. GET /replays/{run_id} exposes submitted samples publicly.
- GET /challenges returns the UTC date seed YYYYMMDD. POST /levels accepts name and platforms as xyz triples. GET /levels returns public submissions, 20 per page.
- GET /health checks database connectivity.

## Release limitations

Every submission stays unverified. Range and average segment speed checks cannot prove route completion. Server simulation, challenge binding, checkpoint and cooldown verification, moderation, level solvability checks, ratings, friend relationships, dedicated cosmetics and achievement APIs remain outstanding. Treat shared content as untrusted. Never put credentials in progress data. Before public deployment enforce TLS, proxy body limits, shared rate limits and backups. Current write limits are per IP and process. Run migrations once before scaling replicas.

The integration test covers SQLite migration up/down, registration, authentication, conflicts, session revocation, rate limits, leaderboard ordering and replay rejection. PostgreSQL and container startup need separate testing.
