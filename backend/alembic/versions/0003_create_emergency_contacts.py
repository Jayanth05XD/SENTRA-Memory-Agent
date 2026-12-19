"""create emergency contacts table

Revision ID: 0003_contacts
Revises: 0002_users
"""

import sqlalchemy as sa
from alembic import op

revision = "0003_contacts"
down_revision = "0002_users"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "emergency_contacts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(60), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("telegram_chat_id", sa.String(64), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_emergency_contacts_id", "emergency_contacts", ["id"])
    op.create_index("ix_emergency_contacts_user_id", "emergency_contacts", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_emergency_contacts_user_id", table_name="emergency_contacts")
    op.drop_index("ix_emergency_contacts_id", table_name="emergency_contacts")
    op.drop_table("emergency_contacts")
