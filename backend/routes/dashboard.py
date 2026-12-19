"""Account-wide activity and private plans keyed by the user's local date."""
from datetime import UTC, date, datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict
from sqlalchemy import case, select

from auth import CurrentUser
from database import Db
from models import Commit, DailyReflection, FocusItem, Issue, Milestone, Pursuit
from repository_schemas import Notes, Title
from schemas import Input

router = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard"])


class Activity(BaseModel):
    created_at: datetime
    duration: int


class ActivePursuit(BaseModel):
    id: UUID
    name: str
    active_branch: str
    last_commit: str | None
    last_activity: datetime | None


class WorkItem(BaseModel):
    id: UUID
    pursuit_id: UUID
    title: str


class DueMilestone(WorkItem):
    target_date: date


class OpenIssue(WorkItem):
    severity: str


class Overview(BaseModel):
    activity: list[Activity]
    pursuits: list[ActivePursuit]
    milestones: list[DueMilestone]
    issues: list[OpenIssue]


@router.get("", response_model=Overview)
def overview(user: CurrentUser, db: Db):
    owned = Pursuit.user_id == user.id
    active = (owned, Pursuit.status == "active")
    # Allow for leap years and local time zones. The calendar trims to local days.
    since = datetime.now(UTC) - timedelta(days=368)
    activity = select(Commit.created_at, Commit.duration).join(Pursuit).where(
        owned, Commit.created_at >= since
    )
    latest_id = (select(Commit.id).where(Commit.pursuit_id == Pursuit.id)
                 .order_by(Commit.created_at.desc(), Commit.id.desc())
                 .correlate(Pursuit).limit(1).scalar_subquery())
    pursuits = select(
        Pursuit.id, Pursuit.name, Pursuit.active_branch,
        Commit.title.label("last_commit"), Commit.created_at.label("last_activity"),
    ).outerjoin(Commit, Commit.id == latest_id).where(*active).order_by(
        Commit.created_at.desc().nulls_last(), Pursuit.created_at.desc(), Pursuit.id
    )
    milestones = select(
        Milestone.id, Milestone.pursuit_id, Milestone.title, Milestone.target_date
    ).join(Pursuit).where(
        *active, ~Milestone.completed, Milestone.target_date.is_not(None)
    ).order_by(Milestone.target_date, Milestone.title)
    priority = case({"critical": 0, "high": 1, "medium": 2}, value=Issue.severity, else_=3)
    issues = select(Issue.id, Issue.pursuit_id, Issue.title, Issue.severity).join(Pursuit).where(
        *active, ~Issue.closed
    ).order_by(priority, Issue.created_at.desc(), Issue.id)
    return {
        "activity": db.execute(activity).all(),
        "pursuits": db.execute(pursuits).all(),
        "milestones": db.execute(milestones).all(),
        "issues": db.execute(issues).all(),
    }


class FocusWrite(Input):
    title: Title


class FocusOut(FocusWrite):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    done: bool


class FocusStatus(Input):
    done: bool


class ReflectionWrite(Input):
    body: Notes


class DailyPlan(BaseModel):
    focus: list[FocusOut]
    reflection: str


@router.get("/{day}", response_model=DailyPlan)
def daily_plan(day: date, user: CurrentUser, db: Db):
    focus = db.scalars(select(FocusItem).where(
        FocusItem.user_id == user.id, FocusItem.day == day
    ).order_by(FocusItem.created_at, FocusItem.id)).all()
    reflection = db.get(DailyReflection, (user.id, day))
    return {"focus": focus, "reflection": reflection.body if reflection else ""}


@router.post("/{day}/focus", response_model=FocusOut, status_code=201)
def add_focus(day: date, payload: FocusWrite, user: CurrentUser, db: Db):
    item = FocusItem(user_id=user.id, day=day, title=payload.title)
    db.add(item)
    db.commit()
    return item


def owned_focus(day: date, item_id: UUID, user: CurrentUser, db: Db):
    item = db.scalar(select(FocusItem).where(
        FocusItem.id == item_id, FocusItem.user_id == user.id, FocusItem.day == day
    ))
    if item is None:
        raise HTTPException(404, "Focus item not found")
    return item


OwnedFocus = Annotated[FocusItem, Depends(owned_focus)]


@router.patch("/{day}/focus/{item_id}", response_model=FocusOut)
def update_focus(payload: FocusStatus, item: OwnedFocus, db: Db):
    item.done = payload.done
    db.commit()
    return item


@router.delete("/{day}/focus/{item_id}", status_code=204)
def remove_focus(item: OwnedFocus, db: Db):
    db.delete(item)
    db.commit()
    return Response(status_code=204)


@router.put("/{day}/reflection", response_model=ReflectionWrite)
def save_reflection(day: date, payload: ReflectionWrite, user: CurrentUser, db: Db):
    db.merge(DailyReflection(user_id=user.id, day=day, body=payload.body))
    db.commit()
    return payload
