import type { HTMLAttributes, ReactNode } from "react";
import {
  CONTACT_STATUS_META,
  STAGE_META,
  type ContactStatus,
  type DealStage,
} from "../lib/stages";

export type BadgeTone =
  | "sea"
  | "marigold"
  | "coral"
  | "cerulean"
  | "raspberry"
  | "slate"
  | "midnight";

const TONE_CLASSES: Record<BadgeTone, string> = {
  sea: "bg-sea-green-soft text-sea-green-text",
  marigold: "bg-marigold-soft text-marigold-text",
  coral: "bg-coral-soft text-coral-text",
  cerulean: "bg-cerulean-soft text-cerulean-text",
  raspberry: "bg-raspberry text-white",
  slate: "bg-slate-soft text-midnight",
  midnight: "bg-midnight text-white",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({
  tone = "slate",
  children,
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${TONE_CLASSES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage: DealStage }) {
  const meta = STAGE_META[stage];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold"
      style={{ backgroundColor: meta.softBg, color: meta.textColor }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      {stage}
    </span>
  );
}

export function StatusBadge({ status }: { status: ContactStatus }) {
  const meta = CONTACT_STATUS_META[status];
  return (
    <span
      className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold"
      style={{ backgroundColor: meta.bg, color: meta.color }}
    >
      {meta.label}
    </span>
  );
}

export function LateBadge() {
  return <Badge tone="raspberry">Late</Badge>;
}
