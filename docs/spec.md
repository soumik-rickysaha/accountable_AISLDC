# Accountable MVP — Specification & Design

This document translates [docs/intent.md](intent.md), [docs/TECH_STACK.md](TECH_STACK.md), and the [brand skill](../.agents/skills/brand/SKILL.md) into an implementation-ready specification for the Accountable MVP.

---

## 1. Scope

### In Scope
- Single-user, local, offline-capable sales CRM (light mode, laptop/desktop viewport `>= 1280px` primary, usable down to `1024px`).
- Five sections: **Dashboard** (`/`), **Organizations** (`/organizations`), **Contacts** (`/contacts`), **Deals** (`/deals`), and **Pipeline** (`/pipeline`).
- Detail views for Organizations (`/organizations/:id`), Contacts (`/contacts/:id`), and Deals (`/deals/:id`).
- Four persisted record types: `Organization`, `Contact`, `Deal`, `Activity` (plus automatic read-only stage-change timeline entries).
- Relative-date sample seed data (`npm run seed`) and automatic first-run seeding when a new database is created.
- Automated tests: backend (`pytest`), frontend (`vitest`), and browser end-to-end (`@playwright/test` against installed Google Chrome with an isolated test database).

### Out of Scope (per `intent.md`)
- Authentication, user accounts, multi-user permissions, audit log of actors.
- Dark mode or mobile/phone layouts.
- AI features, email/calendar/phone integrations, CSV import/export.
- Currencies other than US dollars (`USD`, whole dollars).
- Custom pipeline stages, tags, custom fields, or reports beyond the Dashboard.
- Deployment to Supabase/Render (architecture stays compatible via SQLAlchemy Core and env-configured DB URL).

---

## 2. Architecture & Repository Structure

```text
accountable/
├── package.json              # Root npm workspace + dev/test/seed scripts
├── pyproject.toml            # Python 3.12 backend config (uv)
├── uv.lock
├── scripts/
│   ├── dev.mjs               # Starts FastAPI + Vite concurrently (Mac/Linux/Windows)
│   ├── test.mjs              # Runs pytest, vitest, and playwright with isolated DB
│   └── seed.mjs              # Resets and seeds the SQLite database via backend CLI
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app, CORS, startup DB init & auto-seed
│   │   ├── config.py         # Settings (DATABASE_URL / ACCOUNTABLE_DB_PATH)
│   │   ├── db.py             # SQLAlchemy Core engine, MetaData, PRAGMA foreign_keys=ON
│   │   ├── schema.py         # Table definitions (organizations, contacts, deals, activities)
│   │   ├── schemas.py        # Pydantic request/response models & validation
│   │   ├── seed.py           # Idempotent/reset relative-date sample data generator
│   │   ├── services/         # Domain logic (deals, cascade deletes, dashboard math)
│   │   └── routers/          # organizations, contacts, deals, activities, dashboard
│   ├── data/                 # Default local SQLite file (gitignored: accountable.db)
│   └── tests/                # pytest unit & API integration tests
├── frontend/
│   ├── package.json          # Workspace package
│   ├── index.html
│   ├── vite.config.ts        # Proxy /api -> backend port in dev
│   └── src/
│       ├── main.tsx          # Local font imports (@fontsource) & router mount
│       ├── styles/           # Brand CSS custom properties & global styles
│       ├── api/              # Typed fetch client + domain API helpers
│       ├── lib/              # Money/date formatters, stage metadata, helpers
│       ├── components/       # Layout shell, KPI card, DataTable, Modal, ConfirmDialog, Timeline
│       ├── pages/            # Dashboard, Organizations, OrgDetail, Contacts, ContactDetail, Deals, DealDetail, Pipeline
│       └── test/             # Vitest setup & component/unit tests
└── e2e/
    ├── package.json          # Or devDeps at root; Playwright config & specs
    ├── playwright.config.ts  # Uses channel: 'chrome', starts app with temp test DB
    └── tests/                # End-to-end salesperson workflows
```

### Cross-Platform Commands (Root `package.json`)
- `npm run dev`: Runs `node scripts/dev.mjs`, starting FastAPI (`uv run uvicorn app.main:app --port 8000 --reload`, cwd `backend/`) and Vite (`npm run dev --workspace=frontend`, port `5173`, proxying `/api` to `http://127.0.0.1:8000`). Handles `SIGINT`/`SIGTERM` cleanly on Mac, Linux, and Windows.
- `npm run seed`: Runs `node scripts/seed.mjs` (`uv run python -m app.seed --reset`), wiping existing rows and inserting fresh sample data dated relative to the local date on the machine.
- `npm test`: Runs `node scripts/test.mjs`, executing:
  1. `uv run pytest` (temp SQLite DB per test/session)
  2. `npm run test --workspace=frontend` (`vitest run`)
  3. Playwright Test against a dedicated test DB file (`ACCOUNTABLE_DB_PATH` pointing to a temp path, auto-seeded before E2E tests and cleaned up after). Fails with non-zero exit if any suite fails.

### Offline & Future Migration Rules
- All fonts, icons, and scripts are bundled locally via npm; **zero CDN requests** at runtime.
- Backend uses **SQLAlchemy Core** table expressions only (no raw SQL strings except the connection-level `PRAGMA foreign_keys=ON` listener on SQLite).
- Database location defaults to `backend/data/accountable.db`, overridable via `DATABASE_URL` (for future Postgres/Supabase) or `ACCOUNTABLE_DB_PATH` (for tests).
- On startup, create tables if missing (`metadata.create_all`). If the database file is brand new / empty (no tables or zero rows on initial DB creation), automatically run `seed_database()`. Note: Do **not** re-seed if a user intentionally deleted all records in an existing database — track initialization with a tiny `app_meta` table (`seeded_at` key) or only auto-seed when creating a fresh DB file.

### Recommended Libraries
| Layer | Purpose | Library |
|---|---|---|
| Backend | API framework | `fastapi`, `uvicorn[standard]`, `pydantic` |
| Backend | Database access | `sqlalchemy` (Core only, 2.x) |
| Backend | Testing | `pytest`, `httpx` |
| Frontend | Routing | `react-router-dom` |
| Frontend | Data fetching / cache | `@tanstack/react-query` |
| Frontend | Data tables (search, sort, filter) | `@tanstack/react-table` |
| Frontend | Charts (line & bar) | `recharts` |
| Frontend | Pipeline drag & drop | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` |
| Frontend | Icons | `lucide-react` |
| Frontend | Fonts (offline bundled) | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Frontend | Styling | Tailwind CSS v4 (with brand theme tokens) or CSS modules + tokens |
| Frontend | Testing | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` |
| E2E | Browser automation | `@playwright/test` (`channel: 'chrome'`) |

---

## 3. Data Model (SQLAlchemy Core)

All IDs are integer autoincrement primary keys (`id`) for simplicity in the local MVP (compatible with Postgres `SERIAL`/`IDENTITY` later). Timestamps are stored as UTC ISO-8601 strings; calendar dates (`close_date`, `follow_up_date`) are stored as `YYYY-MM-DD` strings (`String(10)`) to avoid timezone shifting.

### `app_meta`
Tracks one-time initialization so an intentionally emptied DB is not unexpectedly re-seeded on restart.
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `key` | `String(64)` | PK | e.g., `'initialized'` |
| `value` | `String(255)` | NOT NULL | ISO timestamp |

### `organizations`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Integer` | PK, autoincrement | |
| `name` | `String(200)` | NOT NULL | Duplicates allowed |
| `website` | `String(500)` | NULL | Validated `http://` or `https://` when clickable |
| `industry` | `String(120)` | NULL | |
| `notes` | `Text` | NULL | |
| `created_at` | `String(32)` | NOT NULL | ISO-8601 UTC |
| `updated_at` | `String(32)` | NOT NULL | ISO-8601 UTC |

### `contacts`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Integer` | PK, autoincrement | |
| `name` | `String(200)` | NOT NULL | |
| `email` | `String(255)` | NULL | Duplicates allowed |
| `phone` | `String(64)` | NULL | |
| `job_title` | `String(120)` | NULL | |
| `organization_id` | `Integer` | FK -> `organizations.id` (`ON DELETE CASCADE`), NULL | Optional |
| `status` | `String(20)` | NOT NULL, CHECK in (`'lead'`, `'qualified'`, `'customer'`) | Default `'lead'` |
| `created_at` | `String(32)` | NOT NULL | ISO-8601 UTC |
| `updated_at` | `String(32)` | NOT NULL | ISO-8601 UTC |

Index: `ix_contacts_organization_id`, `ix_contacts_status`.

### `deals`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Integer` | PK, autoincrement | |
| `name` | `String(200)` | NOT NULL | |
| `organization_id` | `Integer` | FK -> `organizations.id` (`ON DELETE CASCADE`), NOT NULL | Required |
| `contact_id` | `Integer` | FK -> `contacts.id` (`ON DELETE SET NULL`), NULL | Optional; if set, must belong to `organization_id` |
| `stage` | `String(20)` | NOT NULL, CHECK in (`'New'`, `'Qualified'`, `'Proposal'`, `'Negotiation'`, `'Won'`, `'Lost'`) | Default `'New'` |
| `value` | `Integer` | NOT NULL, CHECK `>= 0` | Whole US dollars (e.g. `12500`) |
| `probability` | `Integer` | NOT NULL, CHECK `0 <= probability <= 100` | Integer percent |
| `close_date` | `String(10)` | NULL | Expected or actual close date (`YYYY-MM-DD`) |
| `position` | `Integer` | NOT NULL, DEFAULT `0` | Dense 0-based order within `stage` |
| `created_at` | `String(32)` | NOT NULL | ISO-8601 UTC |
| `updated_at` | `String(32)` | NOT NULL | ISO-8601 UTC |

Indexes: `ix_deals_organization_id`, `ix_deals_contact_id`, `ix_deals_stage_position (stage, position)`, `ix_deals_close_date`.

### `activities`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `Integer` | PK, autoincrement | |
| `type` | `String(20)` | NOT NULL, CHECK in (`'note'`, `'call'`, `'email'`, `'stage_change'`) | `'stage_change'` is system-generated & read-only |
| `contact_id` | `Integer` | FK -> `contacts.id` (`ON DELETE CASCADE`), NULL | Set for contact-owned activities |
| `deal_id` | `Integer` | FK -> `deals.id` (`ON DELETE CASCADE`), NULL | Set for deal-owned activities & stage changes |
| `description` | `Text` | NOT NULL | e.g., `"Moved from Proposal to Negotiation"` |
| `occurred_at` | `String(32)` | NOT NULL | ISO-8601 timestamp (when it happened) |
| `follow_up_date` | `String(10)` | NULL | `YYYY-MM-DD`; NULL for `stage_change` |
| `follow_up_done` | `Boolean` | NOT NULL, DEFAULT `false` | Always `false` when `follow_up_date` is NULL |
| `is_system` | `Boolean` | NOT NULL, DEFAULT `false` | `true` only for `stage_change` (enforces read-only API) |
| `created_at` | `String(32)` | NOT NULL | ISO-8601 UTC |
| `updated_at` | `String(32)` | NOT NULL | ISO-8601 UTC |

Constraint: Exactly one owner (`(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)`). This guarantees deleting a Contact deletes *only* activities logged directly on that Contact while keeping Deal-owned activities intact even if that Contact was the Deal's main contact.

Indexes: `ix_activities_contact_id`, `ix_activities_deal_id`, `ix_activities_occurred_at`, `ix_activities_follow_up (follow_up_done, follow_up_date)`.

---

## 4. Core Business Rules

### Stage Defaults & Transitions
| Stage | Default Probability | Open / Closed |
|---|---|---|
| `New` | `10%` | Open |
| `Qualified` | `25%` | Open |
| `Proposal` | `50%` | Open |
| `Negotiation` | `75%` | Open |
| `Won` | `100%` | Closed |
| `Lost` | `0%` | Closed |

1. **Create Deal**: If `probability` is omitted, set it to the stage's default. If `stage` is `Won` or `Lost` and `close_date` is omitted, set `close_date` to today (local date). Append to bottom of the target stage (`max(position) + 1`).
2. **Move Deal (Pipeline drag-and-drop)**:
   - Same column reorder: update dense `position` (`0..n-1`) for that stage. Do **not** alter `probability`, `close_date`, or create a stage-change entry.
   - Cross-column move: update `stage`, reset `probability` to the new stage's default, set `close_date` to today if moving to `Won` or `Lost`, re-index positions in both source and target stages, and insert a read-only `activities` row (`type='stage_change'`, `is_system=true`, `description='Moved from {old} to {new}'`, `deal_id=deal.id`, `occurred_at=now`).
3. **Edit Deal (form)**:
   - If `stage` changes:
     - If the user did **not** manually change `probability` in the same request, apply the new stage's default probability. (If the user explicitly passed a new probability alongside the stage change, keep their value.)
     - If moving into `Won` or `Lost` and the user did not manually supply a different `close_date`, set `close_date` to today.
     - Append to the end of the new stage (`max(position) + 1`) and re-index old stage.
     - Insert a read-only `stage_change` activity entry.
   - If `stage` does **not** change: preserve manual `probability`, `close_date`, and `position`; do **not** insert a stage-change entry.
4. **Moving out of `Won`/`Lost` to an open stage**: Probability updates to the open stage default, stage-change entry is logged, and `close_date` is retained as-is unless changed by the user (note: if in the past, the deal is immediately flagged as late — see Issue #5).

### Money, Late Deals & Timeline Rules
- **Currency**: Whole US dollars only (`value` stored as integer). Formatted with `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })` (e.g., `$12,500`, `$0`).
- **Expected Revenue**: Per open deal, `value * (probability / 100)`. Closed deals (`Won`, `Lost`) contribute `0` to expected revenue totals. Sum exact values across deals and round to nearest whole dollar for display.
- **Late Deal**: `stage` in (`New`, `Qualified`, `Proposal`, `Negotiation`) **and** `close_date IS NOT NULL` **and** `close_date < local_today`.
- **Contact Timeline**: Shows all activities where `activities.contact_id = contact.id` **plus** all activities belonging to deals where `deals.contact_id = contact.id`, ordered by `occurred_at DESC, id DESC`. Deal-surfaced entries include a badge/link showing the source Deal name.
- **Deal Timeline**: Shows all activities where `activities.deal_id = deal.id`, ordered by `occurred_at DESC, id DESC`.
- **Read-only stage-change entries**: `PUT`/`PATCH`/`DELETE /api/activities/{id}` returns `409 Conflict` if `is_system` is `true`. UI hides Edit and Delete controls for those rows.
- **Follow-ups**:
  - `overdue`: `follow_up_done = false` AND `follow_up_date < local_today` (sorted earliest date first).
  - `upcoming`: `follow_up_done = false` AND `local_today <= follow_up_date <= local_today + 14 days` (sorted earliest date first).
  - Clearing `follow_up_date` resets `follow_up_done = false`.
- **Delete Semantics** (performed in one DB transaction):
  - Delete **Organization**: deletes its Contacts, its Deals, all Activities owned by those Contacts or Deals, then the Organization.
  - Delete **Contact**: sets `deals.contact_id = NULL` on linked Deals (preserving Deals and Deal-owned Activities), deletes Activities owned directly by that Contact (`contact_id = id`), then deletes the Contact.
  - Delete **Deal**: deletes all Activities owned by that Deal (`deal_id = id`), then deletes the Deal and re-indexes remaining Deals in that stage.
- **Contact/Organization consistency**:
  - Creating/updating a Deal with `contact_id` verifies `contact.organization_id == deal.organization_id` (else `400`).
  - Changing a Deal's `organization_id` in the UI clears `contact_id` if the current contact belongs to a different org.
  - Changing or clearing a Contact's `organization_id` while linked as main contact on existing Deals: **recommended default** — unlink that contact from affected Deals (`contact_id = NULL`) inside the same transaction and warn the user in the Edit Contact form before saving (see Issue #2).

---

## 5. REST API Contract

Base prefix: `/api`. JSON responses use `snake_case` consistently. Errors return `{ "detail": "..." }` with standard HTTP codes (`400`, `404`, `409`, `422`). All endpoints that depend on "today" accept an optional `?today=YYYY-MM-DD` query param (defaulting to the server's local date; frontend sends browser local date so timezone mismatches never occur on laptop clocks).

### Health
- `GET /api/health` -> `{ "status": "ok" }`

### Dashboard
- `GET /api/dashboard?today=YYYY-MM-DD` ->
  - `summary`: `{ open_deal_count, open_pipeline_value, expected_revenue, late_deal_count, won_12m_count, won_12m_revenue, overdue_follow_up_count, upcoming_follow_up_count }`
  - `monthly_won`: array of 12 entries (`YYYY-MM`, label e.g. `Jan 26`, `deal_count`, `revenue`), rolling last 12 calendar months including current month, ordered oldest -> newest.
  - `funnel`: array of 5 entries (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won` — excluding `Lost`), each `{ stage, deal_count, total_value, expected_revenue }`.
  - `overdue_follow_ups`: array of undone activities with `follow_up_date < today`, including owner metadata (`target_type`: `'contact' | 'deal'`, `target_id`, `target_name`, `organization_name`).
  - `upcoming_follow_ups`: same shape for `today <= follow_up_date <= today + 14 days`.
  - `recent_activity`: latest 15 activities (manual + `stage_change`), ordered `occurred_at DESC, id DESC`, with owner link metadata.

### Organizations
- `GET /api/organizations?q=&sort=name&order=asc` -> list with computed `contact_count`, `deal_count`, `open_deal_value`.
- `POST /api/organizations` -> create (`name` required).
- `GET /api/organizations/{id}` -> detail + `contacts[]`, `deals[]` (with `is_late`), and `delete_impact` counts (`contact_count`, `deal_count`, `activity_count`).
- `PUT /api/organizations/{id}` -> update.
- `DELETE /api/organizations/{id}` -> cascade delete; returns `204`.

### Contacts
- `GET /api/contacts?q=&status=&sort=name&order=asc` -> list with `organization_name`, `deal_count`.
- `POST /api/contacts` -> create (`name` required; `status` default `'lead'`).
- `GET /api/contacts/{id}` -> detail + `organization` summary, `deals[]`, `timeline[]` (direct + linked deal activities with `source_deal_name` when deal-owned), and `delete_impact` (`linked_deal_count`, `direct_activity_count`).
- `PUT /api/contacts/{id}` -> update (unlinks from deals if `organization_id` changes/clears).
- `DELETE /api/contacts/{id}` -> unlink deals, delete direct activities, delete contact; returns `204`.

### Deals
- `GET /api/deals?q=&stage=&sort=name&order=asc&today=YYYY-MM-DD` -> list with `organization_name`, `contact_name`, `expected_revenue`, `is_late`.
- `POST /api/deals` -> create (`name`, `organization_id` required; validates contact belongs to org; auto default probability & Won/Lost close date).
- `GET /api/deals/{id}?today=YYYY-MM-DD` -> detail + `organization`, `contact`, `expected_revenue`, `is_late`, `timeline[]`, and `delete_impact` (`activity_count`).
- `PUT /api/deals/{id}` -> edit fields (supports optional `probability_overridden: boolean` to disambiguate manual probability edits during a stage change; auto-logs `stage_change` if stage changed).
- `POST /api/deals/{id}/move` -> atomic pipeline move `{ "stage": "...", "position": 0, "today": "YYYY-MM-DD" }`. Returns `{ deal, created_activity, board_summary }` (or full updated column totals) for immediate UI sync.
- `DELETE /api/deals/{id}` -> delete deal & its activities; re-index stage; returns `204`.
- `GET /api/pipeline?today=YYYY-MM-DD` -> returns board header totals (`open_deal_count`, `open_total_value`, `open_expected_revenue`) and all 6 columns in fixed order (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`) with `deal_count`, `total_value`, `expected_revenue` (`null` for `Won`/`Lost`), and `deals[]` ordered by `position ASC`.

### Activities
- `POST /api/activities` -> create manual activity (`type` in `note|call|email`, exactly one of `contact_id` or `deal_id`, `description`, `occurred_at`, optional `follow_up_date`).
- `PUT /api/activities/{id}` -> update manual activity (`409` if `is_system`).
- `PATCH /api/activities/{id}/follow-up` -> toggle `{ "follow_up_done": true|false }` (works from Dashboard or timelines; `409` if `is_system` or no `follow_up_date`).
- `DELETE /api/activities/{id}` -> delete manual activity (`409` if `is_system`).

---

## 6. UI & Visual Design (Brand Skill)

All UI decisions strictly follow [.agents/skills/brand/SKILL.md](../.agents/skills/brand/SKILL.md).

### Color Tokens (Light Mode Only)
| Token | Hex | Usage |
|---|---|---|
| `--bg-page` | `#F0F4F5` | Page canvas |
| `--bg-surface` | `#FFFFFF` | Cards, panels, modals, sidebar |
| `--bg-subtle` | `#E6EEF0` | Hover states, table header tint, input fills, recessed tracks |
| `--ink` | `#073B4C` | Midnight — primary text & dark button/badge ink |
| `--ink-muted` | `#436673` | Secondary labels, helper text (accessible on white & `#F0F4F5`) |
| `--sea-green` | `#06D6A0` | Primary fills, CTAs, chart series 1 (always with Midnight `#073B4C` text) |
| `--sea-green-text` | `#046C52` | Darkened Sea Green for small text & pill text on light backgrounds |
| `--marigold` | `#FFC145` | Secondary fills, chart series 2 (always with Midnight `#073B4C` text) |
| `--marigold-text` | `#8A5A00` | Darkened Marigold for small text on light backgrounds |
| `--coral` | `#F78C6B` | Tertiary fills, chart series 3 (always with Midnight `#073B4C` text) |
| `--coral-text` | `#A63D1F` | Darkened Coral for small text on light backgrounds |
| `--cerulean` | `#118AB2` | Info fills, chart series 4 (always with white `#FFFFFF` text) |
| `--raspberry` | `#EF476F` | Alert/late/overdue fills, chart series 5 (always with white `#FFFFFF` text) |
| `--slate-neutral` | `#5C7B87` | 6th stage neutral fill (used for `New` or `Lost` so 5 brand colors stay distinct) |

### Pipeline Stage Color Mapping (6 stages, 5 brand colors)
Following the brand order (Sea Green, Marigold, Coral, Cerulean, Raspberry) + one neutral Midnight tint:
- **New**: Cerulean `#118AB2` (white text)
- **Qualified**: Marigold `#FFC145` (Midnight text)
- **Proposal**: Coral `#F78C6B` (Midnight text)
- **Negotiation**: Slate/Midnight tint `#5C7B87` (white text) — keeps open progression distinct while reserving Sea Green for Won and Raspberry for Lost/Late alerts
- **Won**: Sea Green `#06D6A0` (Midnight text)
- **Lost**: Raspberry `#EF476F` (white text)

For the Dashboard funnel (New -> Won, 5 stages excluding Lost), the 3+1+1 bar sequence uses **Cerulean, Marigold, Coral, Slate, Sea Green** (Wait: or strictly Sea Green, Marigold, Coral, Cerulean, Raspberry for the 5-bar funnel? Using Sea Green for Won and reserving Raspberry strictly for alerts/overdue/late avoids confusing a positive stage with an error color — flagged in Issue #6).

### Typography (Offline Bundled)
- **Headings & UI body**: `Instrument Sans` (`400, 500, 600, 700`) via `@fontsource/instrument-sans`.
- **Accent (subtle tagline/brand mark quote)**: `Instrument Serif` (`400`, italic optional) via `@fontsource/instrument-serif` — used sparingly (e.g., workspace tagline under logo, not for headings or tables).
- **Numbers, currency, probabilities, dates, IDs**: `JetBrains Mono` (`400, 500, 600`) via `@fontsource/jetbrains-mono` with `font-variant-numeric: tabular-nums`.

### Surfaces, Shape & Layout Rules
- **Rounded panels with no outline**: Cards, modals, tables, and pipeline columns use `background: #FFFFFF`, `border-radius: 14px–16px`, and subtle ambient elevation (`box-shadow: 0 2px 10px rgba(7, 59, 76, 0.05)`), with **zero** borders.
- **Strict Brand "Avoid" compliance**:
  - **No** single-edge borders on panels (no `border-left` accent stripes on KPI cards, late deals, or timeline items; no `border-right` sidebar divider; no `border-bottom` row hairlines if avoidable — use soft tonal zebra/hover fill or full subtle spacing).
  - **No** single-line border at the top of the page (top bar/page header floats directly on `#F0F4F5` or uses a rounded floating card).
  - **No** heavy gradient fills (solid brand colors and subtle flat tints only).
- **Late / Overdue emphasis without single-edge borders**: Use a crisp Raspberry pill badge (`Late` / `Overdue`), a subtle tinted pill background (`rgba(239, 71, 111, 0.10)`), and bold JetBrains Mono date text in `#B8294B` (darkened Raspberry for readability on white).
- **Tone & Microcopy**: Plain business English. Short labels, no jargon, **no exclamation marks** anywhere in the UI (empty states, buttons, toasts, confirmations). Always show money with `$` (e.g., `$0`, `$12,500`).

---

## 7. Screen-by-Screen Design

### App Shell (Selected Direction: Top Pill Executive + Split Workbench Pipeline)
Combined from `docs/mockups/mockup-2-command-rail.html` (navigation & Dashboard) and `docs/mockups/mockup-3-split-workbench.html` (Pipeline board), previewed together in [mockup-4-final-hybrid.html](mockups/mockup-4-final-hybrid.html).

- **Floating top pill navigation bar** (no left sidebar, **no** top-edge border line, generous horizontal width so all 6 Pipeline columns fit comfortably at `1440px`):
  - Left: compact Midnight `#073B4C` brand badge (3-color brand dot mark) + bold `Accountable` wordmark (`Instrument Sans`).
  - Center: floating white pill container (`border-radius: 999px`, ambient shadow, no outline) holding the 5 section tabs (`Dashboard`, `Organizations`, `Contacts`, `Deals`, `Pipeline`). Active tab uses solid Midnight `#073B4C` fill with white text.
  - Right: compact date/currency hint pill (optional) and primary Sea Green `#06D6A0` `+ Add deal` pill button (Midnight `#073B4C` text).
- Main content area: centered max-width (`1520px`), `20px 28px 36px` padding on `#F0F4F5` canvas.

### 1. Dashboard (`/`) — Mockup 2 Executive Layout
1. **Editorial Header**:
   - Quiet `Instrument Serif` italic kicker line (e.g., `Quiet clarity across every open deal`) above bold `Sales overview` title (`32px`, `Instrument Sans`), paired with a floating date/currency meta pill on the right (`Dec 29, 2026 · USD whole dollars`).
2. **Hero Metric Row** (`1.45fr 1fr 1fr 1fr` grid):
   - **Open Pipeline Value** (Signature Midnight `#073B4C` dark contrast focal card with Sea Mist `#CDD8DB` ink): `$X,XXX`, Sea Green pill showing `{n} deals`, footer showing `Expected revenue` in Sea Green (`$X,XXX`).
   - **Won Revenue (12 mo)** (white card): `$X,XXX`, `{n} deals closed`, soft Sea Green pill.
   - **Late Open Deals** (white card): count `{n}`, `Close date before today`, Raspberry `Late` pill when `> 0`.
   - **Follow-ups Due** (white card): overdue count `{n}`, `Overdue right now`, soft Marigold pill showing `{m} upcoming`.
3. **Pipeline Funnel Card** (full-width centered visual):
   - Horizontal centered rounded bars for `New`, `Qualified`, `Proposal`, `Negotiation`, `Won` (excluding `Lost`), displaying USD value centered inside each bar, stage name + deal count aligned left, and `% of total` aligned right. Clicking any stage links to `/deals?stage=...`. Header displays total funnel USD and notes excluded `Lost` count/value.
4. **Charts Row** (`1.3fr 1fr` grid):
   - **Won Revenue — Last 12 Months** (`Recharts` `LineChart`, Cerulean `#118AB2` stroke with crisp dots, whole-USD axis & hover tooltip).
   - **Deals Won — Last 12 Months** (`Recharts` `BarChart`, Sea Green `#06D6A0` rounded-top bars, integer count axis & hover tooltip).
5. **Bottom Dual Panel** (`1fr 1fr` grid):
   - **Follow-ups**: Undone tasks grouped clearly into Overdue (soft Raspberry tint, before today) and Upcoming (today through +14 days, neutral subtle fill). Each row has a circular mark-done button (updates counts immediately), description, owner/status subtitle, due date (`JetBrains Mono`), and click-through to the Contact or Deal.
   - **Recent Activity**: Latest 15 items (notes, calls, emails, automatic read-only stage changes) newest first, each with a colored stage/type dot, description, linked Contact/Deal pill, timestamp, and read-only indicator on stage changes.

### 2. Organizations (`/organizations`) & Detail (`/organizations/:id`)
- **Table columns**: Name (clickable -> detail), Industry, Website (safe external link), Contacts (count), Deals (count), Open Value (`$X,XXX`), Actions (Edit, Delete).
- **Controls**: Search box (filters name, industry, website), sortable column headings, `+ Add organization` button.
- **Delete dialog**: Explains cascade: `"Deleting {name} will also delete {c} contact(s), {d} deal(s), and {a} activity record(s)."`
- **Detail page**: Profile card (with Edit/Delete buttons), Contacts table/list (clickable + `+ Add contact` pre-scoped to this org), Deals table/list (clickable, late badges, `+ Add deal` pre-scoped to this org).

### 3. Contacts (`/contacts`) & Detail (`/contacts/:id`)
- **Table columns**: Name (clickable -> detail), Status pill (`Lead` Cerulean/neutral, `Qualified` Marigold, `Customer` Sea Green), Organization (clickable link or `—`), Email, Phone, Job Title, Actions (Edit, Delete).
- **Controls**: Search box (name, email, phone, job title, organization), Status filter pills/select (`All`, `Lead`, `Qualified`, `Customer`), sortable columns, `+ Add contact`.
- **Delete dialog**: Explains exact behavior: `"Deleting {name} will unlink it from {d} deal(s) (keeping those deals and their activities) and delete {a} activity record(s) logged directly on this contact."`
- **Detail page**: Profile card (status pill, contact info, org link, Edit/Delete), Linked Deals card, `+ Log activity` form (note/call/email, description, occurred at, optional follow-up date), and unified **Timeline** (newest first) showing both direct activities and activities from linked deals (marked with a Deal pill). Manual entries have Edit/Delete/Done actions; `stage_change` entries are read-only.

### 4. Deals (`/deals`) & Detail (`/deals/:id`)
- **Table columns**: Name (clickable -> detail), Organization (clickable), Stage pill, Value (`$X,XXX`), Probability (`XX%`), Close Date (with `Late` Raspberry pill if open and `< today`), Main Contact (clickable or `—`), Actions (Edit, Delete).
- **Controls**: Search box (deal name, organization, contact), Stage filter (`All` + 6 stages), sortable columns, `+ Add deal`.
- **Delete dialog**: `"Deleting {name} will also delete {a} activity record(s) logged on this deal."`
- **Detail page**: Deal summary card (stage pill, value, probability, expected revenue if open, close date + Late badge if applicable, org & main contact links, Edit/Delete), `+ Log activity` form, and **Timeline** (newest first, manual entries editable/deletable, `stage_change` entries read-only with distinct subtle icon/label).

### 5. Pipeline (`/pipeline`) — Mockup 3 Recessed-Track Workbench
- **Board Header Strip**: Clean rounded white bar (`#FFFFFF`, ambient shadow, no outline) displaying open-only summary metrics (`Open value: $X,XXX`, `Expected revenue: $X,XXX`, `Open deals: {n}`) plus Raspberry `{k} late deals` pill and `Open deals only` note — all updating immediately on move/create/edit/delete.
- **6 Recessed Column Tracks** (fixed order: `New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`; all 6 fit side-by-side cleanly at `1440px` without a sidebar, horizontally scrollable below `1240px`):
  - Track background: recessed `#E6EEF0` (`border-radius: 18px`, `padding: 10px`, no outline).
  - Softly tinted rounded **Stage Header** inside each track (stage color dot + darkened accessible stage label + deal count):
    - **Open columns** show total value (`$X,XXX`) and `exp $X,XXX`.
    - **Closed columns (`Won`, `Lost`)** show total value (`$X,XXX`) and `closed` — **no** expected revenue line.
  - Each track ends with a subtle `+ Add deal` button that opens the Deal modal pre-filled with that stage (and default probability; today's date if `Won`/`Lost`).
- **Floating White Deal Cards**:
  - Crisp `#FFFFFF` rounded cards (`border-radius: 13px`, ambient shadow, subtle `#FFF8FA` tint when late — no single-edge borders), draggable via `@dnd-kit` (drop anywhere in a track or above/below another card in the same or different track).
  - Includes subtle drag grip affordance (`⋮⋮`), Deal name (clickable link to detail page — pointer activation distance prevents accidental drags on click), Organization name, Value (`$X,XXX` in `JetBrains Mono`), Probability (`XX%`), flat `4px` stage-colored progress bar (`#EF476F` when late), Close date, and Raspberry `Late` pill when open and `< today`.
  - Visual drag overlay elevated with stronger shadow; clear drop indicator in the target track.
  - Optimistic UI update on drop, rolled back with an inline error notice if the API call fails.

---

## 8. Sample Data Specification (`npm run seed`)

Relative to the local execution date (`today`), seed:
- **10 Organizations** across varied industries (e.g., Manufacturing, Logistics, Healthcare, Retail, FinTech, Construction, Energy, Education, Hospitality, Media).
- **25 Contacts** spread across organizations (including 2–3 unassigned independent contacts to exercise optional `organization_id`), covering all 3 statuses: `lead`, `qualified`, `customer`.
- **25 Deals** covering all 6 stages:
  - ~14 open deals spread across `New`, `Qualified`, `Proposal`, `Negotiation` (including **3–4 late deals** with `close_date` 3–25 days before today, 1 deal due today to verify non-late boundary, and upcoming close dates 1–6 months ahead).
  - ~8 `Won` deals distributed across the **last 12 months** (including current month and earlier months) so line & bar charts look populated.
  - ~3 `Lost` deals across the past 12 months.
- **~50 Activities**:
  - Mix of `note`, `call`, `email` across both Contacts and Deals (including deals with linked main contacts so timeline surfacing is immediately visible).
  - Several **overdue** undone follow-ups (1–14 days ago), several **upcoming** undone follow-ups (today through +14 days), a few undone follow-ups >14 days out (not shown on dashboard), and completed follow-ups.
  - A handful of realistic `stage_change` entries (`is_system=true`) so deal timelines and Recent Activity immediately demonstrate read-only entries.

---

## 9. Testing & Verification Plan

1. **Backend (`pytest`)**:
   - Schema constraints, foreign keys enabled, invalid stage/status/probability/negative value/mismatched contact org rejected.
   - Stage default probabilities, manual probability override preservation, automatic Won/Lost close date, automatic `stage_change` creation & `409` protection on edit/delete.
   - Pipeline reorder persistence (within-column & cross-column) and exact header/column totals.
   - Delete semantics (Org cascade, Contact unlink preserving Deal activities, Deal cascade).
   - Contact timeline merges direct + linked Deal activities newest first.
   - Dashboard aggregations (12-month window, funnel excluding Lost, overdue vs. upcoming +14 day cutoff, late deal strict `< today` boundary, whole-dollar rounding).
   - Seed determinism/relative date sanity.
2. **Frontend (`vitest`)**:
   - Currency (`$0`, `$12,500`), probability, expected revenue, and local date helpers.
   - Search, sort, status/stage filter behavior on tables.
   - Delete confirmation copy matches linked-record impact.
   - Activity timeline rendering (read-only stage changes vs editable manual entries, deal-sourced badge on Contact timeline).
3. **End-to-End (`@playwright/test`, installed Chrome, isolated DB)**:
   - Fresh start lands on Dashboard with seeded data and zero console/page errors.
   - CRUD Organization, Contact (with status filter), Deal (with stage filter), search & sort.
   - Verify delete confirmations (Org cascade, Contact unlink, Deal cascade).
   - Pipeline drag across columns (probability, Won/Lost close date, totals update, stage-change entry logged, persists on reload) and within-column reorder (persists on reload).
   - Add deal directly inside a Pipeline column.
   - Log activity on Deal -> visible on Deal timeline and linked Contact timeline; follow-up appears on Dashboard -> mark done removes it and persists.
   - Verify data persists across full page reload.
4. **Manual Visual Check** (per `intent.md` criterion #8):
   - Walk through every screen in a real browser, visually inspect layout/colors/typography against the brand skill, confirm zero console errors and zero external network requests.

---

## 10. Issues, Ambiguities & Decisions to Note

The following issues were found while reconciling `docs/intent.md`, `docs/TECH_STACK.md`, and the `brand` skill. Each lists the recommended default adopted in this spec — please review and adjust if you prefer a different choice.

1. **Offline requirement vs. Google Fonts in the `brand` skill**:
   - *Issue*: `intent.md` requires no internet connection to use, while `.agents/skills/brand/SKILL.md` specifies Instrument Sans, Instrument Serif, and JetBrains Mono "From Google Fonts".
   - *Spec resolution*: Bundle all three font families locally using `@fontsource/*` npm packages so zero requests hit Google Fonts at runtime.

2. **Editing a Contact's Organization while linked to Deals**:
   - *Issue*: `intent.md` requires that a Deal's main contact belong to the Deal's organization, and specifies unlinking when a Contact is *deleted*, but does not specify what happens if a Contact's Organization is *changed or cleared* while already linked as a Deal's main contact.
   - *Spec resolution*: Automatically unlink the Contact from affected Deals (`contact_id = NULL`) on save, and show an inline warning listing how many Deals will be unlinked before confirming. (Alternative: block the edit with a validation error.)

3. **`Activity.type` vs. automatic stage-change entries**:
   - *Issue*: `intent.md` lists Activity types as `(note, call or email)` while also requiring automatic read-only stage-change entries in the Deal timeline and Dashboard recent activity.
   - *Spec resolution*: Store stage changes in `activities` with `type='stage_change'` and `is_system=true`, rejected by update/delete API endpoints (`409`).
   - *Open nuance*: Should `stage_change` entries logged on a Deal also appear on the linked main Contact's timeline (since `intent.md` says "An activity logged on a deal also appears on the timeline of that deal's main contact")? This spec **includes** them on both timelines for consistency; confirm if you'd prefer them on Deals + Dashboard only.

4. **Editing probability + stage in the same Edit Deal save**:
   - *Issue*: `intent.md` says a deal takes the new stage's default probability when it moves, and a manual probability is kept until the stage changes — ambiguous if a user edits *both* stage and probability in the same form submit.
   - *Spec resolution*: On the form, changing the stage dropdown immediately sets the probability input to the new stage's default; if the user then manually overrides that number before clicking Save, the manual value wins. Dragging on the Pipeline board always resets probability to the stage default.

5. **Moving a Deal *out* of `Won` or `Lost` back to an open stage**:
   - *Issue*: `intent.md` sets `close_date` to today when moving *to* `Won` or `Lost`, but doesn't specify what happens when reopening a closed deal.
   - *Spec resolution*: Keep the existing `close_date` (probability updates to the open stage default, stage-change entry is logged). Note that if it was closed before today, the reopened deal will immediately display as `Late` until its close date is updated.

6. **6 Pipeline stages vs. 5-color brand palette**:
   - *Issue*: The `brand` skill defines 5 accent colors (Sea Green, Marigold, Coral, Cerulean, Raspberry), while the Pipeline has 6 stages (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`). Also, Raspberry is defined for alerts/highlights (`Late`, `Overdue`) and Sea Green/Marigold are too bright for small text on white.
   - *Spec resolution*: Use Cerulean (`New`), Marigold (`Qualified`), Coral (`Proposal`), Slate/Midnight tint (`Negotiation`), Sea Green (`Won`), and Raspberry (`Lost`). Define darkened accessible text tokens for Sea Green, Marigold, and Coral on light surfaces.

7. **Expected revenue rounding across board header vs. column sums**:
   - *Issue*: Deal values are whole dollars, so `value * probability / 100` can have cents (e.g., `$1,001 * 25% = $250.25`).
   - *Spec resolution*: Sum unrounded values for both columns and the board header, then round to the nearest whole dollar for display. Displayed column totals can occasionally differ from the header total by `$1` (standard financial rounding).

8. **Follow-ups beyond 14 days & `occurred_at` on future follow-ups**:
   - *Issue*: Undone follow-ups dated more than 14 days in the future are outside the Dashboard's "today through next 14 days" window, so they won't appear on the Dashboard until within range. Also, every Activity requires `occurred_at` ("when it happened") even if created primarily to schedule a follow-up.
   - *Spec resolution*: Default `occurred_at` to the current local date/time when logging an activity. Document clearly that follow-ups >14 days ahead appear on the record's timeline and move into Dashboard Upcoming automatically once within 14 days.

9. **Local date vs. UTC "today"**:
   - *Issue*: Server UTC midnight differs from local laptop midnight (e.g., IST +05:30 or US timezones), which can misclassify a follow-up or close date as overdue/late for several hours each day.
   - *Spec resolution*: Store `close_date` and `follow_up_date` as plain `YYYY-MM-DD` strings and pass the browser's local date (`?today=YYYY-MM-DD`) on dashboard, deal, and pipeline requests (falling back to backend local date if omitted).

10. **First-run seeding vs. intentionally emptied database**:
    - *Issue*: If startup blindly seeds whenever tables have 0 rows, deleting all Organizations would silently bring back sample data on the next restart.
    - *Spec resolution*: Use an `app_meta` table row (`key='initialized'`) written during seeding so auto-seed runs only once for a brand-new database. `npm run seed` explicitly resets and re-seeds.

11. **6 Pipeline columns horizontal fit on smaller laptops**:
    - *Issue*: At `1280px` width minus a `228px` sidebar (`~1000px` left), 6 columns average `~155px` each, which is tight for deal names, `$XX,XXX`, and dates.
    - *Spec resolution*: Give each column a comfortable `min-width: 248px` inside a horizontal scroll container on narrower laptops (while all 6 fit simultaneously on wide screens, or collapse sidebar margin slightly on Pipeline). Consider offering a slim/compact sidebar toggle if needed during implementation.

12. **Website URL safety & nullable `close_date`**:
    - *Issue*: `intent.md` doesn't specify whether `close_date` is required or how malformed website URLs (e.g., `acme.com` without `https://`, or invalid schemes) should behave.
    - *Spec resolution*: Make `close_date` optional (`NULL` deals are never flagged late). On `website`, prepend `https://` if no scheme is given and render clickable links only for `http://` or `https://` schemes.

13. **Duplicate `name` / `email` UX**:
    - *Issue*: Duplicates are explicitly allowed for Organization names and Contact emails.
    - *Spec resolution*: Dropdowns for selecting a Contact or Organization in the Deal form should show secondary context (e.g., `Acme Corp — Manufacturing` or `Jane Doe — jane@acme.com`) so users can tell duplicate names apart.

14. **`assets/accountable.jpg` is a course README asset**:
    - Not an app logo or UI asset (referenced only in `README.md`), so it should not be pulled into the app UI.
