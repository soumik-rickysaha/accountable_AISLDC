import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Contact, Organization } from "../api/types";
import { DealFormModal } from "./DealFormModal";

const ORGS: Organization[] = [
  {
    id: 1,
    name: "Acme",
    industry: "Logistics",
    website: null,
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 1,
    deal_count: 0,
    open_deal_value: 0,
  },
  {
    id: 2,
    name: "Acme",
    industry: "Retail",
    website: null,
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 1,
    deal_count: 0,
    open_deal_value: 0,
  },
];

const CONTACTS: Contact[] = [
  {
    id: 10,
    name: "Maya Patel",
    email: "maya@acme-log.com",
    phone: null,
    job_title: "VP Ops",
    organization_id: 1,
    organization_name: "Acme",
    status: "qualified",
    deal_count: 0,
    created_at: "",
    updated_at: "",
  },
  {
    id: 20,
    name: "Maya Patel",
    email: "maya@acme-retail.com",
    phone: null,
    job_title: "Buyer",
    organization_id: 2,
    organization_name: "Acme",
    status: "lead",
    deal_count: 0,
    created_at: "",
    updated_at: "",
  },
];

describe("DealFormModal", () => {
  it("shows distinguishing context for duplicate org/contact labels and tracks probability override", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <DealFormModal
        open
        organizations={ORGS}
        contacts={CONTACTS}
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByRole("option", { name: "Acme (Logistics)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Acme (Retail)" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Name *"), "Fleet Deal");
    await user.selectOptions(screen.getByLabelText("Organization *"), "1");
    expect(
      screen.getByRole("option", { name: "Maya Patel (maya@acme-log.com)" }),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Main contact"), "10");

    // Change org -> clears mismatched contact
    await user.selectOptions(screen.getByLabelText("Organization *"), "2");
    expect(screen.getByLabelText("Main contact")).toHaveValue("");

    // Stage change applies default probability
    await user.selectOptions(screen.getByLabelText("Stage"), "Proposal");
    expect(screen.getByLabelText("Probability (%)")).toHaveValue(50);

    // Manual probability override sets flag
    const probInput = screen.getByLabelText("Probability (%)");
    await user.clear(probInput);
    await user.type(probInput, "62");

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Fleet Deal",
        organization_id: 2,
        contact_id: null,
        stage: "Proposal",
        probability: 62,
        probability_overridden: true,
      }),
    );
  });

  it("excludes unassigned contacts, disables contact until org picked, and validates numeric rules", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const contactsWithUnassigned: Contact[] = [
      ...CONTACTS,
      {
        id: 30,
        name: "Unassigned Lead",
        email: "free@example.com",
        phone: null,
        job_title: null,
        organization_id: null,
        organization_name: null,
        status: "lead",
        deal_count: 0,
        created_at: "",
        updated_at: "",
      },
    ];

    render(
      <DealFormModal
        open
        organizations={ORGS}
        contacts={contactsWithUnassigned}
        defaultStage="Won"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    // Default Won sets 100% and today's close date
    expect(screen.getByLabelText("Probability (%)")).toHaveValue(100);
    expect(screen.getByLabelText("Close date")).not.toHaveValue("");
    expect(screen.getByLabelText("Main contact")).toBeDisabled();

    await user.type(screen.getByLabelText("Name *"), "Big Win");
    await user.selectOptions(screen.getByLabelText("Organization *"), "1");
    expect(screen.getByLabelText("Main contact")).toBeEnabled();
    expect(
      screen.queryByRole("option", { name: /Unassigned Lead/ }),
    ).not.toBeInTheDocument();

    // Non-integer value rejected
    const valueInput = screen.getByLabelText("Value (USD)");
    await user.clear(valueInput);
    await user.type(valueInput, "12.5");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSubmit).not.toHaveBeenCalled();

    // Out-of-range probability rejected
    await user.clear(valueInput);
    await user.type(valueInput, "12000");
    const probInput = screen.getByLabelText("Probability (%)");
    await user.clear(probInput);
    await user.type(probInput, "105");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSubmit).not.toHaveBeenCalled();

    // Valid submit succeeds
    await user.clear(probInput);
    await user.type(probInput, "100");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Big Win",
        stage: "Won",
        value: 12000,
        probability: 100,
      }),
    );
  });
});
