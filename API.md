# Optional API

Guest play does not require a database. From apps/api, use Python 3.11 with an activated virtual environment.

```sh
python -m pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
python -m pytest -q
```

SQLite defaults to rift.db in the current directory. Local CORS defaults allow localhost and 127.0.0.1 on ports 5173 and 4173. Explicit ORIGINS settings, including Compose settings, replace these defaults. Set DATABASE_URL to a postgresql+psycopg URL for PostgreSQL. From the repository root, copy .env.example to .env, choose a random URL-safe POSTGRES_PASSWORD and set ORIGINS to the exact comma-separated frontend origins. Run `docker compose up --build`. This starts PostgreSQL, persists data in pgdata, applies migrations and serves the API on loopback port 8000. No seed records are required.

Open http://localhost:8000/docs for interactive schemas. All routes use /api/v1.

- POST /auth/register or /auth/login with username (3–24 letters, digits, underscores or hyphens) and password (8–128 characters). Send the returned token as a Bearer authorization header. Sessions last seven days. POST /auth/logout invalidates the session.
- GET /progress returns revision and data. PUT /progress requires the current revision and replacement data object. Import guest data at revision zero only on empty accounts. On HTTP 409 keep local edits, fetch the remote version and resolve differences before retrying.
- POST /runs accepts level (1–25), time_ms (1000–60000), score and optional equally spaced replay positions in meters. GET /leaderboards accepts level, offset, limit and verified. Shorter times rank first. GET /replays/{run_id} exposes submitted samples publicly.
- GET /challenges returns the UTC date seed YYYYMMDD. POST /levels accepts name and platforms as xyz triples. GET /levels returns public submissions, 20 per page.
- GET /health checks database connectivity.

## Daily and campaign replay checks

Apply all pending migrations with `python -m alembic upgrade head` before starting the updated API. Existing records stay in the unchecked campaign collection.

1. Fetch `GET /api/v1/challenges` for today's UTC seed, level, version and generated plan. A date change closes submissions for that seed.
2. For daily runs include the returned numeric seed, level and version with time_ms, score and replay in the POST /runs body. For campaign routes supply version 1 and omit the seed. A replay starts at spawn, ends on the final checkpoint and includes at least ten equally spaced samples per second. The maximum is 3,601 positions.
3. Read daily best times via `GET /api/v1/leaderboards?level=LEVEL&seed=YYYYMMDD`. Historical boards remain readable. Only the fastest attempt per user appears, with higher score and then earlier submission ID breaking ties. Omitting seed selects campaign submissions. Add `route_checked=true` to exclude legacy runs.
4. Version 1 checks the spawn point, duration, movement bounds, ordered checkpoint geometry, final position, and score bounds based on combo, time, memory and traversal bonuses. Optional events are chronological objects containing kind (dash, shift, ability or plate) and time_ms. Supplying the array enables cooldown checks and requires fracture at B gates and a plate event at P gates. Ability events carry the equipped name, upgrade (0–3), origin and position as xyz triples before and after activation. Daily runs use unupgraded Phase Dash. The API checks energy, cooldowns and teleport distances, including anchor placement and release. Discontinuous movement needs a matching ability event. Legacy unnamed ability events allow no extra movement. Event data is used only for submission checks.
5. Keep the Python plans and seeded generator in app/competition.py aligned with apps/web/src/routes.ts. Change the version before introducing incompatible route or scoring rules.

## Community courses

Run `python -m alembic upgrade head` before using the editor. All changes require a bearer token. Read access is public.

- POST /levels accepts a printable name (1�48 characters) and a plan (1�10 symbols from `.LRASBUDP`). Example body `{"name":"Violet Rail","plan":"PL.RBU"}`. The response contains the new id. The server derives rooftop centers from the same gate geometry used for replay checks. Older coordinate lists remain supported in place of a plan.
- GET /levels?editor=true&offset=0&limit=20 lists editor courses newest first. Omit editor to include legacy maps. The maximum page size is 50. Each result includes id, name, plan, platforms, user_id, username, rating (average or null) and votes. Include a bearer token to populate mine and my_rating.
- PUT /levels/{id}/rating accepts `{"rating":5}` with an integer from 1 through 5. Each account has one replaceable vote per course and cannot rate its own work.
- DELETE /levels/{id} removes the author's course and its votes. Other accounts receive HTTP 403. Missing courses return HTTP 404.
- Per-minute IP limits are 5 publications, 90 reads, 30 votes and 10 deletions. The server checks plan syntax. It does not certify difficulty, reachability or suitability of community titles.

## Release limitations

Every submission stays unverified. Positions and optional client events cannot prove legal play. A route_checked result means only that geometric and plausibility checks passed. Legacy unversioned submissions have limited speed checks. Server simulation, independent reconstruction of inputs and echo interactions, exact score verification, moderation, level solvability checks, friend relationships, dedicated cosmetics and achievement APIs remain outstanding. Treat shared content as untrusted. Never put credentials in progress data. Before public deployment enforce TLS, proxy body limits, shared rate limits and backups. Current write limits are per IP and process. Run migrations once before scaling replicas.

The integration test covers SQLite migration up/down, registration, authentication, conflicts, session revocation, rate limits, leaderboard ordering and replay rejection. PostgreSQL and container startup need separate testing.
