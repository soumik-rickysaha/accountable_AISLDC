import { AlertTriangle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Contact, ContactPayload, Organization } from "../api/types";
import type { ContactStatus } from "../lib/stages";
import { Button } from "./Button";
import { Modal } from "./Modal";

interface ContactFormModalProps {
  open: boolean;
  contact?: Contact | null;
  organizations: Organization[];
  defaultOrganizationId?: number | null;
  linkedDealCount?: number;
  onClose: () => void;
  onSubmit: (payload: ContactPayload) => Promise<void>;
}

const INPUT_CLASS =
  "w-full rounded-xl bg-page px-3.5 py-2.5 text-[13.5px] text-midnight placeholder:text-ink-muted/70 focus:bg-track focus:outline-none";
const LABEL_CLASS = "mb-1.5 block text-[12.5px] font-semibold text-ink-muted";

export function formatOrgOptionLabel(org: Organization): string {
  return org.industry ? `${org.name} (${org.industry})` : org.name;
}

export function ContactFormModal({
  open,
  contact,
  organizations,
  defaultOrganizationId = null,
  linkedDealCount,
  onClose,
  onSubmit,
}: ContactFormModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [organizationId, setOrganizationId] = useState<string>("");
  const [status, setStatus] = useState<ContactStatus>("lead");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(contact?.name ?? "");
    setEmail(contact?.email ?? "");
    setPhone(contact?.phone ?? "");
    setJobTitle(contact?.job_title ?? "");
    const initialOrg = contact
      ? contact.organization_id
      : defaultOrganizationId;
    setOrganizationId(initialOrg != null ? String(initialOrg) : "");
    setStatus(contact?.status ?? "lead");
    setError(null);
  }, [open, contact, defaultOrganizationId]);

  const effectiveLinkedDeals = linkedDealCount ?? contact?.deal_count ?? 0;
  const originalOrgStr =
    contact?.organization_id != null ? String(contact.organization_id) : "";
  const orgChangedWhileLinked =
    Boolean(contact) &&
    effectiveLinkedDeals > 0 &&
    organizationId !== originalOrgStr;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Contact name is required.");
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        email: email.trim() || null,
        phone: phone.trim() || null,
        job_title: jobTitle.trim() || null,
        organization_id: organizationId ? Number(organizationId) : null,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save contact.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={contact ? "Edit contact" : "Add contact"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="contact-name" className={LABEL_CLASS}>
            Name *
          </label>
          <input
            id="contact-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Maya Patel"
            className={INPUT_CLASS}
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-status" className={LABEL_CLASS}>
              Status
            </label>
            <select
              id="contact-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ContactStatus)}
              className={INPUT_CLASS}
            >
              <option value="lead">Lead</option>
              <option value="qualified">Qualified</option>
              <option value="customer">Customer</option>
            </select>
          </div>
          <div>
            <label htmlFor="contact-org" className={LABEL_CLASS}>
              Organization
            </label>
            <select
              id="contact-org"
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">No organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={String(org.id)}>
                  {formatOrgOptionLabel(org)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {orgChangedWhileLinked && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-xl bg-marigold-soft px-3.5 py-2.5 text-[13px] font-medium text-marigold-text"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Changing the organization will unlink this contact from{" "}
              {effectiveLinkedDeals}{" "}
              {effectiveLinkedDeals === 1 ? "deal" : "deals"}. Those deals and
              their activities will stay intact.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="contact-email" className={LABEL_CLASS}>
              Email
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@company.com"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="contact-phone" className={LABEL_CLASS}>
              Phone
            </label>
            <input
              id="contact-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="555-0101"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor="contact-job-title" className={LABEL_CLASS}>
            Job title
          </label>
          <input
            id="contact-job-title"
            type="text"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="VP Operations"
            className={INPUT_CLASS}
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
              : contact
                ? "Save changes"
                : "Add contact"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
