import type { ColumnDef } from "@tanstack/react-table";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DataTable } from "./DataTable";

interface Row {
  name: string;
  value: number;
}

const COLUMNS: ColumnDef<Row, unknown>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "value", header: "Value" },
];

const DATA: Row[] = [
  { name: "Bravo", value: 200 },
  { name: "Alpha", value: 500 },
  { name: "Charlie", value: 100 },
];

describe("DataTable", () => {
  it("filters rows via search box and sorts ascending/descending", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        data={DATA}
        columns={COLUMNS}
        searchPlaceholder="Search items..."
        initialSorting={[{ id: "name", desc: false }]}
      />,
    );

    const rowsInitial = screen.getAllByRole("row").slice(1);
    expect(rowsInitial[0]).toHaveTextContent("Alpha");

    // Sort by Value
    await user.click(screen.getByRole("button", { name: "Value" }));
    const rowsAsc = screen.getAllByRole("row").slice(1);
    expect(rowsAsc[0]).toHaveTextContent("Charlie");

    // Reverse sort
    await user.click(screen.getByRole("button", { name: "Value" }));
    const rowsDesc = screen.getAllByRole("row").slice(1);
    expect(rowsDesc[0]).toHaveTextContent("Alpha");

    // Filter
    await user.type(screen.getByPlaceholderText("Search items..."), "bravo");
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Bravo")).toBeInTheDocument();
  });

  it("shows empty state when no rows match", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        data={DATA}
        columns={COLUMNS}
        emptyTitle="No matches"
      />,
    );
    await user.type(screen.getByPlaceholderText("Search..."), "zzzzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });
});
