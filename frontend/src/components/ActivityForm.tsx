import { useState, type FormEvent } from "react";
import type { ActivityPayload, TimelineEntry } from "../api/types";
import {
  getLocalDateTimeInputValue,
  toIsoFromLocalDateTimeInput,
  toLocalDateTimeInputFromIso,
} from "../lib/format";
import type { ManualActivityType } from "../lib/stages";
import { Button } from "./Button";

interface ActivityFormProps {
  contactId?: number;
  dealId?: number;
  initialEntry?: TimelineEntry | null;
  onCancel?: () => void;
  onSubmit: (payload: ActivityPayload) => Promise<void>;
}

const INPUT_CLASS =
  "w-full rounded-xl bg-surface px-3.5 py-2 text-[13.5px] text-midnight placeholder:text-ink-muted/70 focus:outline-none";

export function ActivityForm({
  contactId,
  dealId,
  initialEntry,
  onCancel,
  onSubmit,
}: ActivityFormProps) {
  const [type, setType] = useState<ManualActivityType>(
    initialEntry && initialEntry.type !== "stage_change"
      ? initialEntry.type
      : "note",
  );
  const [description, setDescription] = useState(
    initialEntry?.description ?? "",
  );
  const [occurredAt, setOccurredAt] = useState(
    initialEntry
      ? toLocalDateTimeInputFromIso(initialEntry.occurred_at)
      : getLocalDateTimeInputValue(),
  );
  const [followUpDate, setFollowUpDate] = useState(
    initialEntry?.follow_up_date ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = description.trim();
    if (!trimmed) {
      setError("Activity description is required.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        type,
        contact_id: contactId,
        deal_id: dealId,
        description: trimmed,
        occurred_at: toIsoFromLocalDateTimeInput(occurredAt),
        follow_up_date: followUpDate.trim() || null,
      });
      if (!initialEntry) {
        setDescription("");
        setOccurredAt(getLocalDateTimeInputValue());
        setFollowUpDate("");
        setType("note");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save activity.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-[16px] bg-page/70 p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor={initialEntry ? `act-type-${initialEntry.id}` : "act-type"}
            className="mb-1 block text-[11.5px] font-semibold text-ink-muted"
          >
            Type
          </label>
          <select
            id={initialEntry ? `act-type-${initialEntry.id}` : "act-type"}
            value={type}
            onChange={(e) => setType(e.target.value as ManualActivityType)}
            className={`${INPUT_CLASS} bg-surface`}
          >
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        </div>
        <div>
          <label
            htmlFor={
              initialEntry ? `act-occurred-${initialEntry.id}` : "act-occurred"
            }
            className="mb-1 block text-[11.5px] font-semibold text-ink-muted"
          >
            When it happened
          </label>
          <input
            id={
              initialEntry ? `act-occurred-${initialEntry.id}` : "act-occurred"
            }
            type="datetime-local"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            className={`${INPUT_CLASS} mono bg-surface`}
            required
          />
        </div>
        <div>
          <label
            htmlFor={
              initialEntry ? `act-followup-${initialEntry.id}` : "act-followup"
            }
            className="mb-1 block text-[11.5px] font-semibold text-ink-muted"
          >
            Follow-up date
          </label>
          <input
            id={
              initialEntry ? `act-followup-${initialEntry.id}` : "act-followup"
            }
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            className={`${INPUT_CLASS} mono bg-surface`}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={initialEntry ? `act-desc-${initialEntry.id}` : "act-desc"}
          className="mb-1 block text-[11.5px] font-semibold text-ink-muted"
        >
          Description
        </label>
        <textarea
          id={initialEntry ? `act-desc-${initialEntry.id}` : "act-desc"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Summary of the call, note, or email"
          className={`${INPUT_CLASS} bg-surface resize-y`}
          required
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-raspberry-soft px-3 py-2 text-[12.5px] font-medium text-raspberry-text"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        {onCancel && (
          <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={saving}>
          {saving
            ? "Saving..."
            : initialEntry
              ? "Save activity"
              : "Log activity"}
        </Button>
      </div>
    </form>
  );
}
