import { AlertCircle } from "lucide-react";

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-raspberry-soft px-4 py-3 text-[13.5px] font-medium text-raspberry-text"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-full bg-surface px-3 py-1 text-[12px] font-semibold text-midnight shadow-[var(--shadow-sm)] hover:opacity-90"
        >
          Try again
        </button>
      )}
    </div>
  );
}
