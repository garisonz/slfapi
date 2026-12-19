from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    # Store only a SHA-256 digest of the random bearer token.
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Pursuit(Base):
    __tablename__ = "pursuits"
    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'archived')", name="ck_pursuits_status"
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    objective: Mapped[str] = mapped_column(String(2000))
    status: Mapped[str] = mapped_column(String(16))
    skills: Mapped[list[str]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    readme: Mapped[str] = mapped_column(Text, server_default="")
    active_branch: Mapped[str] = mapped_column(String(64), server_default="main")


class RepositoryEntry:
    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    pursuit_id: Mapped[UUID] = mapped_column(ForeignKey("pursuits.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Branch(RepositoryEntry, Base):
    __tablename__ = "branches"
    __table_args__ = (UniqueConstraint("pursuit_id", "name"),)

    name: Mapped[str] = mapped_column(String(64))
    hypothesis: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(String(12), default="open")
    verdict: Mapped[str | None] = mapped_column(String(12))


class Milestone(RepositoryEntry, Base):
    __tablename__ = "milestones"

    title: Mapped[str] = mapped_column(String(180))
    target_date: Mapped[date | None]
    checklist: Mapped[list[dict]] = mapped_column(JSON)
    completed: Mapped[bool]


class Commit(RepositoryEntry, Base):
    __tablename__ = "commits"
    __table_args__ = (UniqueConstraint("pursuit_id", "hash"),)

    hash: Mapped[str] = mapped_column(String(7))
    title: Mapped[str] = mapped_column(String(180))
    duration: Mapped[int]
    branch: Mapped[str] = mapped_column(String(64))
    milestone_ids: Mapped[list[str]] = mapped_column(JSON)
    skills: Mapped[list[str]] = mapped_column(JSON)
    notes: Mapped[str] = mapped_column(Text)


class Issue(RepositoryEntry, Base):
    __tablename__ = "issues"

    title: Mapped[str] = mapped_column(String(180))
    notes: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(12))
    closed: Mapped[bool]
    milestone_id: Mapped[UUID | None] = mapped_column(ForeignKey("milestones.id", ondelete="SET NULL"))


class Release(RepositoryEntry, Base):
    __tablename__ = "releases"
    __table_args__ = (UniqueConstraint("pursuit_id", "tag"),)

    title: Mapped[str] = mapped_column(String(180))
    tag: Mapped[str] = mapped_column(String(40))
    notes: Mapped[str] = mapped_column(Text)
    milestone_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("milestones.id", ondelete="SET NULL"), unique=True
    )


class Reflection(RepositoryEntry, Base):
    __tablename__ = "reflections"

    kind: Mapped[str] = mapped_column(String(16))
    body: Mapped[str] = mapped_column(Text)
    parent_id: Mapped[UUID | None] = mapped_column(ForeignKey("reflections.id", ondelete="CASCADE"))
