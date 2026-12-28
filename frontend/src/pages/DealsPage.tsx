import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { fetchContacts } from "../api/contacts";
import {
  createDeal,
  deleteDeal,
  fetchDeal,
  fetchDeals,
  updateDeal,
} from "../api/deals";
import { fetchOrganizations } from "../api/organizations";
import type { Deal, DealPayload } from "../api/types";
import { LateBadge, StageBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable } from "../components/DataTable";
import { DealFormModal } from "../components/DealFormModal";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatShortDate, formatUSD } from "../lib/format";
import { STAGE_ORDER } from "../lib/stages";

export function DealsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const stageParam = searchParams.get("stage") || "all";
  const stageFilter = STAGE_ORDER.includes(stageParam as (typeof STAGE_ORDER)[number])
    ? stageParam
    : "all";

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    deal: Deal;
    activityCount: number;
  } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const dealsQuery = useQuery({
    queryKey: ["deals", search, stageFilter],
    queryFn: () => fetchDeals({ q: search, stage: stageFilter }),
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts", "", "all"],
    queryFn: () => fetchContacts(),
  });

  function setStage(nextStage: string) {
    const next = new URLSearchParams(searchParams);
    if (nextStage === "all") {
      next.delete("stage");
    } else {
      next.set("stage", nextStage);
    }
    setSearchParams(next);
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: DealPayload) => {
      if (editing) {
        return updateDeal(editing.id, payload);
      }
      return createDeal(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteDeal(id),
    onSuccess: () => {
      setDeleteTarget(null);
      setDeleteError(null);
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete deal.",
      );
    },
  });

  async function requestDelete(deal: Deal) {
    setDeleteError(null);
    try {
      const detail = await fetchDeal(deal.id);
      setDeleteTarget({
        deal,
        activityCount: detail.delete_impact.activity_count,
      });
    } catch {
      setDeleteTarget({ deal, activityCount: 0 });
    }
  }

  const columns = useMemo<ColumnDef<Deal, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link
            to={`/deals/${row.original.id}`}
            className="font-semibold text-midnight hover:text-cerulean-text hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "organization_name",
        header: "Organization",
        cell: ({ row }) => (
          <Link
            to={`/organizations/${row.original.organization_id}`}
            className="text-midnight hover:text-cerulean-text hover:underline"
          >
            {row.original.organization_name}
          </Link>
        ),
      },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => <StageBadge stage={row.original.stage} />,
      },
      {
        accessorKey: "value",
        header: "Value",
        cell: ({ row }) => (
          <span className="mono font-semibold text-midnight">
            {formatUSD(row.original.value)}
          </span>
        ),
      },
      {
        accessorKey: "probability",
        header: "Probability",
        cell: ({ row }) => (
          <span className="mono text-ink-muted">
            {row.original.probability}%
          </span>
        ),
      },
      {
        accessorKey: "close_date",
        header: "Close date",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span
              className={`mono text-[12.5px] ${
                row.original.is_late
                  ? "font-semibold text-raspberry-text"
                  : "text-ink-muted"
              }`}
            >
              {formatShortDate(row.original.close_date, true)}
            </span>
            {row.original.is_late && <LateBadge />}
          </div>
        ),
      },
      {
        accessorKey: "contact_name",
        header: "Main contact",
        cell: ({ row }) =>
          row.original.contact_id && row.original.contact_name ? (
            <Link
              to={`/contacts/${row.original.contact_id}`}
              className="text-midnight hover:text-cerulean-text hover:underline"
            >
              {row.original.contact_name}
            </Link>
          ) : (
            <span className="text-ink-muted">—</span>
          ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => {
                setEditing(row.original);
                setModalOpen(true);
              }}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-midnight"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => requestDelete(row.original)}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-raspberry-soft hover:text-raspberry-text"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 px-0.5 pt-1">
        <div>
          <p className="font-serif text-[20px] italic leading-tight text-ink-muted">
            Every open, won, and lost opportunity
          </p>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-[-0.03em] text-midnight">
            Deals
          </h1>
        </div>
        <span className="mono rounded-full bg-surface px-3.5 py-1.5 text-[12px] text-ink-muted shadow-[var(--shadow-card)]">
          {dealsQuery.data?.length ?? 0} shown
        </span>
      </div>

      {dealsQuery.isError && (
        <ErrorBanner
          message={
            dealsQuery.error instanceof Error
              ? dealsQuery.error.message
              : "Could not load deals."
          }
          onRetry={() => dealsQuery.refetch()}
        />
      )}

      <DataTable
        data={dealsQuery.data ?? []}
        columns={columns}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search deals..."
        initialSorting={[{ id: "close_date", desc: false }]}
        emptyTitle="No deals found"
        emptyDescription="Try adjusting your search or stage filter, or add a new deal."
        filterSlot={
          <div
            role="group"
            aria-label="Filter deals by stage"
            className="inline-flex flex-wrap items-center gap-1 rounded-full bg-page p-1"
          >
            {["all", ...STAGE_ORDER].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStage(s)}
                aria-pressed={stageFilter === s}
                className={[
                  "cursor-pointer rounded-full px-3 py-1 text-[12.5px] font-semibold transition-colors",
                  stageFilter === s
                    ? "bg-midnight text-white"
                    : "text-ink-muted hover:text-midnight",
                ].join(" ")}
              >
                {s === "all" ? "All" : s}
              </button>
            ))}
          </div>
        }
        actionSlot={
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add deal
          </Button>
        }
      />

      <DealFormModal
        open={modalOpen}
        deal={editing}
        organizations={orgsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSubmit={async (payload) => {
          await saveMutation.mutateAsync(payload);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.deal.name ?? "deal"}?`}
        description={
          deleteTarget
            ? `Deleting ${deleteTarget.deal.name} will also delete ${deleteTarget.activityCount} ${deleteTarget.activityCount === 1 ? "activity record" : "activity records"} logged on this deal.`
            : ""
        }
        confirmLabel="Delete deal"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.deal.id);
        }}
      />
    </div>
  );
}
