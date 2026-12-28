import { Plus } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

interface AppShellProps {
  onAddDeal: () => void;
}

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations", end: false },
  { to: "/contacts", label: "Contacts", end: false },
  { to: "/deals", label: "Deals", end: false },
  { to: "/pipeline", label: "Pipeline", end: false },
];

export function AppShell({ onAddDeal }: AppShellProps) {
  return (
    <div className="min-h-screen bg-page text-midnight">
      <div className="mx-auto flex max-w-[1520px] flex-col gap-6 px-7 pt-5 pb-9">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <NavLink to="/" className="flex items-center gap-2.5">
            <span
              className="grid h-9 w-9 place-items-center rounded-xl bg-midnight"
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="7" cy="17" r="2.5" fill="#06D6A0" />
                <circle cx="12" cy="12" r="2.5" fill="#FFC145" />
                <circle cx="17" cy="7" r="2.5" fill="#F78C6B" />
              </svg>
            </span>
            <span className="text-[18px] font-bold tracking-[-0.025em] text-midnight">
              Accountable
            </span>
          </NavLink>

          <nav
            aria-label="Primary"
            className="inline-flex items-center gap-1 rounded-full bg-surface p-1.5 shadow-[var(--shadow-card)]"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    "rounded-full px-4.5 py-2 text-[13.5px] font-semibold transition-colors",
                    isActive
                      ? "bg-midnight text-white"
                      : "text-ink-muted hover:bg-page hover:text-midnight",
                  ].join(" ")
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="mono hidden rounded-full bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink-muted shadow-[var(--shadow-card)] lg:inline-flex">
              USD
            </span>
            <button
              type="button"
              onClick={onAddDeal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-sea-green px-4.5 py-2.5 text-[13.5px] font-bold text-midnight transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add deal
            </button>
          </div>
        </header>

        <main className="flex flex-col gap-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
