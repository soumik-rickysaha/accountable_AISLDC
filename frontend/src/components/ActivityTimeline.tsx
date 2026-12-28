import { Check, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { ActivityPayload, TimelineEntry } from "../api/types";
import {
  formatDateTime,
  formatShortDate,
  getLocalToday,
} from "../lib/format";
import { ACTIVITY_TYPE_META } from "../lib/stages";
import { ActivityForm } from "./ActivityForm";
import { EmptyState } from "./EmptyState";

interface ActivityTimelineProps {
  entries: TimelineEntry[];
  showSourceDeal?: boolean;
  onUpdate: (
    id: number,
    payload: Omit<ActivityPayload, "contact_id" | "deal_id">,
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onToggleFollowUp: (id: number, nextDone: boolean) => Promise<void>;
}

export function ActivityTimeline({
  entries,
  showSourceDeal = false,
  onUpdate,
  onDelete,
  onToggleFollowUp,
}: ActivityTimelineProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const today = getLocalToday();

  if (entries.length === 0) {
    return (
      <EmptyState
        title="No activity yet"
        description="Log a note, call, or email above to start the timeline."
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {entries.map((entry) => {
        const meta = ACTIVITY_TYPE_META[entry.type];
        const isEditing = editingId === entry.id;
        const isOverdue =
          !entry.follow_up_done &&
          Boolean(entry.follow_up_date) &&
          (entry.follow_up_date ?? "") < today;

        if (isEditing && !entry.is_system) {
          return (
            <ActivityForm
              key={entry.id}
              initialEntry={entry}
              onCancel={() => setEditingId(null)}
              onSubmit={async (payload) => {
                await onUpdate(entry.id, {
                  type: payload.type,
                  description: payload.description,
                  occurred_at: payload.occurred_at,
                  follow_up_date: payload.follow_up_date,
                  follow_up_done: entry.follow_up_done,
                });
                setEditingId(null);
              }}
            />
          );
        }

        return (
          <article
            key={entry.id}
            className="flex flex-col gap-2 rounded-[16px] bg-page p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: meta.dotColor }}
                  aria-hidden="true"
                />
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: meta.softBg,
                    color: meta.textColor,
                  }}
                >
                  {meta.label}
                </span>
                {entry.is_system && (
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                    Read-only
                  </span>
                )}
                {showSourceDeal &&
                  entry.source_type === "deal" &&
                  entry.source_deal_id &&
                  entry.source_deal_name && (
                    <Link
                      to={`/deals/${entry.source_deal_id}`}
                      className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-cerulean-text hover:underline"
                    >
                      Deal: {entry.source_deal_name}
                    </Link>
                  )}
                <span className="mono text-[11.5px] text-ink-muted">
                  {formatDateTime(entry.occurred_at)}
                </span>
              </div>

              {!entry.is_system && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(entry.id)}
                    aria-label="Edit activity"
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-midnight"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(entry.id)}
                    aria-label="Delete activity"
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-ink-muted transition-colors hover:bg-raspberry-soft hover:text-raspberry-text"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <p className="text-[13.5px] leading-relaxed text-midnight">
              {entry.description}
            </p>

            {entry.follow_up_date && (
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    onToggleFollowUp(entry.id, !entry.follow_up_done)
                  }
                  className={[
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                    entry.follow_up_done
                      ? "bg-sea-green-soft text-sea-green-text"
                      : isOverdue
                        ? "bg-raspberry-soft text-raspberry-text"
                        : "bg-marigold-soft text-marigold-text",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "grid h-3.5 w-3.5 place-items-center rounded-full",
                      entry.follow_up_done
                        ? "bg-sea-green text-midnight"
                        : "bg-surface",
                    ].join(" ")}
                  >
                    {entry.follow_up_done && (
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    )}
                  </span>
                  <span className="mono">
                    {entry.follow_up_done
                      ? `Done · ${formatShortDate(entry.follow_up_date)}`
                      : isOverdue
                        ? `Overdue · ${formatShortDate(entry.follow_up_date)}`
                        : `Follow-up · ${formatShortDate(entry.follow_up_date)}`}
                  </span>
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
