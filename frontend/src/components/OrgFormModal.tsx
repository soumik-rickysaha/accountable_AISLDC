import { useEffect, useState, type FormEvent } from "react";
import type { Organization, OrganizationPayload } from "../api/types";
import { normalizeWebsiteUrl } from "../lib/format";
import { Button } from "./Button";
import { Modal } from "./Modal";

interface OrgFormModalProps {
  open: boolean;
  organization?: Organization | null;
  onClose: () => void;
  onSubmit: (payload: OrganizationPayload) => Promise<void>;
}

const INPUT_CLASS =
  "w-full rounded-xl bg-page px-3.5 py-2.5 text-[13.5px] text-midnight placeholder:text-ink-muted/70 focus:bg-track focus:outline-none";
const LABEL_CLASS = "mb-1.5 block text-[12.5px] font-semibold text-ink-muted";

export function OrgFormModal({
  open,
  organization,
  onClose,
  onSubmit,
}: OrgFormModalProps) {
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(organization?.name ?? "");
    setWebsite(organization?.website ?? "");
    setIndustry(organization?.industry ?? "");
    setNotes(organization?.notes ?? "");
    setError(null);
  }, [open, organization]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Organization name is required.");
      return;
    }

    let normalizedWebsite: string | null = null;
    if (website.trim()) {
      normalizedWebsite = normalizeWebsiteUrl(website);
      if (!normalizedWebsite) {
        setError("Website must use http:// or https://.");
        return;
      }
    }

    setSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        website: normalizedWebsite,
        industry: industry.trim() || null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save organization.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={organization ? "Edit organization" : "Add organization"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="org-name" className={LABEL_CLASS}>
            Name *
          </label>
          <input
            id="org-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Northwind Freight"
            className={INPUT_CLASS}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="org-industry" className={LABEL_CLASS}>
              Industry
            </label>
            <input
              id="org-industry"
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Logistics"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="org-website" className={LABEL_CLASS}>
              Website
            </label>
            <input
              id="org-website"
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor="org-notes" className={LABEL_CLASS}>
            Notes
          </label>
          <textarea
            id="org-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Key context about this company"
            className={`${INPUT_CLASS} resize-y`}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-raspberry-soft px-3.5 py-2.5 text-[13px] font-medium text-raspberry-text"
          >
            {error}
          </div>
        )}

        <div className="mt-2 flex items-center justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving
              ? "Saving..."
              : organization
                ? "Save changes"
                : "Add organization"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
