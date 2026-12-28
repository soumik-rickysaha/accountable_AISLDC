import { apiRequest, withToday } from "./client";
import { getLocalToday } from "../lib/format";
import type { DealStage } from "../lib/stages";
import type {
  Deal,
  DealDetail,
  DealPayload,
  PipelineData,
  TimelineEntry,
} from "./types";

export function fetchDeals(params?: {
  q?: string;
  stage?: string;
  sort?: string;
  order?: "asc" | "desc";
}): Promise<Deal[]> {
  const qs = withToday({
    q: params?.q,
    stage: params?.stage && params.stage !== "all" ? params.stage : undefined,
    sort: params?.sort,
    order: params?.order,
  });
  return apiRequest<Deal[]>(`/api/deals${qs}`);
}

export function fetchDeal(id: number): Promise<DealDetail> {
  return apiRequest<DealDetail>(`/api/deals/${id}${withToday()}`);
}

export function createDeal(payload: DealPayload): Promise<Deal> {
  return apiRequest<Deal>(`/api/deals${withToday()}`, {
    method: "POST",
    body: JSON.stringify({ ...payload, today: getLocalToday() }),
  });
}

export function updateDeal(id: number, payload: DealPayload): Promise<Deal> {
  return apiRequest<Deal>(`/api/deals/${id}${withToday()}`, {
    method: "PUT",
    body: JSON.stringify({ ...payload, today: getLocalToday() }),
  });
}

export function moveDeal(
  id: number,
  stage: DealStage,
  position: number,
): Promise<{
  deal: Deal;
  created_activity: TimelineEntry | null;
  board: PipelineData;
}> {
  return apiRequest(`/api/deals/${id}/move${withToday()}`, {
    method: "POST",
    body: JSON.stringify({ stage, position, today: getLocalToday() }),
  });
}

export function deleteDeal(id: number): Promise<void> {
  return apiRequest<void>(`/api/deals/${id}`, { method: "DELETE" });
}

export function fetchPipeline(): Promise<PipelineData> {
  return apiRequest<PipelineData>(`/api/pipeline${withToday()}`);
}
