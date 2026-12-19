"""Private repository operations. Every lookup starts with an owned pursuit."""
import secrets
from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

import repository_schemas as schema
from auth import CurrentUser
from database import Db
from models import Branch, Commit, Issue, Milestone, Pursuit, Reflection, Release, RoutineCheck
from schemas import PursuitResponse

router = APIRouter(prefix="/api/v1", tags=["repositories"])
repo = APIRouter(prefix="/pursuits/{pursuit_id}")


def get_repository(pursuit_id: UUID, user: CurrentUser, db: Db):
    pursuit = db.scalar(select(Pursuit).where(
        Pursuit.id == pursuit_id, Pursuit.user_id == user.id
    ).with_for_update())
    if pursuit is None:
        raise HTTPException(404, "Pursuit not found")
    return pursuit


Owned = Annotated[Pursuit, Depends(get_repository)]


def find(db, pursuit, model, entry_id):
    entry = db.scalar(select(model).where(model.pursuit_id == pursuit.id, model.id == entry_id))
    if entry is None:
        raise HTTPException(404, "Repository item not found")
    return entry


def rows(db, pursuit, model):
    return db.scalars(select(model).where(model.pursuit_id == pursuit.id)
                      .order_by(model.created_at.desc(), model.id.desc())).all()


def save(db, entry):
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This name or tag is already in use.") from None
    return entry


@repo.get("/repository", response_model=schema.Repository)
def repository(pursuit: Owned, db: Db):
    return {
        **PursuitResponse.model_validate(pursuit).model_dump(),
        "readme": pursuit.readme,
        "active_branch": pursuit.active_branch,
        "branches": rows(db, pursuit, Branch),
        "commits": rows(db, pursuit, Commit),
        "routine_commit_ids": db.scalars(select(RoutineCheck.commit_id).join(Commit)
                                         .where(Commit.pursuit_id == pursuit.id)).all(),
        "issues": rows(db, pursuit, Issue),
        "milestones": rows(db, pursuit, Milestone),
        "releases": rows(db, pursuit, Release),
        "reflections": rows(db, pursuit, Reflection),
    }


@repo.put("/readme", response_model=schema.ReadmeWrite)
def edit_readme(payload: schema.ReadmeWrite, pursuit: Owned, db: Db):
    pursuit.readme = payload.readme
    pursuit.skills = payload.skills
    db.commit()
    return payload


def require_open_branch(db, pursuit, name):
    if name != "main" and not db.scalar(select(Branch.id).where(
        Branch.pursuit_id == pursuit.id, Branch.name == name, Branch.state == "open"
    )):
        raise HTTPException(422, "Choose main or an open experiment.")


@repo.post("/branches", response_model=schema.BranchOut, status_code=201)
def create_branch(payload: schema.BranchWrite, pursuit: Owned, db: Db):
    pursuit.active_branch = payload.name
    return save(db, Branch(pursuit_id=pursuit.id, **payload.model_dump()))


@repo.put("/branch", response_model=schema.Switch)
def switch_branch(payload: schema.Switch, pursuit: Owned, db: Db):
    require_open_branch(db, pursuit, payload.name)
    pursuit.active_branch = payload.name
    db.commit()
    return payload


@repo.post("/branches/{entry_id}/finish", response_model=schema.BranchOut)
def finish_branch(entry_id: UUID, payload: schema.Finish, pursuit: Owned, db: Db):
    branch = find(db, pursuit, Branch, entry_id)
    if branch.state != "open":
        raise HTTPException(409, "This experiment has already ended.")
    if payload.state == "merged" and payload.verdict == "abandoned":
        raise HTTPException(422, "Archive an abandoned experiment instead.")
    branch.state, branch.verdict = payload.state, payload.verdict
    if pursuit.active_branch == branch.name:
        pursuit.active_branch = "main"
    return save(db, branch)


def commit_fields(db, pursuit, payload, existing=None):
    if not existing or payload.branch != existing.branch:
        require_open_branch(db, pursuit, payload.branch)
    ids = set(payload.milestone_ids)
    if ids:
        found = db.scalars(select(Milestone.id).where(
            Milestone.pursuit_id == pursuit.id, Milestone.id.in_(ids)
        ))
        if set(found) != ids:
            raise HTTPException(404, "Milestone not found")
    fields = payload.model_dump(mode="json")
    fields["milestone_ids"] = list(dict.fromkeys(fields["milestone_ids"]))
    return fields


@repo.get("/commits", response_model=list[schema.CommitOut])
def list_commits(pursuit: Owned, db: Db):
    return rows(db, pursuit, Commit)


@repo.get("/commits/{entry_id}", response_model=schema.CommitOut)
def read_commit(entry_id: UUID, pursuit: Owned, db: Db):
    return find(db, pursuit, Commit, entry_id)


def new_commit(db, pursuit, payload: schema.CommitWrite):
    fields = commit_fields(db, pursuit, payload)
    short_hash = secrets.token_hex(4)[:7]
    while db.scalar(select(Commit.id).where(Commit.pursuit_id == pursuit.id, Commit.hash == short_hash)):
        short_hash = secrets.token_hex(4)[:7]
    return Commit(pursuit_id=pursuit.id, hash=short_hash, **fields)


@repo.post("/commits", response_model=schema.CommitOut, status_code=201)
def create_commit(payload: schema.CommitWrite, pursuit: Owned, db: Db):
    return save(db, new_commit(db, pursuit, payload))


@repo.put("/commits/{entry_id}", response_model=schema.CommitOut)
def edit_commit(entry_id: UUID, payload: schema.CommitWrite, pursuit: Owned, db: Db):
    entry = find(db, pursuit, Commit, entry_id)
    for field, value in commit_fields(db, pursuit, payload, entry).items():
        setattr(entry, field, value)
    return save(db, entry)


@repo.delete("/commits/{entry_id}", status_code=204)
def delete_commit(entry_id: UUID, pursuit: Owned, db: Db):
    entry = find(db, pursuit, Commit, entry_id)
    db.execute(delete(RoutineCheck).where(RoutineCheck.commit_id == entry.id))
    db.delete(entry)
    db.commit()
    return Response(status_code=204)


def write_issue(db, pursuit, payload, issue):
    if payload.milestone_id:
        find(db, pursuit, Milestone, payload.milestone_id)
    for key, value in payload.model_dump().items():
        setattr(issue, key, value)
    return save(db, issue)


@repo.post("/issues", response_model=schema.IssueOut, status_code=201)
def create_issue(payload: schema.IssueWrite, pursuit: Owned, db: Db):
    return write_issue(db, pursuit, payload, Issue(pursuit_id=pursuit.id))


@repo.put("/issues/{entry_id}", response_model=schema.IssueOut)
def edit_issue(entry_id: UUID, payload: schema.IssueWrite, pursuit: Owned, db: Db):
    return write_issue(db, pursuit, payload, find(db, pursuit, Issue, entry_id))


def write_milestone(db, payload, milestone):
    milestone.title = payload.title
    milestone.target_date = payload.target_date
    milestone.checklist = [task.model_dump() for task in payload.checklist]
    completed = all(task.done for task in payload.checklist) if payload.checklist else payload.completed
    if completed and not milestone.completed:
        milestone.completed_at = datetime.now(UTC)
    elif not completed:
        milestone.completed_at = None
    milestone.completed = completed
    return save(db, milestone)


@repo.post("/milestones", response_model=schema.MilestoneOut, status_code=201)
def create_milestone(payload: schema.MilestoneWrite, pursuit: Owned, db: Db):
    return write_milestone(db, payload, Milestone(pursuit_id=pursuit.id))


@repo.put("/milestones/{entry_id}", response_model=schema.MilestoneOut)
def edit_milestone(entry_id: UUID, payload: schema.MilestoneWrite, pursuit: Owned, db: Db):
    milestone = find(db, pursuit, Milestone, entry_id)
    if db.scalar(select(Release.id).where(Release.milestone_id == milestone.id)):
        raise HTTPException(409, "Released milestones are complete.")
    return write_milestone(db, payload, milestone)


@repo.post("/milestones/{entry_id}/release", response_model=schema.ReleaseOut, status_code=201)
def promote(entry_id: UUID, pursuit: Owned, db: Db):
    milestone = find(db, pursuit, Milestone, entry_id)
    if not milestone.completed:
        raise HTTPException(409, "Complete this milestone first.")
    releases = rows(db, pursuit, Release)
    if any(r.milestone_id == entry_id for r in releases):
        raise HTTPException(409, "This milestone already has a release.")
    tags = {r.tag for r in releases}
    version = 1
    while f"v{version}.0" in tags:
        version += 1
    return save(db, Release(pursuit_id=pursuit.id, milestone_id=entry_id,
                            title=milestone.title, tag=f"v{version}.0", notes=""))


@repo.post("/releases", response_model=schema.ReleaseOut, status_code=201)
def create_release(payload: schema.ReleaseWrite, pursuit: Owned, db: Db):
    return save(db, Release(pursuit_id=pursuit.id, **payload.model_dump()))


@router.get("/releases", response_model=list[schema.TimelineItem])
def timeline(user: CurrentUser, db: Db):
    results = db.execute(select(Release, Pursuit.name).join(Pursuit)
                         .where(Pursuit.user_id == user.id)
                         .order_by(Release.created_at.desc(), Release.id.desc()))
    return [
        {**schema.ReleaseOut.model_validate(item).model_dump(),
         "pursuit_id": item.pursuit_id, "pursuit_name": name}
        for item, name in results
    ]


@repo.post("/reflections", response_model=schema.ReflectionOut, status_code=201)
def create_reflection(payload: schema.ReflectionWrite, pursuit: Owned, db: Db):
    if payload.parent_id:
        find(db, pursuit, Reflection, payload.parent_id)
    return save(db, Reflection(pursuit_id=pursuit.id, **payload.model_dump()))


router.include_router(repo)
