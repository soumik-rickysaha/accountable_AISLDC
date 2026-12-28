export type ContactStatus = "lead" | "qualified" | "customer";
export type DealStage =
  | "New"
  | "Qualified"
  | "Proposal"
  | "Negotiation"
  | "Won"
  | "Lost";
export type ManualActivityType = "note" | "call" | "email";
export type ActivityType = ManualActivityType | "stage_change";

export interface StageMeta {
  stage: DealStage;
  defaultProbability: number;
  isOpen: boolean;
  color: string;
  softBg: string;
  textColor: string;
  badgeTextColor: string;
}

export const STAGE_ORDER: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];

export const OPEN_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
];

export const FUNNEL_STAGES: DealStage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
];

export const STAGE_META: Record<DealStage, StageMeta> = {
  New: {
    stage: "New",
    defaultProbability: 10,
    isOpen: true,
    color: "#118AB2",
    softBg: "#E0F1F7",
    textColor: "#0C6583",
    badgeTextColor: "#FFFFFF",
  },
  Qualified: {
    stage: "Qualified",
    defaultProbability: 25,
    isOpen: true,
    color: "#FFC145",
    softBg: "#FFF3D4",
    textColor: "#8A5A00",
    badgeTextColor: "#073B4C",
  },
  Proposal: {
    stage: "Proposal",
    defaultProbability: 50,
    isOpen: true,
    color: "#F78C6B",
    softBg: "#FDE9E2",
    textColor: "#A63D1F",
    badgeTextColor: "#073B4C",
  },
  Negotiation: {
    stage: "Negotiation",
    defaultProbability: 75,
    isOpen: true,
    color: "#5C7B87",
    softBg: "#E4ECEF",
    textColor: "#073B4C",
    badgeTextColor: "#FFFFFF",
  },
  Won: {
    stage: "Won",
    defaultProbability: 100,
    isOpen: false,
    color: "#06D6A0",
    softBg: "#DCF9F0",
    textColor: "#046C52",
    badgeTextColor: "#073B4C",
  },
  Lost: {
    stage: "Lost",
    defaultProbability: 0,
    isOpen: false,
    color: "#EF476F",
    softBg: "#FCE6EC",
    textColor: "#B8294B",
    badgeTextColor: "#FFFFFF",
  },
};

export const STAGE_DEFAULT_PROB: Record<DealStage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
};

export function isOpenStage(stage: DealStage): boolean {
  return STAGE_META[stage].isOpen;
}

export const CONTACT_STATUS_META: Record<
  ContactStatus,
  { label: string; bg: string; color: string }
> = {
  lead: {
    label: "Lead",
    bg: "#E0F1F7",
    color: "#0C6583",
  },
  qualified: {
    label: "Qualified",
    bg: "#FFF3D4",
    color: "#8A5A00",
  },
  customer: {
    label: "Customer",
    bg: "#DCF9F0",
    color: "#046C52",
  },
};

export const ACTIVITY_TYPE_META: Record<
  ActivityType,
  { label: string; dotColor: string; softBg: string; textColor: string }
> = {
  note: {
    label: "Note",
    dotColor: "#06D6A0",
    softBg: "#DCF9F0",
    textColor: "#046C52",
  },
  call: {
    label: "Call",
    dotColor: "#118AB2",
    softBg: "#E0F1F7",
    textColor: "#0C6583",
  },
  email: {
    label: "Email",
    dotColor: "#FFC145",
    softBg: "#FFF3D4",
    textColor: "#8A5A00",
  },
  stage_change: {
    label: "Stage change",
    dotColor: "#5C7B87",
    softBg: "#E4ECEF",
    textColor: "#073B4C",
  },
};
