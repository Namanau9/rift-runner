import hashlib
import json
import logging
import os
import secrets
import time
from collections import deque
from threading import Lock
from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from werkzeug.security import check_password_hash, generate_password_hash

from .competition import Result, generate, today
from .database import Level, LevelRating, Login, Run, User, database
from .editor import Map, Vote, browse

app = FastAPI(title="Rift Runner")
api = APIRouter(prefix="/api/v1")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


class RateLimit:
    def __init__(self, count):
        self.count = count
        self.buckets = {}
        self.lock = Lock()

    def __call__(self, request: Request):
        host = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with self.lock:
            if len(self.buckets) >= 5000:
                self.buckets = {
                    key: q for key, q in self.buckets.items() if q[-1] > now - 60
                }
                if len(self.buckets) >= 5000 and host not in self.buckets:
                    raise HTTPException(429, "Capacity reached")
            q = self.buckets.setdefault(host, deque())
            while q and q[0] <= now - 60:
                q.popleft()
            if len(q) >= self.count:
                raise HTTPException(429, "Try again later")
            q.append(now)


dummy = generate_password_hash(secrets.token_urlsafe())
DB = Annotated[Session, Depends(database)]


@app.middleware("http")
async def record(request: Request, call_next):
    response = await call_next(request)
    # Anonymous and authenticated level lists share a URL but contain different fields.
    response.headers["Cache-Control"] = "private, no-store"

    logging.getLogger("uvicorn.error").info(
        json.dumps(
            {
                "path": request.url.path,
                "status": response.status_code,
                "method": request.method,
            }
        )
    )
    return response


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current(
    db: DB, auth: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]
):
    session = db.get(Login, digest(auth.credentials))
    if not session or session.expires <= time.time():
        raise HTTPException(401, "Session expired")
    return session


Auth = Annotated[Login, Depends(current)]


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,24}$")
    password: str = Field(min_length=8, max_length=128)


def issue(db, user):
    token = secrets.token_urlsafe(32)
    db.execute(delete(Login).where(Login.expires <= int(time.time())))
    db.add(
        Login(digest=digest(token), user_id=user.id, expires=int(time.time()) + 604800)
    )
    db.commit()
    return {"token": token}


@api.post("/auth/register", dependencies=[Depends(RateLimit(5))])
def register(request: Request, body: Credentials, db: DB):
    user = User(
        username=body.username.lower(),
        password_hash=generate_password_hash(body.password),
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(409, "Username unavailable")
    return issue(db, user)


@api.post("/auth/login", dependencies=[Depends(RateLimit(10))])
def login(request: Request, body: Credentials, db: DB):
    user = db.scalar(select(User).where(User.username == body.username.lower()))
    if (
        not check_password_hash(user.password_hash if user else dummy, body.password)
        or not user
    ):
        raise HTTPException(401, "Invalid credentials")
    return issue(db, user)


@api.post("/auth/logout")
def logout(auth: Auth, db: DB):
    db.delete(auth)
    db.commit()
    return {"ok": True}


@api.get("/health")
def health(db: DB):
    db.execute(text("SELECT 1"))
    return {"ok": True}


@api.get("/profile")
def profile(auth: Auth, db: DB):
    return {"username": db.get(User, auth.user_id).username}


class Save(BaseModel):
    revision: int = Field(ge=0, lt=2147483647)
    data: dict


@api.get("/progress")
def progress(auth: Auth, db: DB):
    user = db.get(User, auth.user_id)
    return Save(revision=user.revision, data=user.data)


@api.put("/progress", dependencies=[Depends(RateLimit(30))])
def save(request: Request, body: Save, auth: Auth, db: DB):
    if len(json.dumps(body.data)) > 2_000_000:
        raise HTTPException(413, "Save too large")
    changed = db.execute(
        update(User)
        .where(User.id == auth.user_id, User.revision == body.revision)
        .values(data=body.data, revision=body.revision + 1)
    )
    if not changed.rowcount:
        raise HTTPException(409, "Refresh before merging")
    db.commit()
    return Save(revision=body.revision + 1, data=body.data)


@api.post("/runs", dependencies=[Depends(RateLimit(15))])
def submit(request: Request, body: Result, auth: Auth, db: DB):
    run = Run(
        user_id=auth.user_id,
        route_checked=body.version == 1,
        **body.model_dump(exclude={"events"}),
    )
    db.add(run)
    db.commit()
    return {"id": run.id, "verified": False, "route_checked": run.route_checked}


@api.get("/leaderboards")
def leaders(
    db: DB,
    level: int = Query(ge=1, le=25),
    offset: int = Query(0, ge=0),
    limit: int = Query(25, ge=1, le=100),
    verified: bool = False,
    seed: int | None = Query(None, ge=10000101, le=99991231),
    route_checked: bool | None = None,
):
    filters = [Run.level == level, Run.verified == verified, Run.seed == seed]
    if route_checked is not None:
        filters.append(Run.route_checked == route_checked)
    order = (Run.time_ms, Run.score.desc(), Run.id)
    if seed is not None:
        # A runner gets only one daily slot. Rank before paginating.
        ranked = (
            select(
                Run.id,
                func.row_number()
                .over(partition_by=Run.user_id, order_by=order)
                .label("place"),
            )
            .where(*filters)
            .subquery()
        )
        filters = [Run.id.in_(select(ranked.c.id).where(ranked.c.place == 1))]
    query = (
        select(
            User.username,
            Run.id,
            Run.score,
            Run.time_ms,
            Run.verified,
            Run.route_checked,
            Run.seed,
        )
        .join(Run)
        .where(*filters)
        .order_by(*order)
        .offset(offset)
        .limit(limit)
    )
    return db.execute(query).mappings().all()


@api.get("/replays/{run_id}")
def replay(run_id: int, db: DB):
    run = db.get(Run, run_id)
    if not run or not run.replay:
        raise HTTPException(404, "Replay unavailable")
    return {
        "level": run.level,
        "time_ms": run.time_ms,
        "samples": run.replay,
        "seed": run.seed,
        "version": run.version,
    }


@api.get("/challenges")
def daily():
    seed = today()
    return {"seed": seed, "level": seed % 25 + 1, "version": 1, "plan": generate(seed)}


@api.post("/levels", dependencies=[Depends(RateLimit(5))])
def publish(request: Request, body: Map, auth: Auth, db: DB):
    level = Level(user_id=auth.user_id, **body.model_dump())
    db.add(level)
    db.commit()
    return {"id": level.id}


@api.get("/levels", dependencies=[Depends(RateLimit(90))])
def levels(
    db: DB,
    auth: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
    editor: bool = False,
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=50),
):
    viewer = current(db, auth).user_id if auth else None
    return browse(db, viewer, editor, offset, limit)


@api.put("/levels/{level_id}/rating", dependencies=[Depends(RateLimit(30))])
def rate(level_id: int, body: Vote, auth: Auth, db: DB):
    level = db.get(Level, level_id, with_for_update=True)
    if not level:
        raise HTTPException(404, "Level unavailable")
    if level.user_id == auth.user_id:
        raise HTTPException(403, "Authors cannot rate their own levels")
    db.merge(LevelRating(level_id=level.id, user_id=auth.user_id, rating=body.rating))
    try:
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Rating changed concurrently") from None
    return {"ok": True}


@api.delete("/levels/{level_id}", dependencies=[Depends(RateLimit(10))])
def remove_level(level_id: int, auth: Auth, db: DB):
    changed = db.execute(
        delete(Level).where(Level.id == level_id, Level.user_id == auth.user_id)
    )
    if not changed.rowcount:
        if db.get(Level, level_id):
            raise HTTPException(403, "Only the author can remove this level")
        raise HTTPException(404, "Level unavailable")
    db.commit()
    return {"ok": True}


app.include_router(api)
