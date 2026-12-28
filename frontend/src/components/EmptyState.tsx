import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] bg-page px-6 py-10 text-center">
      <p className="text-[14.5px] font-semibold text-midnight">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-[13px] text-ink-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
