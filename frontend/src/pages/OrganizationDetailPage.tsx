import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createContact, fetchContacts } from "../api/contacts";
import { createDeal } from "../api/deals";
import {
  deleteOrganization,
  fetchOrganization,
  fetchOrganizations,
  updateOrganization,
} from "../api/organizations";
import { LateBadge, StageBadge, StatusBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactFormModal } from "../components/ContactFormModal";
import { DealFormModal } from "../components/DealFormModal";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { OrgFormModal } from "../components/OrgFormModal";
import {
  formatDisplayDomain,
  formatShortDate,
  formatUSD,
  normalizeWebsiteUrl,
} from "../lib/format";

export function OrganizationDetailPage() {
  const { id } = useParams();
  const orgId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [addDealOpen, setAddDealOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["organization", orgId],
    queryFn: () => fetchOrganization(orgId),
    enabled: Number.isFinite(orgId),
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts", "", "all"],
    queryFn: () => fetchContacts(),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateOrganization>[1]) =>
      updateOrganization(orgId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization", orgId] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteOrganization(orgId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate("/organizations");
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete organization.",
      );
    },
  });

  const addContactMutation = useMutation({
    mutationFn: createContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization", orgId] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });

  const addDealMutation = useMutation({
    mutationFn: createDeal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization", orgId] });
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["deals"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  if (detailQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/organizations"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to organizations
        </Link>
        <ErrorBanner
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Organization not found."
          }
        />
      </div>
    );
  }

  const org = detailQuery.data;
  if (!org) {
    return (
      <div className="rounded-[22px] bg-surface p-8 text-ink-muted shadow-[var(--shadow-card)]">
        Loading organization...
      </div>
    );
  }

  const safeWebsite = normalizeWebsiteUrl(org.website);

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/organizations"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to organizations
      </Link>

      <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-bold tracking-[-0.03em] text-midnight">
                {org.name}
              </h1>
              {org.industry && (
                <span className="rounded-full bg-slate-soft px-3 py-1 text-[11.5px] font-bold text-midnight">
                  {org.industry}
                </span>
              )}
            </div>
            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-fit items-center gap-1 text-[13.5px] font-medium text-cerulean-text hover:underline"
              >
                {formatDisplayDomain(safeWebsite)}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {org.notes && (
              <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink-muted">
                {org.notes}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">Contacts</p>
            <p className="mono mt-1 text-[24px] font-semibold text-midnight">
              {org.contact_count}
            </p>
          </div>
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">Deals</p>
            <p className="mono mt-1 text-[24px] font-semibold text-midnight">
              {org.deal_count}
            </p>
          </div>
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">
              Open deal value
            </p>
            <p className="mono mt-1 text-[24px] font-semibold text-midnight">
              {formatUSD(org.open_deal_value)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-midnight">Contacts</h2>
            <Button size="sm" onClick={() => setAddContactOpen(true)}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              Add contact
            </Button>
          </div>

          {org.contacts.length === 0 ? (
            <EmptyState
              title="No contacts yet"
              description="Add a person associated with this organization."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {org.contacts.map((c) => (
                <Link
                  key={c.id}
                  to={`/contacts/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-[14px] bg-page p-3.5 transition-colors hover:bg-track"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-midnight">
                      {c.name}
                    </p>
                    <p className="truncate text-[12px] text-ink-muted">
                      {[c.job_title, c.email].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-midnight">Deals</h2>
            <Button size="sm" onClick={() => setAddDealOpen(true)}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              Add deal
            </Button>
          </div>

          {org.deals.length === 0 ? (
            <EmptyState
              title="No deals yet"
              description="Create a deal for this organization to track revenue."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {org.deals.map((d) => (
                <Link
                  key={d.id}
                  to={`/deals/${d.id}`}
                  className="flex items-center justify-between gap-3 rounded-[14px] bg-page p-3.5 transition-colors hover:bg-track"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-[13.5px] font-semibold text-midnight">
                        {d.name}
                      </p>
                      {d.is_late && <LateBadge />}
                    </div>
                    <p className="mono text-[12px] text-ink-muted">
                      {formatShortDate(d.close_date, true)} · {d.probability}%
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="mono text-[13.5px] font-semibold text-midnight">
                      {formatUSD(d.value)}
                    </span>
                    <StageBadge stage={d.stage} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <OrgFormModal
        open={editOpen}
        organization={org}
        onClose={() => setEditOpen(false)}
        onSubmit={async (payload) => {
          await updateMutation.mutateAsync(payload);
        }}
      />

      <ContactFormModal
        open={addContactOpen}
        organizations={orgsQuery.data ?? [org]}
        defaultOrganizationId={org.id}
        onClose={() => setAddContactOpen(false)}
        onSubmit={async (payload) => {
          await addContactMutation.mutateAsync(payload);
        }}
      />

      <DealFormModal
        open={addDealOpen}
        organizations={orgsQuery.data ?? [org]}
        contacts={contactsQuery.data ?? []}
        defaultOrganizationId={org.id}
        onClose={() => setAddDealOpen(false)}
        onSubmit={async (payload) => {
          await addDealMutation.mutateAsync(payload);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${org.name}?`}
        description={`Deleting ${org.name} will also delete ${org.delete_impact.contact_count} ${org.delete_impact.contact_count === 1 ? "contact" : "contacts"}, ${org.delete_impact.deal_count} ${org.delete_impact.deal_count === 1 ? "deal" : "deals"}, and ${org.delete_impact.activity_count} ${org.delete_impact.activity_count === 1 ? "activity record" : "activity records"}.`}
        confirmLabel="Delete organization"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
