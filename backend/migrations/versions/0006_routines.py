"""Pursuit routines and one check-in per local day."""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "routines",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("pursuit_id", sa.Uuid(), sa.ForeignKey("pursuits.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("title", sa.String(180), nullable=False),
        sa.Column("weekly_target", sa.Integer()),
        sa.Column("rest_days", sa.JSON(), nullable=False),
        sa.Column("duration", sa.Integer()),
        sa.Column("skills", sa.JSON(), nullable=False),
        sa.Column("paused", sa.Boolean(), nullable=False),
    )
    op.create_index("ix_routines_pursuit_id", "routines", ["pursuit_id"])
    op.create_table(
        "routine_checks",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("routine_id", sa.Uuid(), sa.ForeignKey("routines.id", ondelete="CASCADE"), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("commit_id", sa.Uuid(), sa.ForeignKey("commits.id", ondelete="CASCADE"), unique=True),
        sa.UniqueConstraint("routine_id", "day"),
    )


def downgrade() -> None:
    op.drop_table("routine_checks")
    op.drop_table("routines")
