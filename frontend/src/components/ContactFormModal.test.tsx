import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Contact, Organization } from "../api/types";
import { ContactFormModal } from "./ContactFormModal";

const ORGS: Organization[] = [
  {
    id: 1,
    name: "Org One",
    industry: "Logistics",
    website: null,
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 1,
    deal_count: 2,
    open_deal_value: 20000,
  },
  {
    id: 2,
    name: "Org Two",
    industry: "Retail",
    website: null,
    notes: null,
    created_at: "",
    updated_at: "",
    contact_count: 0,
    deal_count: 0,
    open_deal_value: 0,
  },
];

const CONTACT: Contact = {
  id: 5,
  name: "Maya Patel",
  email: "maya@one.com",
  phone: null,
  job_title: "VP Ops",
  organization_id: 1,
  organization_name: "Org One",
  status: "qualified",
  deal_count: 2,
  created_at: "",
  updated_at: "",
};

describe("ContactFormModal", () => {
  it("warns when changing organization on a contact linked to deals", async () => {
    const user = userEvent.setup();
    render(
      <ContactFormModal
        open
        contact={CONTACT}
        linkedDealCount={2}
        organizations={ORGS}
        onClose={vi.fn()}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(
      screen.queryByText(/unlink this contact from 2 deals/i),
    ).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Organization"), "2");
    expect(
      screen.getByText(/unlink this contact from 2 deals/i),
    ).toBeInTheDocument();

    // Clearing org also shows warning
    await user.selectOptions(screen.getByLabelText("Organization"), "");
    expect(
      screen.getByText(/unlink this contact from 2 deals/i),
    ).toBeInTheDocument();

    // Reverting back to original org hides warning
    await user.selectOptions(screen.getByLabelText("Organization"), "1");
    expect(
      screen.queryByText(/unlink this contact from 2 deals/i),
    ).not.toBeInTheDocument();
  });

  it("does not warn when linkedDealCount is 0 and validates blank name", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <ContactFormModal
        open
        contact={{ ...CONTACT, deal_count: 0 }}
        linkedDealCount={0}
        organizations={ORGS}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Organization"), "2");
    expect(
      screen.queryByText(/unlink this contact/i),
    ).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText("Name *"));
    await user.type(screen.getByLabelText("Name *"), "   ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Contact name is required.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
