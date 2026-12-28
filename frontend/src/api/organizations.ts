import { apiRequest, withToday } from "./client";
import type {
  Organization,
  OrganizationDetail,
  OrganizationPayload,
} from "./types";

export function fetchOrganizations(params?: {
  q?: string;
  sort?: string;
  order?: "asc" | "desc";
}): Promise<Organization[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.sort) qs.set("sort", params.sort);
  if (params?.order) qs.set("order", params.order);
  const query = qs.toString();
  return apiRequest<Organization[]>(
    `/api/organizations${query ? `?${query}` : ""}`,
  );
}

export function fetchOrganization(id: number): Promise<OrganizationDetail> {
  return apiRequest<OrganizationDetail>(
    `/api/organizations/${id}${withToday()}`,
  );
}

export function createOrganization(
  payload: OrganizationPayload,
): Promise<Organization> {
  return apiRequest<Organization>("/api/organizations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateOrganization(
  id: number,
  payload: OrganizationPayload,
): Promise<Organization> {
  return apiRequest<Organization>(`/api/organizations/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteOrganization(id: number): Promise<void> {
  return apiRequest<void>(`/api/organizations/${id}`, { method: "DELETE" });
}
