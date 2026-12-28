import { apiRequest, withToday } from "./client";
import type { Contact, ContactDetail, ContactPayload } from "./types";

export function fetchContacts(params?: {
  q?: string;
  status?: string;
  sort?: string;
  order?: "asc" | "desc";
}): Promise<Contact[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.status && params.status !== "all") {
    qs.set("status", params.status);
  }
  if (params?.sort) qs.set("sort", params.sort);
  if (params?.order) qs.set("order", params.order);
  const query = qs.toString();
  return apiRequest<Contact[]>(`/api/contacts${query ? `?${query}` : ""}`);
}

export function fetchContact(id: number): Promise<ContactDetail> {
  return apiRequest<ContactDetail>(`/api/contacts/${id}${withToday()}`);
}

export function createContact(payload: ContactPayload): Promise<Contact> {
  return apiRequest<Contact>("/api/contacts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateContact(
  id: number,
  payload: ContactPayload,
): Promise<Contact> {
  return apiRequest<Contact>(`/api/contacts/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteContact(id: number): Promise<void> {
  return apiRequest<void>(`/api/contacts/${id}`, { method: "DELETE" });
}
