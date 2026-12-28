import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActivityForm } from "./ActivityForm";

describe("ActivityForm", () => {
  it("validates whitespace description, supports type dropdown and follow-up date, and resets after log", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<ActivityForm dealId={7} onSubmit={onSubmit} />);

    // Blank description alert
    await user.type(screen.getByLabelText("Description"), "   ");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Activity description is required.",
    );
    expect(onSubmit).not.toHaveBeenCalled();

    // Valid call with follow-up date
    await user.selectOptions(screen.getByLabelText("Type"), "call");
    await user.clear(screen.getByLabelText("Description"));
    await user.type(
      screen.getByLabelText("Description"),
      "Reviewed pricing schedule",
    );
    await user.type(screen.getByLabelText("Follow-up date"), "2026-07-01");
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "call",
        deal_id: 7,
        description: "Reviewed pricing schedule",
        follow_up_date: "2026-07-01",
      }),
    );

    // Resets form after successful creation
    expect(screen.getByLabelText("Description")).toHaveValue("");
    expect(screen.getByLabelText("Type")).toHaveValue("note");
    expect(screen.getByLabelText("Follow-up date")).toHaveValue("");
  });

  it("calls onCancel in edit mode", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <ActivityForm
        initialEntry={{
          id: 99,
          type: "email",
          contact_id: 1,
          deal_id: null,
          description: "Original email",
          occurred_at: "2026-06-15T10:00:00Z",
          follow_up_date: null,
          follow_up_done: false,
          is_system: false,
          created_at: "",
          updated_at: "",
        }}
        onCancel={onCancel}
        onSubmit={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Type")).toHaveValue("email");
    expect(screen.getByLabelText("Description")).toHaveValue("Original email");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
