"""repository

Revision ID: 0003
Revises: 0002
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0003'
down_revision: Union[str, Sequence[str], None] = '0002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('branches',
        sa.Column('name', sa.String(length=64), nullable=False),
        sa.Column('hypothesis', sa.Text(), nullable=False),
        sa.Column('state', sa.String(length=12), nullable=False),
        sa.Column('verdict', sa.String(length=12), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('pursuit_id', 'name')
    )
    op.create_index(op.f('ix_branches_pursuit_id'), 'branches', ['pursuit_id'], unique=False)
    op.create_table('commits',
        sa.Column('hash', sa.String(length=7), nullable=False),
        sa.Column('title', sa.String(length=180), nullable=False),
        sa.Column('duration', sa.Integer(), nullable=False),
        sa.Column('branch', sa.String(length=64), nullable=False),
        sa.Column('milestone_ids', sa.JSON(), nullable=False),
        sa.Column('skills', sa.JSON(), nullable=False),
        sa.Column('notes', sa.Text(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('pursuit_id', 'hash')
    )
    op.create_index(op.f('ix_commits_pursuit_id'), 'commits', ['pursuit_id'], unique=False)
    op.create_table('milestones',
        sa.Column('title', sa.String(length=180), nullable=False),
        sa.Column('target_date', sa.Date(), nullable=True),
        sa.Column('checklist', sa.JSON(), nullable=False),
        sa.Column('completed', sa.Boolean(), nullable=False),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_milestones_pursuit_id'), 'milestones', ['pursuit_id'], unique=False)
    op.create_table('reflections',
        sa.Column('kind', sa.String(length=16), nullable=False),
        sa.Column('body', sa.Text(), nullable=False),
        sa.Column('parent_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['parent_id'], ['reflections.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_reflections_pursuit_id'), 'reflections', ['pursuit_id'], unique=False)
    op.create_table('issues',
        sa.Column('title', sa.String(length=180), nullable=False),
        sa.Column('notes', sa.Text(), nullable=False),
        sa.Column('severity', sa.String(length=12), nullable=False),
        sa.Column('closed', sa.Boolean(), nullable=False),
        sa.Column('milestone_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['milestone_id'], ['milestones.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_issues_pursuit_id'), 'issues', ['pursuit_id'], unique=False)
    op.create_table('releases',
        sa.Column('title', sa.String(length=180), nullable=False),
        sa.Column('tag', sa.String(length=40), nullable=False),
        sa.Column('notes', sa.Text(), nullable=False),
        sa.Column('milestone_id', sa.Uuid(), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pursuit_id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['milestone_id'], ['milestones.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['pursuit_id'], ['pursuits.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('milestone_id'),
        sa.UniqueConstraint('pursuit_id', 'tag')
    )
    op.create_index(op.f('ix_releases_pursuit_id'), 'releases', ['pursuit_id'], unique=False)
    op.add_column('pursuits', sa.Column('readme', sa.Text(), server_default='', nullable=False))
    op.add_column('pursuits', sa.Column('active_branch', sa.String(length=64), server_default='main', nullable=False))


def downgrade() -> None:
    op.drop_column('pursuits', 'active_branch')
    op.drop_column('pursuits', 'readme')
    op.drop_index(op.f('ix_releases_pursuit_id'), table_name='releases')
    op.drop_table('releases')
    op.drop_index(op.f('ix_issues_pursuit_id'), table_name='issues')
    op.drop_table('issues')
    op.drop_index(op.f('ix_reflections_pursuit_id'), table_name='reflections')
    op.drop_table('reflections')
    op.drop_index(op.f('ix_milestones_pursuit_id'), table_name='milestones')
    op.drop_table('milestones')
    op.drop_index(op.f('ix_commits_pursuit_id'), table_name='commits')
    op.drop_table('commits')
    op.drop_index(op.f('ix_branches_pursuit_id'), table_name='branches')
    op.drop_table('branches')
