import { apiRequest } from "./client";
import type { ActivityPayload, TimelineEntry } from "./types";

export function createActivity(payload: ActivityPayload): Promise<TimelineEntry> {
  return apiRequest<TimelineEntry>("/api/activities", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateActivity(
  id: number,
  payload: Omit<ActivityPayload, "contact_id" | "deal_id">,
): Promise<TimelineEntry> {
  return apiRequest<TimelineEntry>(`/api/activities/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function toggleActivityFollowUp(
  id: number,
  followUpDone: boolean,
): Promise<TimelineEntry> {
  return apiRequest<TimelineEntry>(`/api/activities/${id}/follow-up`, {
    method: "PATCH",
    body: JSON.stringify({ follow_up_done: followUpDone }),
  });
}

export function deleteActivity(id: number): Promise<void> {
  return apiRequest<void>(`/api/activities/${id}`, { method: "DELETE" });
}
