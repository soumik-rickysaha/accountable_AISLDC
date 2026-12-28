import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  createOrganization,
  deleteOrganization,
  fetchOrganization,
  fetchOrganizations,
  updateOrganization,
} from "../api/organizations";
import type { Organization, OrganizationPayload } from "../api/types";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable } from "../components/DataTable";
import { ErrorBanner } from "../components/ErrorBanner";
import { OrgFormModal } from "../components/OrgFormModal";
import {
  formatDisplayDomain,
  formatUSD,
  normalizeWebsiteUrl,
} from "../lib/format";

export function OrganizationsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    org: Organization;
    contactCount: number;
    dealCount: number;
    activityCount: number;
  } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const orgsQuery = useQuery({
    queryKey: ["organizations", search],
    queryFn: () => fetchOrganizations({ q: search }),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: OrganizationPayload) => {
      if (editing) {
        return updateOrganization(editing.id, payload);
      }
      return createOrganization(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteOrganization(id),
    onSuccess: () => {
      setDeleteTarget(null);
      setDeleteError(null);
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete organization.",
      );
    },
  });

  async function requestDelete(org: Organization) {
    setDeleteError(null);
    try {
      const detail = await fetchOrganization(org.id);
      setDeleteTarget({
        org,
        contactCount: detail.delete_impact.contact_count,
        dealCount: detail.delete_impact.deal_count,
        activityCount: detail.delete_impact.activity_count,
      });
    } catch {
      setDeleteTarget({
        org,
        contactCount: org.contact_count,
        dealCount: org.deal_count,
        activityCount: 0,
      });
    }
  }

  const columns = useMemo<ColumnDef<Organization, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link
            to={`/organizations/${row.original.id}`}
            className="font-semibold text-midnight hover:text-cerulean-text hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "industry",
        header: "Industry",
        cell: ({ row }) => (
          <span className="text-ink-muted">
            {row.original.industry || "—"}
          </span>
        ),
      },
      {
        accessorKey: "website",
        header: "Website",
        cell: ({ row }) => {
          const safeUrl = normalizeWebsiteUrl(row.original.website);
          if (!safeUrl) return <span className="text-ink-muted">—</span>;
          return (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-cerulean-text hover:underline"
            >
              {formatDisplayDomain(safeUrl)}
              <ExternalLink className="h-3 w-3" />
            </a>
          );
        },
      },
      {
        accessorKey: "contact_count",
        header: "Contacts",
        cell: ({ row }) => (
          <span className="mono font-medium text-midnight">
            {row.original.contact_count}
          </span>
        ),
      },
      {
        accessorKey: "deal_count",
        header: "Deals",
        cell: ({ row }) => (
          <span className="mono font-medium text-midnight">
            {row.original.deal_count}
          </span>
        ),
      },
      {
        accessorKey: "open_deal_value",
        header: "Open value",
        cell: ({ row }) => (
          <span className="mono font-semibold text-midnight">
            {formatUSD(row.original.open_deal_value)}
          </span>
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
            Accounts and companies
          </p>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-[-0.03em] text-midnight">
            Organizations
          </h1>
        </div>
        <span className="mono rounded-full bg-surface px-3.5 py-1.5 text-[12px] text-ink-muted shadow-[var(--shadow-card)]">
          {orgsQuery.data?.length ?? 0} total
        </span>
      </div>

      {orgsQuery.isError && (
        <ErrorBanner
          message={
            orgsQuery.error instanceof Error
              ? orgsQuery.error.message
              : "Could not load organizations."
          }
          onRetry={() => orgsQuery.refetch()}
        />
      )}

      <DataTable
        data={orgsQuery.data ?? []}
        columns={columns}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search organizations..."
        initialSorting={[{ id: "name", desc: false }]}
        emptyTitle="No organizations found"
        emptyDescription="Add an organization to track its contacts and deals."
        actionSlot={
          <Button
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Add organization
          </Button>
        }
      />

      <OrgFormModal
        open={modalOpen}
        organization={editing}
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
        title={`Delete ${deleteTarget?.org.name ?? "organization"}?`}
        description={
          deleteTarget
            ? `Deleting ${deleteTarget.org.name} will also delete ${deleteTarget.contactCount} ${deleteTarget.contactCount === 1 ? "contact" : "contacts"}, ${deleteTarget.dealCount} ${deleteTarget.dealCount === 1 ? "deal" : "deals"}, and ${deleteTarget.activityCount} ${deleteTarget.activityCount === 1 ? "activity record" : "activity records"}.`
            : ""
        }
        confirmLabel="Delete organization"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.org.id);
        }}
      />
    </div>
  );
}
