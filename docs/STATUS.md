# Accountable Status

## How to run Accountable

These commands work the same on Mac, Linux, and Windows:

- **Start the app**: `npm run dev`
  Opens the backend (`http://127.0.0.1:8000`) and frontend (`http://127.0.0.1:5173`) together. Open `http://127.0.0.1:5173` in your browser to land on the Dashboard. The first time you start with a new database, Accountable automatically creates realistic sample data dated relative to today.
- **Reset to sample data**: `npm run seed`
  Wipes all current records and restores the sample dataset (`10` organizations, `25` contacts, `25` deals, `50` activities) with dates relative to today.
- **Run all tests**: `npm test`
  Runs backend tests (`pytest`), frontend unit tests (`vitest`), and browser end-to-end tests (`@playwright/test` in Chrome) using an isolated temporary database, so your saved data in `backend/data/accountable.db` is never changed.

## What's done so far

- Moved `docs/BRAND.md` into the `brand` project skill at `.agents/skills/brand/SKILL.md`, deleted `docs/BRAND.md`, and removed its line from `AGENTS.md`.
- Installed Anthropic's `frontend-design` skill locally in `.agents/skills/frontend-design/` (recorded in `skills-lock.json`).
- Pointed the `origin` git remote (fetch and push) to `https://github.com/soumik-rickysaha/accountable_AISLDC.git`.
- Clarified ambiguous requirements and updated `docs/intent.md` (deletion behavior, stage probabilities & Won/Lost close dates, 6-column Pipeline totals, record links & shared Deal/Contact activities, read-only stage-change entries, late deal & USD rules, table/dashboard interactions, dashboard windows/funnel, and relative sample data).
- Wrote `docs/spec.md` with MVP requirements, SQLAlchemy Core schema, REST API contract, brand-aligned UI design (using `.agents/skills/brand/SKILL.md`), testing plan, and 14 documented issues/ambiguities with recommended defaults.
- Created 3 interactive HTML mockups of the Dashboard and Pipeline in `docs/mockups/` (`mockup-1-floating-ledger.html`, `mockup-2-command-rail.html`, `mockup-3-split-workbench.html`) following `docs/spec.md` and the `brand` skill, with Playwright screenshots saved beside each HTML (`-dashboard.png` and `-pipeline.png`).
- Updated `docs/spec.md` to use Mockup 2's Dashboard + top pill navigation and Mockup 3's recessed-track Pipeline board, and created the combined mockup `docs/mockups/mockup-4-final-hybrid.html` with Playwright screenshots (`mockup-4-final-hybrid-dashboard.png`, `mockup-4-final-hybrid-pipeline.png`).
- Wrote `docs/plan.md` with 4 sections (Files that change, Order of work in 7 phases, Risks, and Proof covering pytest, Vitest, Playwright E2E, and manual browser verification), confirmed decisions, and Section 5 traceability matrix (`T-01`–`T-24`).
- Implemented the full Accountable MVP across all 7 phases of `docs/plan.md`:
  - **Root tooling & cross-platform scripts**: `package.json` workspace, `pyproject.toml`/`uv.lock` (Python 3.12), `scripts/dev.mjs`, `scripts/seed.mjs`, `scripts/test.mjs`.
  - **Backend (`backend/app/`)**: SQLAlchemy Core schema (`app_meta`, `organizations`, `contacts`, `deals`, `activities`) with `PRAGMA foreign_keys=ON` listener, no raw SQL queries, relative-date `seed.py` with one-time `app_meta.initialized` guard, domain services (URL scheme validation, stage default probabilities + manual override flag, Won/Lost close date rules, retain `close_date` on reopen, automatic read-only `stage_change` entries, dense Pipeline re-indexing, transactional cascade/unlink deletes, merged Contact/Deal timelines, 12-month rolling dashboard & funnel math), and FastAPI routers with `?today=YYYY-MM-DD`.
  - **Frontend (`frontend/src/`)**: React + Vite + TypeScript + Tailwind CSS v4 (`@theme` brand tokens), offline bundled `@fontsource/*` fonts (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono`), `lucide-react` icons, inline SVG favicon, floating top pill navigation shell (no sidebar, no top-edge divider, no single-edge borders), reusable `@tanstack/react-table` `DataTable`, modals, delete confirmation dialogs, unified `ActivityTimeline` & `ActivityForm`, all 5 sections (`Dashboard`, `Organizations`, `Contacts`, `Deals`, `Pipeline`), and 3 detail views.
  - **Dashboard**: Midnight `#073B4C` focal hero card, 3 KPI tiles, centered 5-stage funnel (excluding `Lost`, linking to `/deals?stage=...`), Recharts linear `LineChart` (won revenue 12 mo) & rounded-top `BarChart` (deals won 12 mo), interactive Overdue + Upcoming (14-day) follow-ups with inline mark-done, and latest 15 recent activities.
  - **Pipeline**: 6 recessed `#E6EEF0` `@dnd-kit` tracks with open-only summary strip, `exp` on open / `closed` on Won & Lost, drop-anywhere column handling, optimistic move + rollback, within-column reorder persistence, pointer activation constraint for click-through, and per-column `+ Add deal`.
  - **Automated tests**: `backend/tests/` (`26` pytest tests incl. edge-case 400/404/422, rename propagation, empty dashboard, and +14/+15 day follow-up boundary), `frontend/src/**/*.test.{ts,tsx}` (`25` Vitest tests across 12 files incl. `OrgFormModal`, `ActivityForm`, `ErrorBanner`, and `AppShell`), and `e2e/tests/` (`17` Playwright headed full-window Chrome tests on isolated temp DB incl. full Lead-to-Won lifecycle, Won reopen Late check, bi-directional follow-up sync, simulated 500 error recovery & Pipeline rollback, empty states, modal resets, cross-links, and 1280px scroll).
  - **Visual & browser audit**: Verified every screen in Chrome at `1440×900` and Pipeline at `1280×800` with zero console errors, zero page errors, zero external requests, and zero exclamation marks; fixed chart label clipping/negative spline dip and `1280px` Pipeline track overflow threshold; cleaned up `docs/spec.md` §2 Styling & §10 Issue #11 and marked `T-01`–`T-24` done in `docs/plan.md`.
