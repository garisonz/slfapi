"""Private analytics for the signed-in user's pursuits."""
from datetime import date, datetime
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from auth import CurrentUser
from database import Db
from insights import Activity, Completion, JournalEntry, Milestones, Report, Window
from models import Branch, Commit, DailyReflection, Milestone, Pursuit, Reflection

router = APIRouter(prefix="/api/v1/insights", tags=["insights"])


def local_today(zone: ZoneInfo) -> date:
    return datetime.now(zone).date()


def milestone_stats(db, scope, window):
    rows = db.execute(select(
        Milestone.id, Milestone.pursuit_id, Milestone.title, Milestone.created_at,
        Milestone.completed, Milestone.completed_at,
    ).join(Pursuit).where(*scope).order_by(Milestone.completed_at.desc(), Milestone.id))
    result = Milestones([], 0, 0, 0)
    for row in rows:
        if not row.completed:
            result.open_count += 1
        elif row.completed_at is None:
            result.undated_count += 1
        else:
            day = window.day(row.completed_at)
            if window.start <= day <= window.today:
                elapsed = (day - window.day(row.created_at)).days
                result.finished.append(Completion(row.id, row.pursuit_id, row.title, day, elapsed))
            elif window.previous_start <= day < window.start:
                result.previous_count += 1
    return result


def journal(db, scope, window, user_id, include_daily):
    rows = db.execute(select(
        Reflection.id, Reflection.pursuit_id, Reflection.created_at, Reflection.kind,
        Reflection.body, Reflection.parent_id,
    ).join(Pursuit).where(
        *scope, Reflection.created_at >= window.midnight(window.start), Reflection.created_at < window.until
    ).order_by(Reflection.created_at.desc(), Reflection.id))
    entries = [
        JournalEntry(str(r.id), r.pursuit_id, window.day(r.created_at),
                     "reply" if r.parent_id else r.kind, r.body)
        for r in rows
    ]
    if include_daily:
        daily = db.execute(select(DailyReflection.day, DailyReflection.body).where(
            DailyReflection.user_id == user_id, DailyReflection.day.between(window.start, window.today),
            DailyReflection.body != "",
        ))
        entries.extend(JournalEntry(r.day.isoformat(), None, r.day, "daily", r.body) for r in daily)
    return sorted(entries, key=lambda entry: entry.day, reverse=True)


@router.get("", response_model=Report)
def insights(user: CurrentUser, db: Db, days: int = 28, timezone: str = "UTC", pursuit_id: UUID | None = None):
    if days not in (7, 28, 84, 364):
        raise HTTPException(422, "Choose 7, 28, 84 or 364 days.")
    try:
        zone = ZoneInfo(timezone)
    except (ValueError, ZoneInfoNotFoundError):
        raise HTTPException(422, "Unknown time zone.") from None
    window = Window(local_today(zone), days, zone)
    scope = [Pursuit.user_id == user.id]
    if pursuit_id:
        scope.append(Pursuit.id == pursuit_id)
    pursuits = db.execute(select(
        Pursuit.id, Pursuit.name, Pursuit.status, func.max(Commit.created_at).label("last_active")
    ).outerjoin(Commit).where(*scope).group_by(Pursuit.id, Pursuit.name, Pursuit.status)).all()
    if pursuit_id and not pursuits:
        raise HTTPException(404, "Pursuit not found")

    commits = db.execute(select(
        Commit.pursuit_id, Commit.created_at, Commit.duration, Commit.skills, Commit.branch
    ).join(Pursuit).where(
        *scope, Commit.created_at >= window.midnight(window.previous_start), Commit.created_at < window.until
    ).order_by(Commit.created_at.desc(), Commit.id))
    activity = Activity(window, commits)
    branches = db.scalars(select(Branch).join(Pursuit).where(*scope).order_by(Branch.created_at.desc())).all()
    return activity.report(
        pursuits, branches, milestone_stats(db, scope, window),
        journal(db, scope, window, user.id, pursuit_id is None),
    )
