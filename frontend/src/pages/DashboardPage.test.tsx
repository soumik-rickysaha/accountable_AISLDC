import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as activitiesApi from "../api/activities";
import * as dashboardApi from "../api/dashboard";
import type { DashboardData } from "../api/types";
import { DashboardPage } from "./DashboardPage";

const MOCK_DASH: DashboardData = {
  today: "2026-06-15",
  summary: {
    open_deal_count: 2,
    open_pipeline_value: 50000,
    expected_revenue: 25000,
    late_deal_count: 1,
    won_12m_count: 1,
    won_12m_revenue: 30000,
    overdue_follow_up_count: 1,
    upcoming_follow_up_count: 1,
    lost_deal_count: 1,
    lost_deal_value: 10000,
  },
  monthly_won: [
    { month: "2026-05", label: "May 26", deal_count: 0, revenue: 0 },
    { month: "2026-06", label: "Jun 26", deal_count: 1, revenue: 30000 },
  ],
  funnel: [
    { stage: "New", deal_count: 1, total_value: 20000, expected_revenue: 2000 },
    { stage: "Qualified", deal_count: 0, total_value: 0, expected_revenue: 0 },
    { stage: "Proposal", deal_count: 1, total_value: 30000, expected_revenue: 15000 },
    { stage: "Negotiation", deal_count: 0, total_value: 0, expected_revenue: 0 },
    { stage: "Won", deal_count: 1, total_value: 30000, expected_revenue: null },
  ],
  overdue_follow_ups: [
    {
      id: 101,
      type: "call",
      description: "Send pricing sheet",
      occurred_at: "2026-06-10T10:00:00Z",
      follow_up_date: "2026-06-12",
      follow_up_done: false,
      is_system: false,
      target_type: "deal",
      target_id: 7,
      target_name: "Northwind Deal",
      organization_name: "Northwind",
    },
  ],
  upcoming_follow_ups: [
    {
      id: 102,
      type: "email",
      description: "Confirm kickoff",
      occurred_at: "2026-06-14T10:00:00Z",
      follow_up_date: "2026-06-18",
      follow_up_done: false,
      is_system: false,
      target_type: "contact",
      target_id: 3,
      target_name: "Maya Patel",
      organization_name: "Northwind",
    },
  ],
  recent_activity: [],
};

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders KPIs in whole USD, funnel links excluding Lost, and marks follow-up done", async () => {
    const user = userEvent.setup();
    vi.spyOn(dashboardApi, "fetchDashboard").mockResolvedValue(MOCK_DASH);
    const toggleSpy = vi
      .spyOn(activitiesApi, "toggleActivityFollowUp")
      .mockResolvedValue({} as never);

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("$50,000")).toBeInTheDocument();
    });

    expect(screen.getByText("$25,000")).toBeInTheDocument();
    expect(screen.getByText("1 overdue")).toBeInTheDocument();
    expect(screen.getByText("1 upcoming")).toBeInTheDocument();

    // Funnel links to /deals?stage=Proposal
    const propLink = screen.getByRole("link", { name: /Proposal/i });
    expect(propLink).toHaveAttribute("href", "/deals?stage=Proposal");

    // No exclamation marks in rendered copy
    expect(container.textContent).not.toContain("!");

    // Mark overdue follow-up done
    await user.click(
      screen.getByRole("button", { name: 'Mark "Send pricing sheet" done' }),
    );
    expect(toggleSpy).toHaveBeenCalledWith(101, true);
  });

  it("shows empty state message without exclamation marks when no follow-ups due", async () => {
    vi.spyOn(dashboardApi, "fetchDashboard").mockResolvedValue({
      ...MOCK_DASH,
      summary: {
        ...MOCK_DASH.summary,
        overdue_follow_up_count: 0,
        upcoming_follow_up_count: 0,
      },
      overdue_follow_ups: [],
      upcoming_follow_ups: [],
    });

    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("No follow-ups due")).toBeInTheDocument();
    });
    expect(container.textContent).not.toContain("!");
  });
});
