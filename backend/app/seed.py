from __future__ import annotations

import argparse
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import Engine, delete, insert

from app.db import get_engine
from app.schema import activities, app_meta, contacts, deals, metadata, organizations
from app.services.common import utc_now_iso


def _shift_months(base: date, delta_months: int, day: int) -> date:
    """Return a valid date shifted by delta_months from base, clamped to month length."""
    year = base.year + (base.month - 1 + delta_months) // 12
    month = (base.month - 1 + delta_months) % 12 + 1
    if month == 12:
        next_month_first = date(year + 1, 1, 1)
    else:
        next_month_first = date(year, month + 1, 1)
    last_day = (next_month_first - timedelta(days=1)).day
    return date(year, month, min(day, last_day))


def _iso_at(d: date, hour: int = 10, minute: int = 30) -> str:
    return (
        datetime.combine(d, time(hour, minute), tzinfo=timezone.utc)
        .replace(microsecond=0)
        .isoformat()
    )


def seed_database(
    engine: Engine | None = None,
    *,
    reset: bool = False,
    today: date | None = None,
) -> dict[str, int]:
    target = engine or get_engine()
    metadata.create_all(target)
    ref_today = today or date.today()
    now_iso = utc_now_iso()

    with target.begin() as conn:
        if reset:
            conn.execute(delete(activities))
            conn.execute(delete(deals))
            conn.execute(delete(contacts))
            conn.execute(delete(organizations))
            conn.execute(delete(app_meta))

        # 10 Organizations across varied industries
        org_rows = [
            {
                "name": "Northwind Freight",
                "website": "https://northwindfreight.example.com",
                "industry": "Logistics",
                "notes": "Regional fleet operator expanding across Midwest hubs.",
            },
            {
                "name": "Meridian Health",
                "website": "https://meridianhealth.example.com",
                "industry": "Healthcare",
                "notes": "Multi-clinic outpatient network evaluating billing modernization.",
            },
            {
                "name": "Harborview Retail",
                "website": "https://harborviewretail.example.com",
                "industry": "Retail",
                "notes": "22 coastal retail stores planning Q1 point-of-sale updates.",
            },
            {
                "name": "Granite Builders",
                "website": "https://granitebuilders.example.com",
                "industry": "Construction",
                "notes": "Commercial general contractor focused on municipal projects.",
            },
            {
                "name": "Cobalt Logistics",
                "website": "https://cobaltlogistics.example.com",
                "industry": "Supply Chain",
                "notes": "Existing dispatch customer with warehouse automation plans.",
            },
            {
                "name": "Alder Medical",
                "website": "https://aldermedical.example.com",
                "industry": "Healthcare",
                "notes": "Specialty group using our patient intake portal.",
            },
            {
                "name": "Sunbelt Energy",
                "website": "https://sunbeltenergy.example.com",
                "industry": "Energy",
                "notes": "Commercial solar developer managing 14 regional sites.",
            },
            {
                "name": "Crestline FinTech",
                "website": "https://crestlinefintech.example.com",
                "industry": "FinTech",
                "notes": "Treasury software firm requiring SOC 2 alignment.",
            },
            {
                "name": "Bayview Hospitality",
                "website": "https://bayviewhospitality.example.com",
                "industry": "Hospitality",
                "notes": "Boutique hotel group consolidating reservation systems.",
            },
            {
                "name": "Redstone Manufacturing",
                "website": "https://redstonemfg.example.com",
                "industry": "Manufacturing",
                "notes": "Precision components supplier with three Midwest plants.",
            },
        ]

        org_ids: dict[str, int] = {}
        for row in org_rows:
            res = conn.execute(
                insert(organizations).values(
                    **row, created_at=now_iso, updated_at=now_iso
                )
            )
            org_ids[row["name"]] = int(res.inserted_primary_key[0])

        # 25 Contacts (including 3 unassigned independent contacts)
        contact_specs = [
            # Northwind Freight (3)
            ("Maya Patel", "maya.patel@northwindfreight.example.com", "555-0101", "VP Operations", "Northwind Freight", "customer"),
            ("Trevor Hale", "trevor.hale@northwindfreight.example.com", "555-0102", "Fleet Director", "Northwind Freight", "qualified"),
            ("Elena Gomez", "elena.gomez@northwindfreight.example.com", "555-0103", "IT Manager", "Northwind Freight", "lead"),
            # Meridian Health (3)
            ("Dr. Claire Bennett", "c.bennett@meridianhealth.example.com", "555-0104", "Chief Medical Officer", "Meridian Health", "qualified"),
            ("David Okafor", "d.okafor@meridianhealth.example.com", "555-0105", "Revenue Cycle Lead", "Meridian Health", "customer"),
            ("Nina Alvarez", "n.alvarez@meridianhealth.example.com", "555-0106", "Compliance Analyst", "Meridian Health", "lead"),
            # Harborview Retail (2)
            ("Samir Shah", "samir@harborviewretail.example.com", "555-0107", "Head of Store Ops", "Harborview Retail", "qualified"),
            ("Lauren Brooks", "lauren@harborviewretail.example.com", "555-0108", "Procurement Specialist", "Harborview Retail", "lead"),
            # Granite Builders (2)
            ("Owen Gallagher", "owen@granitebuilders.example.com", "555-0109", "Managing Partner", "Granite Builders", "lead"),
            ("Priya Nair", "priya@granitebuilders.example.com", "555-0110", "Estimator Lead", "Granite Builders", "qualified"),
            # Cobalt Logistics (2)
            ("Marcus Reed", "marcus@cobaltlogistics.example.com", "555-0111", "COO", "Cobalt Logistics", "customer"),
            ("Hannah Cho", "hannah@cobaltlogistics.example.com", "555-0112", "Automation Lead", "Cobalt Logistics", "qualified"),
            # Alder Medical (2)
            ("Rachel Kim", "rachel@aldermedical.example.com", "555-0113", "Practice Director", "Alder Medical", "customer"),
            ("Victor Mensah", "victor@aldermedical.example.com", "555-0114", "Systems Admin", "Alder Medical", "qualified"),
            # Sunbelt Energy (2)
            ("Lucas Meyer", "lucas@sunbeltenergy.example.com", "555-0115", "Director of Grid Ops", "Sunbelt Energy", "qualified"),
            ("Keiko Tanaka", "keiko@sunbeltenergy.example.com", "555-0116", "Finance Controller", "Sunbelt Energy", "customer"),
            # Crestline FinTech (2)
            ("Jordan Ellis", "jordan@crestlinefintech.example.com", "555-0117", "VP Engineering", "Crestline FinTech", "qualified"),
            ("Sofia Rossi", "sofia@crestlinefintech.example.com", "555-0118", "Security Lead", "Crestline FinTech", "lead"),
            # Bayview Hospitality (2)
            ("Noah Lindqvist", "noah@bayviewhospitality.example.com", "555-0119", "Regional GM", "Bayview Hospitality", "qualified"),
            ("Amara Boateng", "amara@bayviewhospitality.example.com", "555-0120", "Revenue Manager", "Bayview Hospitality", "lead"),
            # Redstone Manufacturing (2)
            ("Gavin Foster", "gavin@redstonemfg.example.com", "555-0121", "Plant Director", "Redstone Manufacturing", "customer"),
            ("Tessa Morgan", "tessa@redstonemfg.example.com", "555-0122", "Supply Chain Manager", "Redstone Manufacturing", "qualified"),
            # Unassigned independent contacts (3)
            ("Arthur Pendelton", "arthur.pendelton@independent.example.com", "555-0123", "Advisory Consultant", None, "lead"),
            ("Camila Duarte", "camila.duarte@independent.example.com", "555-0124", "Fractional CFO", None, "qualified"),
            ("Benny Morales", "benny.morales@independent.example.com", "555-0125", "Independent Broker", None, "lead"),
        ]

        contact_ids: dict[str, int] = {}
        for name, email, phone, title, org_name, status in contact_specs:
            res = conn.execute(
                insert(contacts).values(
                    name=name,
                    email=email,
                    phone=phone,
                    job_title=title,
                    organization_id=org_ids[org_name] if org_name else None,
                    status=status,
                    created_at=now_iso,
                    updated_at=now_iso,
                )
            )
            contact_ids[name] = int(res.inserted_primary_key[0])

        # 25 Deals across all 6 stages
        # 14 open (incl. 3 late deals and 1 due today), 8 won across 12 months, 3 lost
        deal_specs = [
            # New (4) — POS Hardware Refresh is late
            ("Fleet Sensor Rollout", "Northwind Freight", "Trevor Hale", "New", 18000, 10, ref_today + timedelta(days=48), 0),
            ("Annual Compliance Audit", "Meridian Health", "Nina Alvarez", "New", 12500, 10, ref_today + timedelta(days=62), 1),
            ("POS Hardware Refresh", "Harborview Retail", "Samir Shah", "New", 24000, 10, ref_today - timedelta(days=11), 2),
            ("ERP Discovery Workshop", "Granite Builders", "Owen Gallagher", "New", 9500, 10, ref_today + timedelta(days=30), 3),
            # Qualified (4) — Solar Grid Telemetry is late
            ("Warehouse Automation Ph. 2", "Cobalt Logistics", "Hannah Cho", "Qualified", 42000, 25, ref_today + timedelta(days=53), 0),
            ("Clinic Scheduling Suite", "Alder Medical", "Victor Mensah", "Qualified", 19000, 25, ref_today + timedelta(days=21), 1),
            ("Solar Grid Telemetry", "Sunbelt Energy", "Lucas Meyer", "Qualified", 31000, 25, ref_today - timedelta(days=19), 2),
            ("Campus Access Renewal", "Granite Builders", "Priya Nair", "Qualified", 14000, 25, ref_today + timedelta(days=73), 3),
            # Proposal (3) — Hotel Booking Consolidation is late
            ("Treasury Reporting Platform", "Crestline FinTech", "Jordan Ellis", "Proposal", 58000, 50, ref_today + timedelta(days=24), 0),
            ("Hotel Booking Consolidation", "Bayview Hospitality", "Noah Lindqvist", "Proposal", 28000, 50, ref_today - timedelta(days=8), 1),
            ("Regional Supply Portal", "Redstone Manufacturing", "Tessa Morgan", "Proposal", 36000, 50, ref_today + timedelta(days=38), 2),
            # Negotiation (3) — Enterprise Licensing is due TODAY (non-late boundary), Ad Yield has manual probability 80%
            ("Enterprise Licensing", "Northwind Freight", "Maya Patel", "Negotiation", 64000, 75, ref_today, 0),
            ("Multi-Site Billing Upgrade", "Meridian Health", "David Okafor", "Negotiation", 48000, 75, ref_today + timedelta(days=12), 1),
            ("Treasury API Add-On", "Crestline FinTech", "Sofia Rossi", "Negotiation", 22000, 80, ref_today + timedelta(days=17), 2),
            # Won (8) distributed across the rolling last 12 months
            ("Dispatch Core License", "Cobalt Logistics", "Marcus Reed", "Won", 38000, 100, ref_today - timedelta(days=10) if ref_today.day > 10 else ref_today, 0),
            ("Patient Intake Portal", "Alder Medical", "Rachel Kim", "Won", 29500, 100, _shift_months(ref_today, -1, 18), 1),
            ("Inventory Sync Rollout", "Redstone Manufacturing", "Gavin Foster", "Won", 44000, 100, _shift_months(ref_today, -2, 9), 2),
            ("Outpatient Analytics Pack", "Meridian Health", "David Okafor", "Won", 21000, 100, _shift_months(ref_today, -4, 14), 3),
            ("Energy Meter Cloud", "Sunbelt Energy", "Keiko Tanaka", "Won", 52000, 100, _shift_months(ref_today, -5, 15), 4),
            ("Dock Scheduling Module", "Northwind Freight", "Maya Patel", "Won", 33500, 100, _shift_months(ref_today, -7, 20), 5),
            ("Store Signage Integration", "Harborview Retail", "Lauren Brooks", "Won", 41000, 100, _shift_months(ref_today, -8, 11), 6),
            ("Safety Inspection Mobile", "Granite Builders", "Owen Gallagher", "Won", 19000, 100, _shift_months(ref_today, -10, 16), 7),
            # Lost (3) within last 12 months
            ("Legacy ERP Replacement", "Redstone Manufacturing", "Gavin Foster", "Lost", 54000, 0, _shift_months(ref_today, -1, 4), 0),
            ("Group Wi-Fi Modernization", "Bayview Hospitality", "Amara Boateng", "Lost", 15500, 0, _shift_months(ref_today, -3, 12), 1),
            ("Fleet Fuel Card Sync", "Northwind Freight", "Elena Gomez", "Lost", 12000, 0, _shift_months(ref_today, -6, 20), 2),
        ]

        deal_ids: dict[str, int] = {}
        for name, org_name, contact_name, stage, value, prob, close_d, pos in deal_specs:
            res = conn.execute(
                insert(deals).values(
                    name=name,
                    organization_id=org_ids[org_name],
                    contact_id=contact_ids[contact_name] if contact_name else None,
                    stage=stage,
                    value=value,
                    probability=prob,
                    close_date=close_d.isoformat(),
                    position=pos,
                    created_at=now_iso,
                    updated_at=now_iso,
                )
            )
            deal_ids[name] = int(res.inserted_primary_key[0])

        # 50 Activities: mix of manual (deal & contact), overdue/upcoming/future/done follow-ups, and system stage changes
        # Tuple: (type, contact_key|None, deal_key|None, desc, occurred_date, hour, follow_up_date|None, done, is_system)
        activity_specs = [
            # Overdue follow-ups (4 undone, < today)
            ("email", None, "Enterprise Licensing", "Send revised pricing tier sheet", ref_today - timedelta(days=9), 15, ref_today - timedelta(days=7), False, False),
            ("call", None, "Solar Grid Telemetry", "Call procurement lead on timeline", ref_today - timedelta(days=8), 11, ref_today - timedelta(days=5), False, False),
            ("call", "Hannah Cho", None, "Confirm pilot group size for phase two", ref_today - timedelta(days=6), 14, ref_today - timedelta(days=2), False, False),
            ("note", None, "Hotel Booking Consolidation", "Verify legacy vendor exit clause before final quote", ref_today - timedelta(days=5), 10, ref_today - timedelta(days=1), False, False),
            # Upcoming follow-ups (5 undone, today .. +14d)
            ("email", None, "Multi-Site Billing Upgrade", "Review security questionnaire responses", ref_today - timedelta(days=2), 16, ref_today, False, False),
            ("call", "David Okafor", None, "Email annual renewal summary", ref_today - timedelta(days=3), 9, ref_today + timedelta(days=4), False, False),
            ("email", None, "Treasury Reporting Platform", "Walk finance team through sample exports", ref_today - timedelta(days=1), 13, ref_today + timedelta(days=6), False, False),
            ("call", None, "POS Hardware Refresh", "Confirm store manager rollout window", ref_today - timedelta(days=4), 10, ref_today + timedelta(days=9), False, False),
            ("note", "Camila Duarte", None, "Share CFO reference case study", ref_today - timedelta(days=2), 11, ref_today + timedelta(days=13), False, False),
            # Future follow-ups >14 days out (3 undone, hidden from Dashboard)
            ("call", None, "Fleet Sensor Rollout", "Quarterly check-in after hardware budget vote", ref_today - timedelta(days=3), 14, ref_today + timedelta(days=22), False, False),
            ("email", None, "Campus Access Renewal", "Send early renewal discount options", ref_today - timedelta(days=5), 11, ref_today + timedelta(days=30), False, False),
            ("note", "Arthur Pendelton", None, "Reconnect regarding referral introduction", ref_today - timedelta(days=4), 12, ref_today + timedelta(days=40), False, False),
            # Completed follow-ups (6 done)
            ("call", None, "Multi-Site Billing Upgrade", "Reviewed rollout dates with IT director", ref_today - timedelta(days=1), 9, ref_today - timedelta(days=1), True, False),
            ("email", None, "Treasury Reporting Platform", "Sent updated SOC 2 documentation", ref_today - timedelta(days=2), 15, ref_today - timedelta(days=2), True, False),
            ("note", None, "POS Hardware Refresh", "Budget confirmed for Q1 hardware refresh", ref_today - timedelta(days=3), 16, ref_today - timedelta(days=2), True, False),
            ("call", "Maya Patel", None, "Aligned on executive sponsor review agenda", ref_today - timedelta(days=7), 10, ref_today - timedelta(days=6), True, False),
            ("email", None, "Warehouse Automation Ph. 2", "Shared API rate limits documentation", ref_today - timedelta(days=10), 14, ref_today - timedelta(days=9), True, False),
            ("call", None, "Clinic Scheduling Suite", "Confirmed EHR integration sandbox credentials", ref_today - timedelta(days=11), 13, ref_today - timedelta(days=10), True, False),
            # System stage_change entries (7 read-only)
            ("stage_change", None, "Enterprise Licensing", "Moved from Proposal to Negotiation", ref_today, 8, None, False, True),
            ("stage_change", None, "Multi-Site Billing Upgrade", "Moved from Proposal to Negotiation", ref_today - timedelta(days=4), 17, None, False, True),
            ("stage_change", None, "Treasury API Add-On", "Moved from Proposal to Negotiation", ref_today - timedelta(days=6), 12, None, False, True),
            ("stage_change", None, "Treasury Reporting Platform", "Moved from Qualified to Proposal", ref_today - timedelta(days=9), 15, None, False, True),
            ("stage_change", None, "Dispatch Core License", "Moved from Negotiation to Won", ref_today - timedelta(days=10) if ref_today.day > 10 else ref_today, 16, None, False, True),
            ("stage_change", None, "Patient Intake Portal", "Moved from Negotiation to Won", _shift_months(ref_today, -1, 18), 11, None, False, True),
            ("stage_change", None, "Legacy ERP Replacement", "Moved from Proposal to Lost", _shift_months(ref_today, -1, 4), 14, None, False, True),
            # Regular notes, calls & emails without follow-up (25)
            ("note", None, "Enterprise Licensing", "Legal team reviewing indemnification paragraph.", ref_today - timedelta(days=3), 11, None, False, False),
            ("call", None, "Enterprise Licensing", "Confirmed 3-year billing schedule preference.", ref_today - timedelta(days=12), 10, None, False, False),
            ("email", None, "Annual Compliance Audit", "Sent scoping checklist and timeline draft.", ref_today - timedelta(days=6), 9, None, False, False),
            ("call", "Dr. Claire Bennett", None, "Discussed clinic onboarding cadence for spring.", ref_today - timedelta(days=9), 14, None, False, False),
            ("note", None, "ERP Discovery Workshop", "Owner wants live demo with project estimators.", ref_today - timedelta(days=7), 16, None, False, False),
            ("email", "Owen Gallagher", None, "Confirmed attendee list for discovery session.", ref_today - timedelta(days=8), 10, None, False, False),
            ("call", None, "Regional Supply Portal", "Reviewed supplier portal SSO requirements.", ref_today - timedelta(days=10), 15, None, False, False),
            ("email", None, "Regional Supply Portal", "Delivered updated pricing workbook.", ref_today - timedelta(days=13), 12, None, False, False),
            ("note", None, "Treasury API Add-On", "Customer asked for custom 80 percent forecast note.", ref_today - timedelta(days=5), 14, None, False, False),
            ("call", "Sofia Rossi", None, "Walked through webhook signing verification.", ref_today - timedelta(days=11), 11, None, False, False),
            ("email", "Marcus Reed", None, "Thanked team for smooth dispatch cutover.", ref_today - timedelta(days=14), 9, None, False, False),
            ("note", None, "Dispatch Core License", "Kickoff training completed with 18 dispatchers.", ref_today - timedelta(days=15), 13, None, False, False),
            ("call", "Rachel Kim", None, "Gathered feedback on patient intake forms.", ref_today - timedelta(days=20), 10, None, False, False),
            ("email", None, "Inventory Sync Rollout", "Sent post-launch performance summary.", ref_today - timedelta(days=35), 15, None, False, False),
            ("note", "Gavin Foster", None, "Interested in quarterly plant review metrics.", ref_today - timedelta(days=28), 11, None, False, False),
            ("call", None, "Outpatient Analytics Pack", "Verified dashboard export permissions.", ref_today - timedelta(days=60), 14, None, False, False),
            ("email", None, "Energy Meter Cloud", "Confirmed meter telemetry uptime above SLA.", ref_today - timedelta(days=90), 10, None, False, False),
            ("note", "Keiko Tanaka", None, "Finance team praised automated monthly invoices.", ref_today - timedelta(days=45), 16, None, False, False),
            ("call", None, "Dock Scheduling Module", "Quarterly business review completed.", ref_today - timedelta(days=75), 12, None, False, False),
            ("email", "Lauren Brooks", None, "Shared holiday support contact sheet.", ref_today - timedelta(days=50), 9, None, False, False),
            ("note", None, "Safety Inspection Mobile", "Field supervisors requested offline PDF export.", ref_today - timedelta(days=80), 15, None, False, False),
            ("call", "Noah Lindqvist", None, "Discussed migrating 4 coastal properties first.", ref_today - timedelta(days=16), 11, None, False, False),
            ("email", "Amara Boateng", None, "Sent summary of lost bid reasons for records.", ref_today - timedelta(days=40), 14, None, False, False),
            ("note", "Benny Morales", None, "Met at regional SMB operations roundtable.", ref_today - timedelta(days=18), 17, None, False, False),
            ("call", "Elena Gomez", None, "Left voicemail regarding fleet card integration.", ref_today - timedelta(days=22), 10, None, False, False),
        ]

        for act_type, c_key, d_key, desc, occ_d, hour, fu_d, done, is_sys in activity_specs:
            conn.execute(
                insert(activities).values(
                    type=act_type,
                    contact_id=contact_ids[c_key] if c_key else None,
                    deal_id=deal_ids[d_key] if d_key else None,
                    description=desc,
                    occurred_at=_iso_at(occ_d, hour, 0),
                    follow_up_date=fu_d.isoformat() if fu_d else None,
                    follow_up_done=bool(done) if fu_d else False,
                    is_system=bool(is_sys),
                    created_at=now_iso,
                    updated_at=now_iso,
                )
            )

        conn.execute(
            insert(app_meta).values(key="initialized", value=now_iso)
        )

    return {
        "organizations": len(org_rows),
        "contacts": len(contact_specs),
        "deals": len(deal_specs),
        "activities": len(activity_specs),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed Accountable SQLite database.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete all existing rows before inserting sample data.",
    )
    args = parser.parse_args()
    counts = seed_database(reset=args.reset)
    print(
        f"Seeded Accountable database: {counts['organizations']} organizations, "
        f"{counts['contacts']} contacts, {counts['deals']} deals, "
        f"{counts['activities']} activities."
    )


if __name__ == "__main__":
    main()
