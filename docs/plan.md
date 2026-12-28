# Accountable MVP — Implementation Plan

Translates [docs/intent.md](intent.md), [docs/spec.md](spec.md), [docs/TECH_STACK.md](TECH_STACK.md), the [brand skill](../.agents/skills/brand/SKILL.md), and the approved visual direction ([mockup-4-final-hybrid.html](mockups/mockup-4-final-hybrid.html)) into an execution plan.

### Confirmed Decisions
- **Stage-change entries on Contact timeline**: Shown on both the Deal timeline and its linked main Contact's timeline (plus Dashboard Recent Activity).
- **Editing a Contact's Organization while linked to Deals**: Warns the user and unlinks affected Deals (`contact_id = NULL`) on save.
- **Styling**: **Tailwind CSS v4** (`tailwindcss` + `@tailwindcss/vite`) with `@theme` brand tokens.
- **Reopening a `Won`/`Lost` deal**: Retains its existing `close_date` (flagged `Late` if strictly before today).

---

## 1. Files that change

### Root & Cross-Platform Scripts
- **NEW** `package.json` — npm workspace (`frontend/`) plus cross-platform scripts: `dev`, `test`, `seed`, and devDependencies (`@playwright/test`).
- **NEW** `pyproject.toml` & `uv.lock` — Python `3.12` project config and locked dependencies (`fastapi`, `uvicorn[standard]`, `pydantic`, `sqlalchemy`, `pytest`, `httpx`).
- **NEW** `scripts/dev.mjs` — Starts FastAPI (`8000`) and Vite (`5173`) together with clean `SIGINT`/`SIGTERM` shutdown on Mac, Linux, and Windows.
- **NEW** `scripts/seed.mjs` — Runs `uv run python -m app.seed --reset` to wipe and re-seed sample data relative to today.
- **NEW** `scripts/test.mjs` — Orchestrates `pytest`, `vitest run`, and Playwright E2E sequentially using an isolated temp SQLite database; exits non-zero on any failure.

### Backend (`backend/`)
- **NEW** `backend/app/__init__.py`
- **NEW** `backend/app/config.py` — Loads `DATABASE_URL` / `ACCOUNTABLE_DB_PATH` (defaults to `backend/data/accountable.db`), CORS origins, and local date fallback.
- **NEW** `backend/app/db.py` — SQLAlchemy Core engine, connection listener enabling `PRAGMA foreign_keys=ON` on SQLite, transaction helper, and `init_db()` (creates tables and auto-seeds once when `app_meta.initialized` is absent).
- **NEW** `backend/app/schema.py` — SQLAlchemy Core `MetaData` table definitions: `app_meta`, `organizations`, `contacts`, `deals`, `activities` (with CHECK constraints, FKs, and indexes).
- **NEW** `backend/app/schemas.py` — Pydantic request/response models, validation (whole-dollar `value >= 0`, `0 <= probability <= 100`, valid stages/statuses/activity types, safe `http`/`https` website normalization, `YYYY-MM-DD` date checks).
- **NEW** `backend/app/seed.py` — Relative-date sample data generator (10 orgs, 25 contacts, 25 deals, ~50 activities incl. overdue/upcoming/future follow-ups, late deals, 12-month won/lost history, and read-only `stage_change` entries) plus `--reset` CLI entry point.
- **NEW** `backend/app/services/__init__.py`
- **NEW** `backend/app/services/common.py` — Shared stage constants (`STAGE_ORDER`, `OPEN_STAGES`, `STAGE_DEFAULT_PROB`), date parsing, expected revenue rounding, and `is_late` logic.
- **NEW** `backend/app/services/organizations.py` — Org list/search/sort with counts & open value, detail payload, CRUD, and transactional cascade delete.
- **NEW** `backend/app/services/contacts.py` — Contact list/search/status-filter/sort, detail payload, CRUD, unlink-on-org-change transaction, and delete (unlink deals, delete direct activities).
- **NEW** `backend/app/services/deals.py` — Deal list/search/stage-filter/sort, org/contact consistency check, stage default probability & Won/Lost close date rules, automatic `stage_change` insertion, dense position re-indexing, atomic `/move`, and delete cascade.
- **NEW** `backend/app/services/activities.py` — Manual activity CRUD, `409` read-only guard on `is_system` entries, follow-up completion toggle, and merged Contact/Deal timeline queries.
- **NEW** `backend/app/services/dashboard.py` — 12-month rolling won revenue/count series, 5-stage funnel (`New`→`Won`, excluding `Lost`), overdue/upcoming (14-day) follow-ups, KPI summary, and latest 15 recent activities.
- **NEW** `backend/app/routers/{health,dashboard,organizations,contacts,deals,pipeline,activities}.py` — FastAPI route handlers delegating cleanly to services.
- **NEW** `backend/app/main.py` — FastAPI app factory, lifespan DB initialization, CORS middleware, router mounting, consistent error JSON format.
- **NEW** `backend/tests/conftest.py` — Isolated temp SQLite fixture, TestClient, and helper builders.
- **NEW** `backend/tests/test_*.py` — Backend unit and API integration tests (detailed in Section 4).

### Frontend (`frontend/`)
- **NEW** `frontend/package.json` — Workspace package (`react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, `@tanstack/react-table`, `recharts`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `lucide-react`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/*`, `jsdom`, `vite`, `typescript`).
- **NEW** `frontend/index.html`, `frontend/vite.config.ts` (`@tailwindcss/vite` plugin, dev proxy `/api` → `http://127.0.0.1:8000` + Vitest config), `frontend/tsconfig.json`.
- **NEW** `frontend/src/main.tsx` — Local `@fontsource/*` imports, QueryClientProvider, RouterProvider.
- **NEW** `frontend/src/index.css` — Tailwind CSS v4 (`@import "tailwindcss";`) with `@theme` brand tokens (light mode `#F0F4F5`, white borderless rounded panels, Midnight `#073B4C`, accessible darkened text tokens, font families, `tabular-nums` utility rules, zero single-edge borders, zero top-edge divider).
- **NEW** `frontend/src/api/client.ts` & `frontend/src/api/{dashboard,organizations,contacts,deals,activities}.ts` — Typed fetch wrappers sending browser local `?today=YYYY-MM-DD`.
- **NEW** `frontend/src/lib/format.ts` — `formatUSD`, `formatDate`, `formatDateTime`, `getLocalToday`, `normalizeWebsiteUrl`, `expectedRevenue`, `isDealLate`.
- **NEW** `frontend/src/lib/stages.ts` — Stage ordering, colors, text contrast pairs, default probabilities, contact status metadata.
- **NEW** `frontend/src/components/AppShell.tsx` — Floating top pill navigation bar (from `mockup-4-final-hybrid.html`), brand badge, active Midnight pill, `+ Add deal` Sea Green CTA.
- **NEW** `frontend/src/components/{DataTable,Modal,ConfirmDialog,Badge,Button,ErrorBanner,EmptyState}.tsx` — Shared reusable UI primitives built on `@tanstack/react-table`.
- **NEW** `frontend/src/components/{OrgFormModal,ContactFormModal,DealFormModal,ActivityForm,ActivityTimeline}.tsx` — Record modals (incl. Org-change unlink warning on Contacts, duplicate-friendly dropdown context labels, stage→probability auto-default with manual override tracking) and unified timeline component.
- **NEW** `frontend/src/pages/DashboardPage.tsx` — Executive Dashboard (Midnight hero card, 3 light KPI tiles, centered 5-stage funnel, Recharts `LineChart` + `BarChart`, interactive overdue/upcoming follow-ups, recent activity).
- **NEW** `frontend/src/pages/{OrganizationsPage,OrganizationDetailPage}.tsx`
- **NEW** `frontend/src/pages/{ContactsPage,ContactDetailPage}.tsx`
- **NEW** `frontend/src/pages/{DealsPage,DealDetailPage}.tsx`
- **NEW** `frontend/src/pages/PipelinePage.tsx` — Recessed `#E6EEF0` 6-track `@dnd-kit` board, open-only white summary strip, tinted stage headers (`exp` on open, `closed` on Won/Lost), draggable white deal cards with click-through & late badges, drop-anywhere column handling, optimistic move + rollback, per-column `+ Add deal`.
- **NEW** `frontend/src/App.tsx` — Routes for all 5 sections and 3 detail views plus global `+ Add deal` modal.
- **NEW** `frontend/src/test/setup.ts` & `frontend/src/**/*.test.{ts,tsx}` — Vitest unit/component tests (detailed in Section 4).

### End-to-End Tests (`e2e/`)
- **NEW** `e2e/playwright.config.ts` — Uses `channel: 'chrome'`, dedicated test ports, starts backend (`ACCOUNTABLE_DB_PATH` pointing to temp DB, auto-seeded) and frontend, fails on uncaught errors.
- **NEW** `e2e/tests/{dashboard,organizations,contacts,deals,pipeline,activities,persistence}.spec.ts` — Full browser workflows matching `intent.md` criteria.

### Documentation
- **MODIFY** `docs/spec.md` — Clean up stale `228px` sidebar wording in §10 Issue #11 to match the selected floating top pill layout, and finalize §2 Styling row to Tailwind CSS v4 (`@tailwindcss/vite`).
- **MODIFY** `docs/STATUS.md` — Add clear non-technical instructions to run (`npm run dev`), reset sample data (`npm run seed`), and run tests (`npm test`), plus completion status.
- **UNCHANGED** `README.md`, `docs/intent.md`, `assets/accountable.jpg`, `course/`.

---

## 2. Order of work

### Phase 1 — Foundation & Tooling
- Create root `package.json` (workspace `frontend/`), `pyproject.toml` (Python `3.12`), and lock dependencies with `uv lock` and `npm install`.
- Add cross-platform scripts `scripts/dev.mjs`, `scripts/seed.mjs`, and `scripts/test.mjs`.
- Scaffold `backend/app/{config,db,main}.py` with `GET /api/health` and SQLAlchemy Core `PRAGMA foreign_keys=ON`.
- Scaffold `frontend/` (Vite + React + TS), install libraries, Tailwind CSS v4 (`@tailwindcss/vite`), and `@fontsource/*` fonts, and configure brand `@theme` tokens in `frontend/src/index.css` matching `mockup-4-final-hybrid.html`.
- **Gate**: `npm run dev` boots both servers cleanly and frontend renders a branded shell reading `/api/health` with zero console errors or CDN requests.

### Phase 2 — Schema, Seed Data & Domain Services
- Implement `backend/app/schema.py` (`app_meta`, `organizations`, `contacts`, `deals`, `activities` + constraints/indexes) and `backend/app/schemas.py`.
- Implement `backend/app/seed.py` with relative local dates (`10` orgs, `25` contacts incl. unassigned, `25` deals across all 6 stages incl. late/due-today/12-month won & lost, `~50` activities incl. overdue/upcoming/future/done follow-ups & read-only `stage_change` entries) and `app_meta` initialization guard.
- Implement service modules (`common`, `organizations`, `contacts`, `deals`, `activities`, `dashboard`).
- **Gate**: `npm run seed` populates a fresh DB cleanly; restarting does not re-seed an intentionally emptied DB.

### Phase 3 — REST API Routers & Backend Verification
- Wire all FastAPI routers (`dashboard`, `organizations`, `contacts`, `deals`, `pipeline`, `activities`) with consistent JSON errors (`400`, `404`, `409`, `422`) and `?today=YYYY-MM-DD` support.
- Write and run the full `pytest` suite covering constraints, business rules, transitions, cascade/unlink deletes, merged timelines, and dashboard math.
- **Gate**: `uv run pytest` passes 100%; OpenAPI docs at `/docs` match `docs/spec.md` §5.

### Phase 4 — Shared Frontend Shell & Reusable Primitives
- Implement `index.css` Tailwind v4 `@theme` tokens, `api/*`, `lib/{format,stages}.ts`, and `AppShell.tsx` (floating top pill nav, no top-edge divider).
- Build reusable `DataTable` (`@tanstack/react-table` with search, sortable headings, optional filter slot), `Modal`, `ConfirmDialog`, `Badge`, `EmptyState`, `ErrorBanner`, `ActivityTimeline`, and `ActivityForm`.
- Build `OrgFormModal`, `ContactFormModal` (with unlink warning when changing/clearing org on linked contact), and `DealFormModal` (duplicate-friendly dropdown labels, stage→default probability sync + `probability_overridden` tracking, auto-clear mismatched contact when org changes).
- **Gate**: Shared primitives compile cleanly under strict TypeScript and Vitest unit tests pass for formatters, stage logic, modals, and timeline rendering.

### Phase 5 — Core Record Pages & Detail Views
- Build `OrganizationsPage` + `OrganizationDetailPage` (contacts & deals lists, scoped `+ Add` buttons, cascade delete dialog with live counts).
- Build `ContactsPage` (status filter pills: All / Lead / Qualified / Customer) + `ContactDetailPage` (linked deals, unified timeline showing direct + deal-surfaced activities with source Deal pill, unlink/direct-delete confirmation dialog).
- Build `DealsPage` (stage filter synced with `?stage=` URL query param so Dashboard funnel clicks pre-filter, late badge, expected revenue) + `DealDetailPage` (summary card, activity logging, timeline showing read-only stage changes, delete confirmation dialog).
- **Gate**: Full CRUD, search, sort, filter, click-through, activity logging, and delete dialogs work end-to-end against live FastAPI backend.

### Phase 6 — Dashboard & Pipeline Board
- Build `DashboardPage` matching `mockup-4-final-hybrid-dashboard.png`: Midnight `#073B4C` focal hero card, 3 light KPI tiles, centered 5-stage funnel (clicking links to `/deals?stage=...`), Recharts `LineChart` (won revenue 12 mo) & `BarChart` (deals won 12 mo), interactive Overdue + Upcoming (14-day) follow-ups with inline mark-done and click-through, and latest 15 recent activities.
- Build `PipelinePage` matching `mockup-4-final-hybrid-pipeline.png`: open-only summary strip, 6 recessed `#E6EEF0` tracks, softly tinted stage headers (`exp` on open, `closed` on Won/Lost), floating white `@dnd-kit` deal cards (drop anywhere in column, cross-column & within-column reorder, pointer activation constraint so name click opens detail page, optimistic move + rollback, per-column `+ Add deal`).
- **Gate**: Every metric updates immediately on moves/won deals/follow-ups; positions persist across page reload; all 6 tracks fit side-by-side at `1440px`.

### Phase 7 — E2E Automation, Visual Audit & Documentation
- Configure `e2e/playwright.config.ts` with `channel: 'chrome'` and isolated temp SQLite DB, and implement all Playwright specs.
- Run `npm test` (pytest + vitest + Playwright) and verify zero failures and zero mutations to `backend/data/accountable.db`.
- Walk through every screen in real Chrome like a salesperson (including stopping and restarting `npm run dev` to prove persistence, verifying offline fonts/zero external requests, checking every console log, and visually comparing Dashboard & Pipeline against `mockup-4-final-hybrid-*.png`).
- Update `docs/spec.md` §10 Issue #11 and `docs/STATUS.md` with clear run/seed/test instructions.
- **Gate**: All automated tests pass, visual/manual browser audit complete with zero console errors, `docs/STATUS.md` updated.

---

## 3. Risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | **SQLite foreign keys are OFF by default per connection** | `ON DELETE CASCADE` / `SET NULL` silently fail, leaving orphan rows or deleting wrong records. | Attach SQLAlchemy `connect` listener running `PRAGMA foreign_keys=ON` on every SQLite connection **and** perform cascade/unlink steps explicitly in one transaction inside services; assert zero orphans in `pytest`. |
| 2 | **`@dnd-kit` drag vs. click-through & empty-column drops** | Clicking a deal title accidentally starts a drag; dropping into whitespace below cards in a column fails to move the deal; positions drift or duplicate. | Configure `PointerSensor` with `activationConstraint: { distance: 6 }`, register every column track itself as a `useDroppable` container, compute drop index cleanly on drag end, and re-index dense `0..n-1` positions transactionally on the backend. |
| 3 | **Local browser date vs. UTC midnight drift** | Deals due today or follow-ups due today get misclassified as `Late` or `Overdue` for several hours depending on timezone (e.g., IST +05:30). | Store `close_date` and `follow_up_date` as plain `YYYY-MM-DD` strings; frontend always sends browser local `?today=YYYY-MM-DD`; backend falls back to `date.today()`. |
| 4 | **Stage change + manual probability / Won-Lost close date edge cases** | Editing stage and probability together overwrites the user's manual number; reordering or editing a Won deal accidentally overwrites `close_date` or logs a fake stage change. | Track `probability_overridden` flag on `DealFormModal`; only log `stage_change` and auto-set `close_date` when `old_stage != new_stage`. Never touch `close_date` on same-column reorder. |
| 5 | **Editing a Contact's Organization while linked to Deals** | Leaves a Deal pointing to a Contact from another Organization, violating `intent.md`'s integrity rule. | Backend validates Deal `contact.organization_id == deal.organization_id`; Edit Contact modal checks `linked_deal_count`, warns user before save, and unlinks mismatched deals transactionally on update. |
| 6 | **Cross-platform scripts (`dev` / `test` / `seed`)** | Bash-only env prefixes, `&`, or `python3` break on Windows; Ctrl+C leaves orphan `uvicorn` processes holding port `8000`. | Implement orchestration in pure Node (`scripts/*.mjs`) using `child_process.spawn`, passing env vars via object, calling `uv` directly, and tearing down child process trees on exit. |
| 7 | **Offline requirement vs. external fonts/icons** | Runtime requests to Google Fonts fail offline and cause font flicker or console errors. | Bundle `Instrument Sans`, `Instrument Serif`, and `JetBrains Mono` via `@fontsource/*` and icons via `lucide-react`; verify zero external requests in E2E/manual network check. |
| 8 | **Brand guideline regressions** | Single-edge borders (`border-l`, `border-b` headers), heavy gradients, low-contrast `#06D6A0`/`#FFC145` small text, or exclamation marks slip in during implementation. | Define centralized Tailwind v4 `@theme` tokens in `frontend/src/index.css`, use darkened text variants (`#046C52`, `#8A5A00`, `#A63D1F`, `#B8294B`), and explicitly check copy & visuals in Phase 7 audit against `mockup-4-final-hybrid-*.png`. |
| 9 | **Expected revenue rounding drift** | Whole-dollar display of column sums vs. board header sum can differ by `$1` when deals have fractional expected revenue (e.g., `$1,001 * 25% = $250.25`). | Sum unrounded exact values on backend and round only for display; document behavior in tests and assert exact math matches `spec.md`. |
| 10 | **Auto-seed resurrecting deleted data** | If startup seeds whenever `organizations` is empty, intentionally deleting all orgs silently restores sample data on restart. | Gate auto-seed strictly on missing `app_meta` row (`key='initialized'`), written inside both auto-seed and `npm run seed`. |
| 11 | **Recharts inside Vitest/jsdom** | `ResponsiveContainer` logs zero-width warnings or crashes in headless jsdom unit tests. | Mock `ResponsiveContainer` dimensions in Vitest setup and verify real chart rendering in Playwright/Chrome. |
| 12 | **Test DB accidentally touching user data** | Running `npm test` overwrites `backend/data/accountable.db`. | E2E config and `pytest` fixtures explicitly inject an isolated temp `ACCOUNTABLE_DB_PATH` (and E2E refuses to run against default DB path). |
| 13 | **Stale sidebar note in `docs/spec.md` §10 Issue #11** | Future readers see conflicting `228px` sidebar mention after choosing the top pill nav. | Clean up that line during Phase 7 (or earlier) to match `mockup-4-final-hybrid.html`. |
| 14 | **Future Supabase/Postgres portability** | SQLite-specific raw SQL or date functions block migration later. | Use SQLAlchemy Core expressions only (no raw SQL except SQLite's `PRAGMA foreign_keys=ON` listener) and read `DATABASE_URL` cleanly from env. |

---

## 4. Proof

### A. Backend Unit & Integration Tests (`pytest` — `backend/tests/`)
1. **Health & DB Init (`test_db_and_seed.py`)**
   - `GET /api/health` returns `200 {"status": "ok"}`.
   - `PRAGMA foreign_keys` is enabled on connections.
   - Fresh DB auto-seeds once (`10` orgs, `25` contacts, `25` deals, `~50` activities) and writes `app_meta.initialized`.
   - Deleting all organizations and re-running `init_db()` does **not** re-seed.
   - `seed --reset` restores sample counts with dates relative to today (overdue `< today`, upcoming `today..+14d`, >14d future, late open deals, 1 due today, 12-month won/lost spread).
2. **Organizations (`test_organizations.py`)**
   - Create/read/update/delete, required `name` validation (`422`), duplicate names allowed.
   - Safe website URL normalization (adds `https://` when omitted; rejects `javascript:` scheme).
   - Search (`q`) and sorting (`name`, `industry`, `contact_count`, `deal_count`, `open_deal_value`).
   - Detail payload includes linked contacts, deals (with `is_late`), and accurate `delete_impact` counts.
   - Deleting an Organization cascades to its Contacts, Deals, and all their Activities, leaving other orgs untouched.
3. **Contacts (`test_contacts.py`)**
   - Create/read/update/delete, optional `organization_id`, duplicate emails allowed, status validation (`lead|qualified|customer`).
   - Search (`q`), status filter, sorting.
   - Editing a Contact's `organization_id` (changing or clearing) unlinks it from previously linked Deals while keeping Deal-owned Activities intact.
   - Deleting a Contact sets `deals.contact_id = NULL`, keeps Deals and Deal-owned Activities, and deletes Activities owned directly by that Contact.
   - Contact timeline merges direct activities + linked Deal activities ordered `occurred_at DESC, id DESC` with `source_deal_name`.
4. **Deals & Pipeline (`test_deals_and_pipeline.py`)**
   - Create requires `name` and `organization_id`; rejects `value < 0`, `probability` outside `0..100`, invalid stage, or `contact_id` belonging to a different organization (`400`).
   - Creating a deal directly in `Won` or `Lost` defaults `close_date` to today if omitted.
   - Default probabilities applied per stage (`10/25/50/75/100/0`); manual probability kept when editing non-stage fields.
   - Changing stage via `PUT /api/deals/{id}` applies new default unless `probability_overridden=true`; moving to `Won`/`Lost` sets `close_date = today`; logs read-only `stage_change` entry (`Moved from X to Y`).
   - Reopening a `Won`/`Lost` deal retains its existing `close_date` (immediately flagged `is_late = true` if before today); editing non-stage fields of a `Won`/`Lost` deal causes no spurious stage-change entry or `close_date` overwrite.
   - `POST /api/deals/{id}/move` within same column persists dense `position` (`0..n-1`) without altering `probability`, `close_date`, or creating a `stage_change` entry.
   - `POST /api/deals/{id}/move` across columns updates stage, resets probability to default, sets `close_date = today` for `Won`/`Lost`, logs `stage_change`, re-indexes both columns, and returns updated totals.
   - `GET /api/pipeline` returns all 6 columns in fixed order, open-only header totals, `expected_revenue = null` for `Won`/`Lost`, and exact `is_late` boundary (`< today` true, `== today` false, `NULL` false, closed false).
   - Deleting a Deal deletes its Activities and re-indexes remaining Deals in its stage.
   - Stage filter, search (`q`), and sort work on `GET /api/deals`.
5. **Activities (`test_activities.py`)**
   - Create manual activity (`note|call|email`) requires exactly one owner (`contact_id` XOR `deal_id`).
   - Update and delete succeed for manual activities; return `409 Conflict` for `is_system=true` `stage_change` entries.
   - `PATCH /api/activities/{id}/follow-up` toggles done/undone; returns `409` for system entries or activities without `follow_up_date`.
   - Clearing `follow_up_date` resets `follow_up_done = false`.
6. **Dashboard (`test_dashboard.py`)**
   - Rolling 12-month `monthly_won` returns 12 ordered months including current month, matching `Won` deals by `close_date` (excludes older than 12 months and `Lost`).
   - `funnel` contains exactly 5 stages (`New`→`Won`, excludes `Lost`).
   - `overdue_follow_ups` (`< today`), `upcoming_follow_ups` (`today..today+14`), excludes done items and items `> today+14`.
   - `open_pipeline_value`, `expected_revenue` (exact sum rounded for display), `late_deal_count`, and `recent_activity` (max 15, newest first, includes `stage_change`) match seeded and mutated data.
   - Expected revenue rounding edge case tested (e.g., `$1,001 * 25%`).

### B. Frontend Unit & Component Tests (`vitest` — `frontend/src/`)
1. **Formatters & Date Helpers (`format.test.ts`)**: `formatUSD` (`$0`, `$12,500`, rounds display cleanly), `expectedRevenue`, `isDealLate` (strict `< today`, `== today`, `null`, closed stages), `normalizeWebsiteUrl`, `getLocalToday`.
2. **Stage Metadata (`stages.test.ts`)**: fixed 6-stage order, default probabilities (`10/25/50/75/100/0`), open vs. closed flags, accessible brand color mappings.
3. **Reusable Table & Dialogs (`DataTable.test.tsx`, `ConfirmDialog.test.tsx`)**: search filtering, heading click ascending/descending sort, status/stage filter integration, exact linked-record impact copy in delete confirmation dialogs (org cascade, contact unlink, deal cascade).
4. **Forms & Validation (`DealFormModal.test.tsx`, `ContactFormModal.test.tsx`)**: stage change updates probability to default and allows manual override; changing deal org clears mismatched contact; contact org change shows warning with linked deal count; duplicate org/contact labels render distinguishing context.
5. **Timeline (`ActivityTimeline.test.tsx`)**: newest-first order, manual entries expose Edit/Delete/Done controls, `stage_change` entries are read-only with no Edit/Delete controls, deal-surfaced entries on Contact timeline display source Deal badge.
6. **Follow-ups & KPI Display (`DashboardPage.test.tsx`)**: overdue/upcoming grouping, inline mark-done triggers mutation and updates counts, whole-USD formatting, empty state messages with zero exclamation marks.

### C. End-to-End Browser Tests (`@playwright/test`, installed Chrome, isolated DB — `e2e/tests/`)
1. **`dashboard.spec.ts`**: Fresh start lands on `/` with seeded KPIs, line chart SVG, bar chart SVG, 5-stage funnel (no `Lost`), clicking a funnel stage navigates to `/deals?stage=...` pre-filtered, overdue & upcoming follow-ups, recent activity, zero console/page errors, and zero external network requests (offline check).
2. **`organizations.spec.ts`**: Add org (incl. duplicate name), search, sort, open detail page showing linked records, test scoped `+ Add contact` / `+ Add deal` pre-filled with that org, edit org, cancel delete then confirm cascade delete verifying warning copy and removal of org + its contacts + deals.
3. **`contacts.spec.ts`**: Add lead (without org, default status `lead`), qualified contact, and customer (incl. duplicate email), filter by status, search, sort, open detail page, verify editing org warns & unlinks deals, delete contact verifying deals & deal activities remain intact while direct contact activities are deleted.
4. **`deals.spec.ts`**: Add deal (verify org required & contact dropdown scoped to org), filter by stage (incl. `?stage=` URL param), search, sort, confirm late badge on past-due open deal (and not on due-today or `Won`/`Lost` deals), edit stage via form (confirm probability update, `Won` close date set to today, read-only `stage_change` logged), delete deal verifying activities removed.
5. **`pipeline.spec.ts`**: Verify all 6 columns (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`), open-only header totals, `Won`/`Lost` omit expected revenue and never show late badges. Drag card across columns (verify probability reset, `Won`/`Lost` close date set to today, header & column totals update immediately, stage-change logged, reflected in Deals table). Drag card within same column (verify order persists after full page reload, no fake stage-change entry). Add deal directly inside a column (starts at that stage).
6. **`activities.spec.ts`**: Log call/note/email with overdue and upcoming follow-up dates directly on a **Contact** *and* on a **Deal** (default `occurred_at` = local now); confirm Deal activity (and stage change) appears newest-first on both Deal timeline and linked Contact timeline; edit & delete a manual activity; confirm `stage_change` entry has no edit/delete controls; on Dashboard verify follow-up appears in correct group, click through to its Deal/Contact, and mark it done straight from Dashboard (disappears & persists after reload).
7. **`persistence.spec.ts`**: Create/modify records across sections, perform full page reload, verify Dashboard KPIs match mutated data (deal moved to `Won` updates won revenue/count/charts/funnel; new follow-up updates counts).

### D. Manual Real-Browser Verification (per `intent.md` Criterion #8)
- Start cleanly with `npm run dev` on an empty DB (verify auto-seed) and test `npm run seed` reset.
- Walk through every section and detail view visually in Chrome at `1440×900` and `1280×800`, comparing Dashboard & Pipeline against [mockup-4-final-hybrid-dashboard.png](mockups/mockup-4-final-hybrid-dashboard.png) and [mockup-4-final-hybrid-pipeline.png](mockups/mockup-4-final-hybrid-pipeline.png).
- Verify persistence across stopping and restarting `npm run dev`.
- Confirm zero console errors, zero exclamation marks in UI copy, whole-USD formatting everywhere, no single-edge borders/top-edge divider, and zero external CDN requests in DevTools Network tab.

---

## 5. Traceability matrix

Maps every requirement in [docs/spec.md](spec.md) and [docs/intent.md](intent.md) to the delivery phase, verification proof, and status.

| ID | Spec Ref | Requirement / Deliverable | Phase | Proof (Unit / E2E / Check) | Status |
|---|---|---|---|---|---|
| `T-01` | `spec §2` / `intent #1` | Cross-platform `npm run dev`, `npm run seed`, `npm test` (Mac/Linux/Windows) + Python 3.12 `uv` + npm workspace | Phase 1 | Phase 1 gate; Phase 7 full `npm test` & manual restart | Planned |
| `T-02` | `spec §2` / `intent` | Offline runtime (zero CDN requests; bundled `@fontsource/*` fonts & `lucide-react` icons) | Phase 1 | `dashboard.spec.ts` network assertion; manual DevTools check | Planned |
| `T-03` | `spec §2–3` | SQLAlchemy Core schema (`app_meta`, `organizations`, `contacts`, `deals`, `activities`, no raw SQL except `PRAGMA foreign_keys=ON`), defaults (`lead`, `New`), indexes, CHECK & XOR owner constraints, `DATABASE_URL` / `ACCOUNTABLE_DB_PATH` | Phase 1–2 | `test_db_and_seed.py`, `test_deals_and_pipeline.py`, `test_activities.py`, raw-SQL grep check | Planned |
| `T-04` | `spec §2, §8` / `intent #1, #2` | Relative-date sample data (`10` orgs, `25` contacts incl. unassigned, `25` deals across 6 stages, `~50` activities) + one-time auto-seed via `app_meta.initialized` | Phase 2 | `test_db_and_seed.py`; manual empty-DB start & `npm run seed` reset | Planned |
| `T-05` | `spec §4` / `intent #4` | Stage default probabilities (`10/25/50/75/100/0`), manual override kept until stage change (`probability_overridden`), `Won`/`Lost` auto `close_date = today`, reopen retains `close_date` | Phase 2–3, 5 | `test_deals_and_pipeline.py`, `DealFormModal.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts` | Planned |
| `T-06` | `spec §4` / `intent #6` | Whole-USD integer storage & formatting (`$0`, `$12,500`); exact unrounded expected revenue sum rounded for display | Phase 2–4 | `test_dashboard.py`, `format.test.ts`, `DashboardPage.test.tsx`, manual visual audit | Planned |
| `T-07` | `spec §4` / `intent #4` | Late deal rule (open + `close_date < local_today`, strict boundary) & browser local `?today=YYYY-MM-DD` | Phase 2–6 | `test_deals_and_pipeline.py`, `test_dashboard.py`, `format.test.ts`, `deals.spec.ts` | Planned |
| `T-08` | `spec §4` / `intent #3` | Contact/Org consistency (Deal contact must belong to org; editing Contact org warns & unlinks deals) | Phase 2–5 | `test_deals_and_pipeline.py`, `test_contacts.py`, `ContactFormModal.test.tsx`, `contacts.spec.ts` | Planned |
| `T-09` | `spec §4, §10` / `intent #3` | Duplicate Organization names & Contact emails allowed, with distinguishing context in dropdowns | Phase 2–5 | `test_organizations.py`, `test_contacts.py`, `DealFormModal.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts` | Planned |
| `T-10` | `spec §4` / `intent #2` | Transactional delete semantics & confirmation dialogs (Org cascade; Contact unlink keeping deal activities & deleting direct activities; Deal cascade + re-index) | Phase 2–5 | `test_organizations.py`, `test_contacts.py`, `test_deals_and_pipeline.py`, `ConfirmDialog.test.tsx`, `organizations/contacts/deals.spec.ts` | Planned |
| `T-11` | `spec §4` / `intent #5` | Timelines newest-first; Contact timeline merges direct + linked Deal activities (with source Deal pill) | Phase 2–5 | `test_contacts.py`, `ActivityTimeline.test.tsx`, `activities.spec.ts` | Planned |
| `T-12` | `spec §4` / `intent #5` | Automatic read-only `stage_change` entries (`is_system=true`, `409` on edit/delete/toggle, hidden UI actions) on both drag and Edit Deal form | Phase 2–6 | `test_deals_and_pipeline.py`, `test_activities.py`, `ActivityTimeline.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts`, `activities.spec.ts` | Planned |
| `T-13` | `spec §4` / `intent #5` | Follow-ups (`overdue < today`, `upcoming today..+14d`, `>14d` hidden from Dashboard, clearing date resets done, mark done inline) | Phase 2–6 | `test_activities.py`, `test_dashboard.py`, `DashboardPage.test.tsx`, `activities.spec.ts` | Planned |
| `T-14` | `spec §3, §10` | Safe website URL normalization (`http://` / `https://` only; reject `javascript:`) | Phase 2–4 | `test_organizations.py`, `format.test.ts` | Planned |
| `T-15` | `spec §5` | Full REST API contract (`/health`, `/dashboard`, `/organizations`, `/contacts`, `/deals`, `/deals/{id}/move`, `/pipeline`, `/activities`), computed list counts/values, & consistent JSON error codes | Phase 3 | Full `backend/tests/test_*.py` suite & `/docs` OpenAPI check | Planned |
| `T-16` | `spec §6` / `brand` | Tailwind CSS v4 `@theme` brand tokens, light mode (`#F0F4F5` / `#FFFFFF` / `#073B4C`), accessible darkened text, 6-stage palette, zero single-edge borders/top divider/gradients/exclamation marks | Phase 1, 4, 7 | `DashboardPage.test.tsx`; Phase 7 visual & copy audit vs `mockup-4-final-hybrid-*.png` | Planned |
| `T-17` | `spec §7` | Floating top pill navigation shell (5 tabs, active Midnight pill, Sea Green `+ Add deal` button, no sidebar) | Phase 4 | Phase 4 gate; Phase 7 visual audit at `1440×900` and `1280×800` | Planned |
| `T-18` | `spec §7` / `intent #2, #3` | Organizations list (search, sort, add/edit/delete, row click-through) & Detail (linked contacts, deals, scoped `+ Add`) | Phase 5 | `DataTable.test.tsx`, `organizations.spec.ts` | Planned |
| `T-19` | `spec §7` / `intent #2, #3` | Contacts list (search, sort, status filter, add/edit/delete, row click-through) & Detail (org link, linked deals, activity form, merged timeline) | Phase 5 | `DataTable.test.tsx`, `ContactFormModal.test.tsx`, `contacts.spec.ts`, `activities.spec.ts` | Planned |
| `T-20` | `spec §7` / `intent #2, #3, #4` | Deals list (search, sort, stage filter + `?stage=` URL sync, late badge, add/edit/delete, row click-through) & Detail (summary, expected revenue, activity form, timeline) | Phase 5 | `DataTable.test.tsx`, `DealFormModal.test.tsx`, `deals.spec.ts`, `dashboard.spec.ts`, `activities.spec.ts` | Planned |
| `T-21` | `spec §7` / `intent #6, #7` | Executive Dashboard (Midnight hero card, 3 KPI tiles, centered 5-stage funnel excl. `Lost` w/ `/deals?stage=` click-through, Recharts `LineChart` won revenue 12 mo, `BarChart` deals won 12 mo, interactive follow-ups w/ click-through, latest 15 recent activity) | Phase 6 | `test_dashboard.py`, `DashboardPage.test.tsx`, `dashboard.spec.ts`, `persistence.spec.ts` | Planned |
| `T-22` | `spec §7` / `intent #4` | Recessed-track 6-column Pipeline (`@dnd-kit`, open-only summary strip, `exp` on open / `closed` on Won & Lost, drop-anywhere + reorder persistence, click-through vs drag constraint, optimistic update + rollback, per-column `+ Add deal`) | Phase 6 | `test_deals_and_pipeline.py`, `pipeline.spec.ts`, `persistence.spec.ts` | Planned |
| `T-23` | `spec §9` / `TECH_STACK` | Isolated test database for `pytest` and Playwright (`channel: 'chrome'`); `npm test` never mutates `backend/data/accountable.db` | Phase 1, 3, 7 | `scripts/test.mjs`, `conftest.py`, `playwright.config.ts`, Phase 7 `npm test` run | Planned |
| `T-24` | `spec §9, §10` / `intent #8` | Real-browser end-to-end walkthrough, persistence across server restart, clean `spec.md` §2 Tailwind + §10 Issue #11, updated `docs/STATUS.md` run docs | Phase 7 | Manual Chrome walkthrough + zero console errors + `docs/STATUS.md` | Planned |
