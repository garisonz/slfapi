"""Pursuit schedules and daily check-ins, with optional linked commits."""
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Annotated
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, select

from auth import CurrentUser
from database import Db
from models import Commit, Pursuit, Routine, RoutineCheck
from repository_schemas import CommitWrite, Entry, Title
from routes.repository import Owned, find, new_commit, save
from schemas import Input, WithSkills

router = APIRouter(prefix="/api/v1", tags=["routines"])
repo = APIRouter(prefix="/pursuits/{pursuit_id}/routines")


class Schedule(WithSkills):
    title: Title
    weekly_target: int | None = Field(default=None, ge=1, le=7)
    rest_days: list[Annotated[int, Field(ge=0, le=6)]] = Field(default_factory=list, max_length=6)
    duration: int | None = Field(default=None, ge=1, le=1440)

    @model_validator(mode="after")
    def check_days(self):
        if len(self.rest_days) != len(set(self.rest_days)):
            raise ValueError("Choose each rest day once.")
        if self.weekly_target and self.weekly_target > 7 - len(self.rest_days):
            raise ValueError("Weekly target exceeds the available days.")
        if not self.duration and self.skills:
            raise ValueError("Skills require a timed commit.")
        return self


class RoutineOut(Schedule, Entry):
    pursuit_id: UUID
    paused: bool


class Status(Input):
    paused: bool


class Check(BaseModel):
    id: UUID
    day: date
    commit_hash: str | None


class RoutineRow(RoutineOut):
    pursuit_name: str
    pursuit_status: str
    active_branch: str
    checks: list[Check]


class Board(BaseModel):
    today: date
    week_start: date
    routines: list[RoutineRow]


def local_now(timezone: str):
    try:
        return datetime.now(ZoneInfo(timezone))
    except (ValueError, ZoneInfoNotFoundError):
        raise HTTPException(422, "Unknown time zone.") from None


@router.get("/routines", response_model=Board)
def board(user: CurrentUser, db: Db, timezone: str = "UTC", pursuit_id: UUID | None = None):
    today = local_now(timezone).date()
    start = today - timedelta(days=today.weekday())
    scope = [Pursuit.user_id == user.id]
    if pursuit_id:
        scope.append(Pursuit.id == pursuit_id)
    rows = db.execute(select(Routine, Pursuit.name, Pursuit.status, Pursuit.active_branch)
                      .join(Pursuit).where(*scope)
                      .order_by(Routine.paused, Pursuit.name, Routine.title, Routine.id))
    history = db.execute(select(RoutineCheck, Commit.hash)
                         .join(Routine, Routine.id == RoutineCheck.routine_id)
                         .join(Pursuit, Pursuit.id == Routine.pursuit_id)
                         .outerjoin(Commit, Commit.id == RoutineCheck.commit_id)
                         .where(*scope, RoutineCheck.day.between(start - timedelta(weeks=4), today))
                         .order_by(RoutineCheck.day.desc()))
    checks = defaultdict(list)
    for item, short_hash in history:
        checks[item.routine_id].append(Check(id=item.id, day=item.day, commit_hash=short_hash))
    return Board(today=today, week_start=start, routines=[
        RoutineRow(**RoutineOut.model_validate(routine).model_dump(), pursuit_name=name,
                   pursuit_status=status, active_branch=branch, checks=checks[routine.id])
        for routine, name, status, branch in rows
    ])


@repo.post("", response_model=RoutineOut, status_code=201)
def create(payload: Schedule, pursuit: Owned, db: Db):
    return save(db, Routine(pursuit_id=pursuit.id, **payload.model_dump()))


@repo.put("/{routine_id}", response_model=RoutineOut)
def edit(routine_id: UUID, payload: Schedule, pursuit: Owned, db: Db):
    routine = find(db, pursuit, Routine, routine_id)
    for key, value in payload.model_dump().items():
        setattr(routine, key, value)
    return save(db, routine)


@repo.put("/{routine_id}/status", response_model=RoutineOut)
def pause(routine_id: UUID, payload: Status, pursuit: Owned, db: Db):
    routine = find(db, pursuit, Routine, routine_id)
    routine.paused = payload.paused
    return save(db, routine)


@repo.delete("/{routine_id}", status_code=204)
def remove(routine_id: UUID, pursuit: Owned, db: Db):
    routine = find(db, pursuit, Routine, routine_id)
    # Removing a schedule keeps completed work in the repository.
    db.execute(delete(RoutineCheck).where(RoutineCheck.routine_id == routine.id))
    db.delete(routine)
    db.commit()
    return Response(status_code=204)


@repo.put("/{routine_id}/checks/{day}", response_model=Check)
def check_in(routine_id: UUID, day: date, pursuit: Owned, db: Db, timezone: str = "UTC"):
    routine = find(db, pursuit, Routine, routine_id)
    now = local_now(timezone)
    if day != now.date():
        raise HTTPException(409, "The date has changed. Refresh your routines.")
    # Owned locks the pursuit until commit. Repeating the same check-in is a no-op.
    existing = db.execute(select(RoutineCheck.id, RoutineCheck.day, Commit.hash.label("commit_hash"))
                          .outerjoin(Commit).where(RoutineCheck.routine_id == routine.id,
                                                   RoutineCheck.day == day)).first()
    if existing:
        return existing
    if routine.paused or pursuit.status != "active":
        raise HTTPException(409, "Resume the routine and its pursuit before checking in.")
    if day.weekday() in routine.rest_days:
        raise HTTPException(409, "Today is a planned rest day.")
    item = RoutineCheck(routine_id=routine.id, day=day)
    short_hash = None
    if routine.duration:
        commit = new_commit(db, pursuit, CommitWrite(
            title=routine.title, duration=routine.duration, branch=pursuit.active_branch, skills=routine.skills
        ))
        commit.created_at = now.astimezone(UTC)
        db.add(commit)
        db.flush()
        item.commit_id = commit.id
        short_hash = commit.hash
    db.add(item)
    db.commit()
    return Check(id=item.id, day=day, commit_hash=short_hash)


@repo.delete("/{routine_id}/checks/{check_id}", status_code=204)
def undo(routine_id: UUID, check_id: UUID, pursuit: Owned, db: Db):
    routine = find(db, pursuit, Routine, routine_id)
    item = db.scalar(select(RoutineCheck).where(
        RoutineCheck.routine_id == routine.id, RoutineCheck.id == check_id
    ))
    if item is None:
        raise HTTPException(404, "Check-in not found")
    commit = find(db, pursuit, Commit, item.commit_id) if item.commit_id else None
    db.delete(item)
    if commit:
        db.flush()
        db.delete(commit)
    db.commit()
    return Response(status_code=204)


router.include_router(repo)
