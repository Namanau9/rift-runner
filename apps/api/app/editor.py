"""Level editor routes, legacy xyz submissions and per-account ratings."""

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from .competition import Point, gates
from .database import Level, LevelRating, User


class Map(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=48)
    platforms: list[Point] | None = Field(default=None, min_length=2, max_length=150)
    plan: str | None = Field(default=None, pattern=r"^[.LRASBUDP]{1,10}$")

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if not value.isprintable():
            raise ValueError("Title must be printable")
        return value

    @model_validator(mode="after")
    def geometry(self):
        if (self.platforms is None) == (self.plan is None):
            raise ValueError("Supply either an editor plan or a platform list")
        if self.plan:
            self.platforms = [
                (0, 0, 0),
                *((x, y, z) for x, y, z, _ in gates(self.plan)),
            ]
        return self


class Vote(BaseModel):
    model_config = ConfigDict(extra="forbid")
    rating: int = Field(strict=True, ge=1, le=5)


def browse(db: Session, viewer: int | None, editor: bool, offset: int, limit: int):
    levels = select(Level.id, Level.name, Level.user_id, Level.plan, Level.platforms)
    if editor:
        levels = levels.where(Level.plan.is_not(None))
    page = levels.order_by(Level.id.desc()).offset(offset).limit(limit).cte("page")
    ratings = (
        select(
            LevelRating.level_id,
            func.avg(LevelRating.rating).label("rating"),
            func.count().label("votes"),
            func.max(case((LevelRating.user_id == viewer, LevelRating.rating))).label(
                "my_rating"
            ),
        )
        .join(page, page.c.id == LevelRating.level_id)
        .group_by(LevelRating.level_id)
        .subquery()
    )
    query = (
        select(
            page,
            User.username,
            (page.c.user_id == (viewer or -1)).label("mine"),
            ratings.c.rating,
            func.coalesce(ratings.c.votes, 0).label("votes"),
            ratings.c.my_rating,
        )
        .join(User, User.id == page.c.user_id)
        .outerjoin(ratings, page.c.id == ratings.c.level_id)
        .order_by(page.c.id.desc())
    )
    return db.execute(query).mappings().all()
