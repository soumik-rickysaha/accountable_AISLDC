import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders linked-record impact copy and handles cancel/confirm", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Delete Northwind Freight?"
        description="Deleting Northwind Freight will also delete 3 contacts, 2 deals, and 4 activity records."
        confirmLabel="Delete organization"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    expect(
      screen.getByText(/also delete 3 contacts, 2 deals, and 4 activity records/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await user.click(
      screen.getByRole("button", { name: "Delete organization" }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
