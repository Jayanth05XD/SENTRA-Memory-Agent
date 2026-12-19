"""associate alerts with users

Revision ID: 0004_alert_user
Revises: 0003_contacts
"""

import sqlalchemy as sa
from alembic import op

revision = "0004_alert_user"
down_revision = "0003_contacts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("alerts") as batch_op:
        batch_op.add_column(
            sa.Column("user_id", sa.Integer(), nullable=True)
        )
        batch_op.create_foreign_key(
            "fk_alerts_user_id_users",
            "users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )

    op.create_index(
        "ix_alerts_user_id",
        "alerts",
        ["user_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_alerts_user_id", table_name="alerts")

    with op.batch_alter_table("alerts") as batch_op:
        batch_op.drop_constraint(
            "fk_alerts_user_id_users",
            type_="foreignkey",
        )
        batch_op.drop_column("user_id")
