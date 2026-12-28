from __future__ import annotations

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

metadata = MetaData()

app_meta = Table(
    "app_meta",
    metadata,
    Column("key", String(64), primary_key=True),
    Column("value", String(255), nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500), nullable=True),
    Column("industry", String(120), nullable=True),
    Column("notes", Text, nullable=True),
    Column("created_at", String(32), nullable=False),
    Column("updated_at", String(32), nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(200), nullable=False),
    Column("email", String(255), nullable=True),
    Column("phone", String(64), nullable=True),
    Column("job_title", String(120), nullable=True),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=True,
    ),
    Column("status", String(20), nullable=False, server_default="lead"),
    Column("created_at", String(32), nullable=False),
    Column("updated_at", String(32), nullable=False),
    CheckConstraint(
        "status IN ('lead', 'qualified', 'customer')",
        name="ck_contacts_status",
    ),
)

Index("ix_contacts_organization_id", contacts.c.organization_id)
Index("ix_contacts_status", contacts.c.status)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    ),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="SET NULL"),
        nullable=True,
    ),
    Column("stage", String(20), nullable=False, server_default="New"),
    Column("value", Integer, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False, server_default="10"),
    Column("close_date", String(10), nullable=True),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("created_at", String(32), nullable=False),
    Column("updated_at", String(32), nullable=False),
    CheckConstraint(
        "stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')",
        name="ck_deals_stage",
    ),
    CheckConstraint("value >= 0", name="ck_deals_value_non_negative"),
    CheckConstraint(
        "probability >= 0 AND probability <= 100",
        name="ck_deals_probability_range",
    ),
)

Index("ix_deals_organization_id", deals.c.organization_id)
Index("ix_deals_contact_id", deals.c.contact_id)
Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
Index("ix_deals_close_date", deals.c.close_date)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("type", String(20), nullable=False),
    Column(
        "contact_id",
        Integer,
        ForeignKey("contacts.id", ondelete="CASCADE"),
        nullable=True,
    ),
    Column(
        "deal_id",
        Integer,
        ForeignKey("deals.id", ondelete="CASCADE"),
        nullable=True,
    ),
    Column("description", Text, nullable=False),
    Column("occurred_at", String(32), nullable=False),
    Column("follow_up_date", String(10), nullable=True),
    Column("follow_up_done", Boolean, nullable=False, server_default="0"),
    Column("is_system", Boolean, nullable=False, server_default="0"),
    Column("created_at", String(32), nullable=False),
    Column("updated_at", String(32), nullable=False),
    CheckConstraint(
        "type IN ('note', 'call', 'email', 'stage_change')",
        name="ck_activities_type",
    ),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL) OR "
        "(contact_id IS NULL AND deal_id IS NOT NULL)",
        name="ck_activities_single_owner",
    ),
)

Index("ix_activities_contact_id", activities.c.contact_id)
Index("ix_activities_deal_id", activities.c.deal_id)
Index("ix_activities_occurred_at", activities.c.occurred_at)
Index(
    "ix_activities_follow_up",
    activities.c.follow_up_done,
    activities.c.follow_up_date,
)
