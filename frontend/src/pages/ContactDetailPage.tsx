import { ArrowLeft, Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createActivity,
  deleteActivity,
  toggleActivityFollowUp,
  updateActivity,
} from "../api/activities";
import {
  deleteContact,
  fetchContact,
  updateContact,
} from "../api/contacts";
import { fetchOrganizations } from "../api/organizations";
import { ActivityForm } from "../components/ActivityForm";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { LateBadge, StageBadge, StatusBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContactFormModal } from "../components/ContactFormModal";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatShortDate, formatUSD } from "../lib/format";

export function ContactDetailPage() {
  const { id } = useParams();
  const contactId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["contact", contactId],
    queryFn: () => fetchContact(contactId),
    enabled: Number.isFinite(contactId),
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["contact", contactId] });
    queryClient.invalidateQueries({ queryKey: ["contacts"] });
    queryClient.invalidateQueries({ queryKey: ["organizations"] });
    queryClient.invalidateQueries({ queryKey: ["deals"] });
    queryClient.invalidateQueries({ queryKey: ["pipeline"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateContact>[1]) =>
      updateContact(contactId, payload),
    onSuccess: invalidateAll,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteContact(contactId),
    onSuccess: () => {
      invalidateAll();
      navigate("/contacts");
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete contact.",
      );
    },
  });

  if (detailQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/contacts"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to contacts
        </Link>
        <ErrorBanner
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Contact not found."
          }
        />
      </div>
    );
  }

  const contact = detailQuery.data;
  if (!contact) {
    return (
      <div className="rounded-[22px] bg-surface p-8 text-ink-muted shadow-[var(--shadow-card)]">
        Loading contact...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/contacts"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to contacts
      </Link>

      <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-bold tracking-[-0.03em] text-midnight">
                {contact.name}
              </h1>
              <StatusBadge status={contact.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-ink-muted">
              {contact.job_title && <span>{contact.job_title}</span>}
              {contact.organization && (
                <Link
                  to={`/organizations/${contact.organization.id}`}
                  className="font-semibold text-cerulean-text hover:underline"
                >
                  {contact.organization.name}
                </Link>
              )}
              {contact.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {contact.email}
                </span>
              )}
              {contact.phone && (
                <span className="mono inline-flex items-center gap-1.5 text-[13px]">
                  <Phone className="h-3.5 w-3.5" />
                  {contact.phone}
                </span>
              )}
            </div>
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
      </section>

      {actionError && <ErrorBanner message={actionError} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.7fr]">
        <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)] h-fit">
          <h2 className="mb-4 text-[16px] font-bold text-midnight">
            Linked deals
          </h2>
          {contact.deals.length === 0 ? (
            <EmptyState
              title="No linked deals"
              description="Assign this contact as the main contact on a deal to see it here."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {contact.deals.map((d) => (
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

        <section className="flex flex-col gap-4 rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
          <div>
            <h2 className="text-[16px] font-bold text-midnight">Timeline</h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              Activities logged directly on this contact and on linked deals
            </p>
          </div>

          <ActivityForm
            contactId={contact.id}
            onSubmit={async (payload) => {
              setActionError(null);
              await createActivity(payload);
              invalidateAll();
            }}
          />

          <ActivityTimeline
            entries={contact.timeline}
            showSourceDeal
            onUpdate={async (actId, payload) => {
              setActionError(null);
              try {
                await updateActivity(actId, payload);
                invalidateAll();
              } catch (err) {
                setActionError(
                  err instanceof Error ? err.message : "Could not update activity.",
                );
              }
            }}
            onDelete={async (actId) => {
              setActionError(null);
              try {
                await deleteActivity(actId);
                invalidateAll();
              } catch (err) {
                setActionError(
                  err instanceof Error ? err.message : "Could not delete activity.",
                );
              }
            }}
            onToggleFollowUp={async (actId, nextDone) => {
              setActionError(null);
              try {
                await toggleActivityFollowUp(actId, nextDone);
                invalidateAll();
              } catch (err) {
                setActionError(
                  err instanceof Error
                    ? err.message
                    : "Could not update follow-up.",
                );
              }
            }}
          />
        </section>
      </div>

      <ContactFormModal
        open={editOpen}
        contact={contact}
        linkedDealCount={contact.delete_impact.linked_deal_count}
        organizations={orgsQuery.data ?? []}
        onClose={() => setEditOpen(false)}
        onSubmit={async (payload) => {
          await updateMutation.mutateAsync(payload);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${contact.name}?`}
        description={`Deleting ${contact.name} will unlink it from ${contact.delete_impact.linked_deal_count} ${contact.delete_impact.linked_deal_count === 1 ? "deal" : "deals"} (keeping those deals and their activities) and delete ${contact.delete_impact.direct_activity_count} ${contact.delete_impact.direct_activity_count === 1 ? "activity record" : "activity records"} logged directly on this contact.`}
        confirmLabel="Delete contact"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
