import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { TimelineEntry } from "../api/types";
import { ActivityTimeline } from "./ActivityTimeline";

const ENTRIES: TimelineEntry[] = [
  {
    id: 1,
    type: "stage_change",
    contact_id: null,
    deal_id: 10,
    description: "Moved from Proposal to Negotiation",
    occurred_at: "2026-06-15T10:00:00Z",
    follow_up_date: null,
    follow_up_done: false,
    is_system: true,
    created_at: "",
    updated_at: "",
    source_type: "deal",
    source_deal_id: 10,
    source_deal_name: "Enterprise Licensing",
  },
  {
    id: 2,
    type: "call",
    contact_id: 5,
    deal_id: null,
    description: "Discussed rollout schedule",
    occurred_at: "2026-06-14T10:00:00Z",
    follow_up_date: "2026-06-20",
    follow_up_done: false,
    is_system: false,
    created_at: "",
    updated_at: "",
    source_type: "contact",
    source_deal_id: null,
    source_deal_name: null,
  },
];

describe("ActivityTimeline", () => {
  it("hides edit/delete on stage_change entries and renders source deal link", () => {
    render(
      <MemoryRouter>
        <ActivityTimeline
          entries={ENTRIES}
          showSourceDeal
          onUpdate={vi.fn()}
          onDelete={vi.fn()}
          onToggleFollowUp={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Moved from Proposal to Negotiation")).toBeInTheDocument();
    expect(screen.getByText("Read-only")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Deal: Enterprise Licensing" }),
    ).toHaveAttribute("href", "/deals/10");

    // Only the manual call entry has edit/delete buttons
    expect(screen.getAllByRole("button", { name: "Edit activity" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Delete activity" })).toHaveLength(1);
  });
});
