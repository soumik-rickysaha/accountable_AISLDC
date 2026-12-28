import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createActivity,
  deleteActivity,
  toggleActivityFollowUp,
  updateActivity,
} from "../api/activities";
import { fetchContacts } from "../api/contacts";
import { deleteDeal, fetchDeal, updateDeal } from "../api/deals";
import { fetchOrganizations } from "../api/organizations";
import { ActivityForm } from "../components/ActivityForm";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { LateBadge, StageBadge } from "../components/Badge";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DealFormModal } from "../components/DealFormModal";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatShortDate, formatUSD } from "../lib/format";
import { STAGE_META } from "../lib/stages";

export function DealDetailPage() {
  const { id } = useParams();
  const dealId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["deal", dealId],
    queryFn: () => fetchDeal(dealId),
    enabled: Number.isFinite(dealId),
  });

  const orgsQuery = useQuery({
    queryKey: ["organizations", ""],
    queryFn: () => fetchOrganizations(),
  });

  const contactsQuery = useQuery({
    queryKey: ["contacts", "", "all"],
    queryFn: () => fetchContacts(),
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["deal", dealId] });
    queryClient.invalidateQueries({ queryKey: ["deals"] });
    queryClient.invalidateQueries({ queryKey: ["pipeline"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["organizations"] });
    queryClient.invalidateQueries({ queryKey: ["contacts"] });
  }

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateDeal>[1]) =>
      updateDeal(dealId, payload),
    onSuccess: invalidateAll,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteDeal(dealId),
    onSuccess: () => {
      invalidateAll();
      navigate("/deals");
    },
    onError: (err) => {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete deal.",
      );
    },
  });

  if (detailQuery.isError) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/deals"
          className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to deals
        </Link>
        <ErrorBanner
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Deal not found."
          }
        />
      </div>
    );
  }

  const deal = detailQuery.data;
  if (!deal) {
    return (
      <div className="rounded-[22px] bg-surface p-8 text-ink-muted shadow-[var(--shadow-card)]">
        Loading deal...
      </div>
    );
  }

  const stageMeta = STAGE_META[deal.stage];

  return (
    <div className="flex flex-col gap-5">
      <Link
        to="/deals"
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-ink-muted hover:text-midnight"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to deals
      </Link>

      <section className="rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-bold tracking-[-0.03em] text-midnight">
                {deal.name}
              </h1>
              <StageBadge stage={deal.stage} />
              {deal.is_late && <LateBadge />}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-ink-muted">
              {deal.organization && (
                <Link
                  to={`/organizations/${deal.organization.id}`}
                  className="font-semibold text-cerulean-text hover:underline"
                >
                  {deal.organization.name}
                </Link>
              )}
              {deal.contact ? (
                <Link
                  to={`/contacts/${deal.contact.id}`}
                  className="text-midnight hover:text-cerulean-text hover:underline"
                >
                  Main contact: {deal.contact.name}
                </Link>
              ) : (
                <span>No main contact</span>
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

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">Value</p>
            <p className="mono mt-1 text-[24px] font-semibold text-midnight">
              {formatUSD(deal.value)}
            </p>
          </div>
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">
              Probability
            </p>
            <p className="mono mt-1 text-[24px] font-semibold text-midnight">
              {deal.probability}%
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${deal.probability}%`,
                  backgroundColor: deal.is_late ? "#EF476F" : stageMeta.color,
                }}
              />
            </div>
          </div>
          <div className="rounded-2xl bg-page p-4">
            <p className="text-[12px] font-semibold text-ink-muted">
              Expected revenue
            </p>
            <p className="mono mt-1 text-[24px] font-semibold text-sea-green-text">
              {deal.expected_revenue != null
                ? formatUSD(deal.expected_revenue)
                : "Closed"}
            </p>
          </div>
          <div
            className={`rounded-2xl p-4 ${
              deal.is_late ? "bg-raspberry-soft" : "bg-page"
            }`}
          >
            <p className="text-[12px] font-semibold text-ink-muted">
              {stageMeta.isOpen ? "Expected close date" : "Close date"}
            </p>
            <p
              className={`mono mt-1 text-[20px] font-semibold ${
                deal.is_late ? "text-raspberry-text" : "text-midnight"
              }`}
            >
              {formatShortDate(deal.close_date, true)}
            </p>
          </div>
        </div>
      </section>

      {actionError && <ErrorBanner message={actionError} />}

      <section className="flex flex-col gap-4 rounded-[22px] bg-surface p-6 shadow-[var(--shadow-card)]">
        <div>
          <h2 className="text-[16px] font-bold text-midnight">Timeline</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            {deal.contact
              ? `Activities logged here also appear on ${deal.contact.name}'s timeline.`
              : "Manual activities and automatic read-only stage changes."}
          </p>
        </div>

        <ActivityForm
          dealId={deal.id}
          onSubmit={async (payload) => {
            setActionError(null);
            await createActivity(payload);
            invalidateAll();
          }}
        />

        <ActivityTimeline
          entries={deal.timeline}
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

      <DealFormModal
        open={editOpen}
        deal={deal}
        organizations={orgsQuery.data ?? []}
        contacts={contactsQuery.data ?? []}
        onClose={() => setEditOpen(false)}
        onSubmit={async (payload) => {
          await updateMutation.mutateAsync(payload);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${deal.name}?`}
        description={`Deleting ${deal.name} will also delete ${deal.delete_impact.activity_count} ${deal.delete_impact.activity_count === 1 ? "activity record" : "activity records"} logged on this deal.`}
        confirmLabel="Delete deal"
        isLoading={deleteMutation.isPending}
        error={deleteError}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
