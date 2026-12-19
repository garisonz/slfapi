from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from schemas import Input, PursuitResponse, WithSkills

Title = Annotated[str, Field(min_length=1, max_length=180)]
Notes = Annotated[str, Field(max_length=10000)]
Verdict = Literal["adopted", "partial", "abandoned"]


class Entry(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    created_at: datetime


class ReadmeWrite(WithSkills):
    readme: str = Field(max_length=50000)


class BranchWrite(Input):
    name: str = Field(pattern=r"^exp/[a-zA-Z0-9][a-zA-Z0-9._-]*$", max_length=64)
    hypothesis: Notes = ""


class BranchOut(BranchWrite, Entry):
    state: Literal["open", "merged", "archived"]
    verdict: Verdict | None


class Switch(Input):
    name: str = Field(max_length=64)


class Finish(Input):
    state: Literal["merged", "archived"]
    verdict: Verdict


class CommitWrite(WithSkills):
    title: Title
    duration: int = Field(ge=1, le=525600)
    branch: str = Field(default="main", max_length=64)
    milestone_ids: list[UUID] = Field(default_factory=list, max_length=100)
    notes: Notes = ""


class CommitOut(CommitWrite, Entry):
    hash: str


class IssueWrite(Input):
    title: Title
    notes: Notes = ""
    severity: Literal["low", "medium", "high", "critical"] = "medium"
    closed: bool = False
    milestone_id: UUID | None = None


class IssueOut(IssueWrite, Entry):
    pass


class Task(Input):
    text: Title
    done: bool = False


class MilestoneWrite(Input):
    title: Title
    target_date: date | None = None
    checklist: list[Task] = Field(default_factory=list, max_length=100)
    completed: bool = False


class MilestoneOut(MilestoneWrite, Entry):
    pass


class ReleaseWrite(Input):
    title: Title
    tag: str = Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]*$", max_length=40)
    notes: Notes = ""


class ReleaseOut(ReleaseWrite, Entry):
    milestone_id: UUID | None


class TimelineItem(ReleaseOut):
    pursuit_id: UUID
    pursuit_name: str


class ReflectionWrite(Input):
    kind: Literal["note", "idea", "retrospective"] = "note"
    body: str = Field(min_length=1, max_length=10000)
    parent_id: UUID | None = None


class ReflectionOut(ReflectionWrite, Entry):
    pass


class Repository(PursuitResponse):
    readme: str
    active_branch: str
    branches: list[BranchOut]
    commits: list[CommitOut]
    routine_commit_ids: list[UUID]
    issues: list[IssueOut]
    milestones: list[MilestoneOut]
    releases: list[ReleaseOut]
    reflections: list[ReflectionOut]
