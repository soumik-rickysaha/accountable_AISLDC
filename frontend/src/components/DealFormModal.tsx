import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Contact, Deal, DealPayload, Organization } from "../api/types";
import { getLocalToday } from "../lib/format";
import {
  STAGE_DEFAULT_PROB,
  STAGE_ORDER,
  type DealStage,
} from "../lib/stages";
import { Button } from "./Button";
import { formatOrgOptionLabel } from "./ContactFormModal";
import { Modal } from "./Modal";

interface DealFormModalProps {
  open: boolean;
  deal?: Deal | null;
  organizations: Organization[];
  contacts: Contact[];
  defaultOrganizationId?: number | null;
  defaultStage?: DealStage;
  onClose: () => void;
  onSubmit: (payload: DealPayload) => Promise<void>;
}

const INPUT_CLASS =
  "w-full rounded-xl bg-page px-3.5 py-2.5 text-[13.5px] text-midnight placeholder:text-ink-muted/70 focus:bg-track focus:outline-none";
const LABEL_CLASS = "mb-1.5 block text-[12.5px] font-semibold text-ink-muted";

export function formatContactOptionLabel(contact: Contact): string {
  const details = [contact.email, contact.job_title].filter(Boolean);
  return details.length > 0 ? `${contact.name} (${details[0]})` : contact.name;
}

export function DealFormModal({
  open,
  deal,
  organizations,
  contacts,
  defaultOrganizationId = null,
  defaultStage = "New",
  onClose,
  onSubmit,
}: DealFormModalProps) {
  const [name, setName] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [contactId, setContactId] = useState("");
  const [stage, setStage] = useState<DealStage>("New");
  const [value, setValue] = useState("0");
  const [probability, setProbability] = useState("10");
  const [probabilityOverridden, setProbabilityOverridden] = useState(false);
  const [closeDate, setCloseDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initialStage = deal?.stage ?? defaultStage;
    setName(deal?.name ?? "");
    const orgId = deal?.organization_id ?? defaultOrganizationId;
    setOrganizationId(orgId != null ? String(orgId) : "");
    setContactId(deal?.contact_id != null ? String(deal.contact_id) : "");
    setStage(initialStage);
    setValue(String(deal?.value ?? 0));
    setProbability(
      String(deal ? deal.probability : STAGE_DEFAULT_PROB[initialStage]),
    );
    setProbabilityOverridden(false);
    setCloseDate(
      deal
        ? (deal.close_date ?? "")
        : initialStage === "Won" || initialStage === "Lost"
          ? getLocalToday()
          : "",
    );
    setError(null);
  }, [open, deal, defaultOrganizationId, defaultStage]);

  const scopedContacts = useMemo(() => {
    if (!organizationId) return [];
    const targetOrg = Number(organizationId);
    return contacts.filter((c) => c.organization_id === targetOrg);
  }, [contacts, organizationId]);

  function handleOrganizationChange(nextOrgId: string) {
    setOrganizationId(nextOrgId);
    if (!nextOrgId) {
      setContactId("");
      return;
    }
    const numOrg = Number(nextOrgId);
    const currentContact = contacts.find((c) => String(c.id) === contactId);
    if (currentContact && currentContact.organization_id !== numOrg) {
      setContactId("");
    }
  }

  function handleStageChange(nextStage: DealStage) {
    setStage(nextStage);
    setProbability(String(STAGE_DEFAULT_PROB[nextStage]));
    setProbabilityOverridden(false);
    if (nextStage === "Won" || nextStage === "Lost") {
      if (!deal || deal.stage !== nextStage) {
        setCloseDate(getLocalToday());
      }
    }
  }

  function handleProbabilityChange(nextVal: string) {
    setProbability(nextVal);
    setProbabilityOverridden(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Deal name is required.");
      return;
    }
    if (!organizationId) {
      setError("Organization is required.");
      return;
    }

    const parsedValue = Number(value);
    if (!Number.isInteger(parsedValue) || parsedValue < 0) {
      setError("Value must be a whole US dollar amount of 0 or more.");
      return;
    }

    const parsedProb = Number(probability);
    if (!Number.isInteger(parsedProb) || parsedProb < 0 || parsedProb > 100) {
      setError("Probability must be a whole number between 0 and 100.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        organization_id: Number(organizationId),
        contact_id: contactId ? Number(contactId) : null,
        stage,
        value: parsedValue,
        probability: parsedProb,
        close_date: closeDate.trim() || null,
        probability_overridden: probabilityOverridden,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save deal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={deal ? "Edit deal" : "Add deal"}
      subtitle={
        deal
          ? "Changing the stage updates default probability and logs a timeline entry."
          : "Whole US dollars. Closing a deal defaults the close date to today."
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="deal-name" className={LABEL_CLASS}>
            Name *
          </label>
          <input
            id="deal-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enterprise Licensing"
            className={INPUT_CLASS}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="deal-org" className={LABEL_CLASS}>
              Organization *
            </label>
            <select
              id="deal-org"
              value={organizationId}
              onChange={(e) => handleOrganizationChange(e.target.value)}
              className={INPUT_CLASS}
              required
            >
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={String(org.id)}>
                  {formatOrgOptionLabel(org)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="deal-contact" className={LABEL_CLASS}>
              Main contact
            </label>
            <select
              id="deal-contact"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
              className={INPUT_CLASS}
              disabled={!organizationId}
            >
              <option value="">
                {organizationId ? "No main contact" : "Select organization first"}
              </option>
              {scopedContacts.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {formatContactOptionLabel(c)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="deal-stage" className={LABEL_CLASS}>
              Stage
            </label>
            <select
              id="deal-stage"
              value={stage}
              onChange={(e) => handleStageChange(e.target.value as DealStage)}
              className={INPUT_CLASS}
            >
              {STAGE_ORDER.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="deal-value" className={LABEL_CLASS}>
              Value (USD)
            </label>
            <input
              id="deal-value"
              type="number"
              min={0}
              step={1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={`${INPUT_CLASS} mono`}
              required
            />
          </div>
          <div>
            <label htmlFor="deal-probability" className={LABEL_CLASS}>
              Probability (%)
            </label>
            <input
              id="deal-probability"
              type="number"
              min={0}
              max={100}
              step={1}
              value={probability}
              onChange={(e) => handleProbabilityChange(e.target.value)}
              className={`${INPUT_CLASS} mono`}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="deal-close-date" className={LABEL_CLASS}>
            {stage === "Won" || stage === "Lost"
              ? "Close date"
              : "Expected close date"}
          </label>
          <input
            id="deal-close-date"
            type="date"
            value={closeDate}
            onChange={(e) => setCloseDate(e.target.value)}
            className={`${INPUT_CLASS} mono`}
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
            {saving ? "Saving..." : deal ? "Save changes" : "Add deal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
