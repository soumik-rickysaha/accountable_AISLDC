import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OrgFormModal } from "./OrgFormModal";

describe("OrgFormModal", () => {
  it("validates blank name and unsafe website URLs, normalizes domain, and resets on reopen", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const { rerender } = render(
      <OrgFormModal open onClose={onClose} onSubmit={onSubmit} />,
    );

    // Whitespace-only name shows alert
    await user.type(screen.getByLabelText("Name *"), "   ");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Organization name is required.",
    );
    expect(onSubmit).not.toHaveBeenCalled();

    // Unsafe website shows alert
    await user.clear(screen.getByLabelText("Name *"));
    await user.type(screen.getByLabelText("Name *"), "Acme");
    await user.type(screen.getByLabelText("Website"), "javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Website must use http:// or https://.",
    );
    expect(onSubmit).not.toHaveBeenCalled();

    // Valid domain normalizes to https://
    await user.clear(screen.getByLabelText("Website"));
    await user.type(screen.getByLabelText("Website"), "acme.example.com");
    await user.type(screen.getByLabelText("Industry"), "Logistics");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Acme",
      website: "https://acme.example.com",
      industry: "Logistics",
      notes: null,
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Closing & reopening resets inputs and errors
    rerender(<OrgFormModal open={false} onClose={onClose} onSubmit={onSubmit} />);
    rerender(<OrgFormModal open onClose={onClose} onSubmit={onSubmit} />);
    expect(screen.getByLabelText("Name *")).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("closes on Escape and Close dialog button", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<OrgFormModal open onClose={onClose} onSubmit={vi.fn()} />);

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
