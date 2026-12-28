import { apiRequest } from "./client";
import type { ActivityType, ContactStatus, DealStage, ManualActivityType } from "../lib/stages";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact_count: number;
  deal_count: number;
  open_deal_value: number;
}

export interface OrganizationDetail extends Organization {
  contacts: ContactBase[];
  deals: Deal[];
  delete_impact: {
    contact_count: number;
    deal_count: number;
    activity_count: number;
  };
}

export interface ContactBase {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
}

export interface Contact extends ContactBase {
  organization_name: string | null;
  deal_count: number;
  unlinked_deal_count?: number;
}

export interface TimelineEntry {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  source_type?: "contact" | "deal";
  source_deal_id?: number | null;
  source_deal_name?: string | null;
}

export interface ContactDetail extends Contact {
  organization: { id: number; name: string; industry: string | null } | null;
  deals: Deal[];
  timeline: TimelineEntry[];
  delete_impact: {
    linked_deal_count: number;
    direct_activity_count: number;
  };
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  contact_id: number | null;
  stage: DealStage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  organization_name: string | null;
  contact_name: string | null;
  expected_revenue: number | null;
  is_late: boolean;
}

export interface DealDetail extends Deal {
  organization: { id: number; name: string; industry: string | null } | null;
  contact: {
    id: number;
    name: string;
    email: string | null;
    job_title: string | null;
    status: ContactStatus;
  } | null;
  timeline: TimelineEntry[];
  delete_impact: {
    activity_count: number;
  };
}

export interface PipelineColumn {
  stage: DealStage;
  is_open: boolean;
  deal_count: number;
  total_value: number;
  expected_revenue: number | null;
  deals: Deal[];
}

export interface PipelineData {
  open_deal_count: number;
  open_total_value: number;
  open_expected_revenue: number;
  late_deal_count: number;
  columns: PipelineColumn[];
}

export interface DashboardActivity {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  is_system: boolean;
  target_type: "contact" | "deal";
  target_id: number;
  target_name: string;
  organization_name: string | null;
}

export interface DashboardData {
  today: string;
  summary: {
    open_deal_count: number;
    open_pipeline_value: number;
    expected_revenue: number;
    late_deal_count: number;
    won_12m_count: number;
    won_12m_revenue: number;
    overdue_follow_up_count: number;
    upcoming_follow_up_count: number;
    lost_deal_count: number;
    lost_deal_value: number;
  };
  monthly_won: Array<{
    month: string;
    label: string;
    deal_count: number;
    revenue: number;
  }>;
  funnel: Array<{
    stage: DealStage;
    deal_count: number;
    total_value: number;
    expected_revenue: number | null;
  }>;
  overdue_follow_ups: DashboardActivity[];
  upcoming_follow_ups: DashboardActivity[];
  recent_activity: DashboardActivity[];
}

export interface OrganizationPayload {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface ContactPayload {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export interface DealPayload {
  name: string;
  organization_id: number;
  contact_id: number | null;
  stage: DealStage;
  value: number;
  probability: number;
  close_date: string | null;
  probability_overridden?: boolean;
  today?: string;
}

export interface ActivityPayload {
  type: ManualActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done?: boolean;
}

export { apiRequest };
