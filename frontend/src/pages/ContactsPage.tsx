import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  createContact,
  deleteContact,
  fetchContact,
  fetchContacts,
  updateContact,
} from "../api/contacts";
import { fetchOrganizations } from "../api/organizations";
import type { Contact, ContactPayload } from "../api/types";
import { StatusBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactFormModal } from "../components/ContactFormModal";
import { DataTable } from "../components/DataTable";
import { ErrorBanner } from "../components/ErrorBanner";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

export function ContactsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    contact: Contact;
    linkedDealCount: number;
    directActivityCount: number;
  } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const contactsQuery = useQuery({
    queryKey: ["contacts", search, statusFilter],
    queryFn: () => fetchContacts({ q: search, status: statusFilter }),
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: ContactPayload) => {
      if (editing) {
        return updateContact(editing.id, payload);
      }
      return createContact(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteContact(id),
    onSuccess: () => {
      setDeleteTarget(null);
      setDeleteError(null);
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete contact.",
      );
    },
  });

  async function requestDelete(contact: Contact) {
    setDeleteError(null);
    try {
      const detail = await fetchContact(contact.id);
      setDeleteTarget({
        contact,
        linkedDealCount: detail.delete_impact.linked_deal_count,
        directActivityCount: detail.delete_impact.direct_activity_count,
      });
    } catch {
      setDeleteTarget({
        contact,
        linkedDealCount: contact.deal_count,
        directActivityCount: 0,
      });
    }
  }

  const columns = useMemo<ColumnDef<Contact, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link
            to={`/contacts/${row.original.id}`}
            className="font-semibold text-midnight hover:text-cerulean-text hover:underline"
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "organization_name",
        header: "Organization",
        cell: ({ row }) =>
          row.original.organization_id && row.original.organization_name ? (
            <Link
              to={`/organizations/${row.original.organization_id}`}
              className="text-midnight hover:text-cerulean-text hover:underline"
            >
              {row.original.organization_name}
            </Link>
          ) : (
            <span className="text-ink-muted">—</span>
          ),
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="text-ink-muted">{row.original.email || "—"}</span>
        ),
      },
      {
        accessorKey: "phone",
        header: "Phone",
        cell: ({ row }) => (
          <span className="mono text-[12.5px] text-ink-muted">
            {row.original.phone || "—"}
          </span>
        ),
      },
      {
        accessorKey: "job_title",
        header: "Job title",
        cell: ({ row }) => (
          <span className="text-ink-muted">
            {row.original.job_title || "—"}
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
            Leads, qualified buyers, and customers
          </p>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-[-0.03em] text-midnight">
            Contacts
          </h1>
        </div>
        <span className="mono rounded-full bg-surface px-3.5 py-1.5 text-[12px] text-ink-muted shadow-[var(--shadow-card)]">
          {contactsQuery.data?.length ?? 0} shown
        </span>
      </div>

      {contactsQuery.isError && (
        <ErrorBanner
          message={
            contactsQuery.error instanceof Error
              ? contactsQuery.error.message
              : "Could not load contacts."
          }
          onRetry={() => contactsQuery.refetch()}
        />
      )}

      <DataTable
        data={contactsQuery.data ?? []}
        columns={columns}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search contacts..."
        initialSorting={[{ id: "name", desc: false }]}
        emptyTitle="No contacts found"
        emptyDescription="Try another search or status filter, or add a new contact."
        filterSlot={
          <div
            role="group"
            aria-label="Filter contacts by status"
            className="inline-flex items-center gap-1 rounded-full bg-page p-1"
          >
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                aria-pressed={statusFilter === tab.value}
                className={[
                  "cursor-pointer rounded-full px-3 py-1 text-[12.5px] font-semibold transition-colors",
                  statusFilter === tab.value
                    ? "bg-midnight text-white"
                    : "text-ink-muted hover:text-midnight",
                ].join(" ")}
              >
                {tab.label}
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
            Add contact
          </Button>
        }
      />

      <ContactFormModal
        open={modalOpen}
        contact={editing}
        organizations={orgsQuery.data ?? []}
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
        title={`Delete ${deleteTarget?.contact.name ?? "contact"}?`}
        description={
          deleteTarget
            ? `Deleting ${deleteTarget.contact.name} will unlink it from ${deleteTarget.linkedDealCount} ${deleteTarget.linkedDealCount === 1 ? "deal" : "deals"} (keeping those deals and their activities) and delete ${deleteTarget.directActivityCount} ${deleteTarget.directActivityCount === 1 ? "activity record" : "activity records"} logged directly on this contact.`
            : ""
        }
        confirmLabel="Delete contact"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.contact.id);
        }}
      />
    </div>
  );
}
