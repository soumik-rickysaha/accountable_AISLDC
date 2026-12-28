import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("renders all 5 navigation links, highlights active route, and triggers global Add deal", async () => {
    const user = userEvent.setup();
    const onAddDeal = vi.fn();

    render(
      <MemoryRouter initialEntries={["/deals"]}>
        <Routes>
          <Route element={<AppShell onAddDeal={onAddDeal} />}>
            <Route path="/" element={<div>Dashboard view</div>} />
            <Route path="/organizations" element={<div>Orgs view</div>} />
            <Route path="/contacts" element={<div>Contacts view</div>} />
            <Route path="/deals" element={<div>Deals view</div>} />
            <Route path="/pipeline" element={<div>Pipeline view</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    const dealsLink = screen.getByRole("link", { name: "Deals" });
    expect(dealsLink).toHaveAttribute("aria-current", "page");

    for (const label of [
      "Dashboard",
      "Organizations",
      "Contacts",
      "Deals",
      "Pipeline",
    ]) {
      expect(screen.getByRole("link", { name: label })).toBeInTheDocument();
    }

    await user.click(screen.getByRole("link", { name: "Pipeline" }));
    expect(screen.getByText("Pipeline view")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pipeline" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onAddDeal).toHaveBeenCalledTimes(1);
  });
});
