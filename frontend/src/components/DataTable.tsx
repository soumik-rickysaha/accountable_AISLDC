import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { EmptyState } from "./EmptyState";

interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  filterSlot?: ReactNode;
  actionSlot?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  initialSorting?: SortingState;
}

export function DataTable<T>({
  data,
  columns,
  searchPlaceholder = "Search...",
  searchValue,
  onSearchChange,
  filterSlot,
  actionSlot,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter, or add a new record.",
  initialSorting = [],
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [internalFilter, setInternalFilter] = useState("");
  const isControlledSearch =
    searchValue !== undefined && onSearchChange !== undefined;

  const table = useReactTable({
    data,
    columns,
    defaultColumn: {
      sortDescFirst: false,
    },
    state: {
      sorting,
      globalFilter: isControlledSearch ? "" : internalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setInternalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="rounded-[22px] bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={isControlledSearch ? searchValue : internalFilter}
              onChange={(e) =>
                isControlledSearch
                  ? onSearchChange(e.target.value)
                  : setInternalFilter(e.target.value)
              }
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-64 rounded-full bg-page py-2 pr-4 pl-10 text-[13.5px] text-midnight placeholder:text-ink-muted/75 focus:bg-track focus:outline-none sm:w-72"
            />
          </div>
          {filterSlot}
        </div>
        {actionSlot && <div className="flex items-center gap-2">{actionSlot}</div>}
      </div>

      {rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-y-1.5 text-left">
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDir = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className="px-3.5 py-2 text-[12px] font-semibold text-ink-muted first:rounded-l-xl last:rounded-r-xl"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex cursor-pointer items-center gap-1 rounded text-left font-semibold text-ink-muted transition-colors hover:text-midnight"
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                            {sortDir === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-midnight" />
                            ) : sortDir === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5 text-midnight" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-45" />
                            )}
                          </button>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="bg-page/60 transition-colors hover:bg-track/85"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="px-3.5 py-3 text-[13.5px] align-middle first:rounded-l-[14px] last:rounded-r-[14px]"
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
