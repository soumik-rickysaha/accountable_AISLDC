import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toggleActivityFollowUp } from "../api/activities";
import { fetchDashboard } from "../api/dashboard";
import type { DashboardActivity } from "../api/types";
import { Badge } from "../components/Badge";
import { EmptyState } from "../components/EmptyState";
import { ErrorBanner } from "../components/ErrorBanner";
import {
  formatCompactUSD,
  formatDateTime,
  formatFullDate,
  formatRelativeDate,
  formatUSD,
} from "../lib/format";
import { ACTIVITY_TYPE_META, STAGE_META } from "../lib/stages";

function targetHref(item: DashboardActivity): string {
  return item.target_type === "deal"
    ? `/deals/${item.target_id}`
    : `/contacts/${item.target_id}`;
}

export function DashboardPage() {
  const queryClient = useQueryClient();
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const dashQuery = useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboard,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      toggleActivityFollowUp(id, done),
    onSuccess: () => {
      setFollowUpError(null);
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["deal"] });
      queryClient.invalidateQueries({ queryKey: ["contact"] });
    },
    onError: (err) => {
      setFollowUpError(
        err instanceof Error ? err.message : "Could not update follow-up.",
      );
    },
  });

  if (dashQuery.isError) {
    return (
      <ErrorBanner
        message={
          dashQuery.error instanceof Error
            ? dashQuery.error.message
            : "Could not load dashboard."
        }
        onRetry={() => dashQuery.refetch()}
      />
    );
  }

  const data = dashQuery.data;
  if (!data) {
    return (
      <div className="rounded-[22px] bg-surface p-8 text-ink-muted shadow-[var(--shadow-card)]">
        Loading sales overview...
      </div>
    );
  }

  const { summary, funnel, monthly_won, overdue_follow_ups, upcoming_follow_ups, recent_activity } =
    data;

  const funnelTotal = funnel.reduce((acc, f) => acc + f.total_value, 0);
  const maxFunnelValue = Math.max(
    1,
    ...funnel.map((f) => f.total_value),
  );
  const maxWonCount = Math.max(2, ...monthly_won.map((m) => m.deal_count));

  return (
    <div className="flex flex-col gap-5.5">
      {/* Editorial header */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-0.5 pt-1">
        <div>
          <p className="font-serif text-[20px] italic leading-tight text-ink-muted">
            Quiet clarity across every open deal
          </p>
          <h1 className="mt-0.5 text-[32px] font-bold tracking-[-0.03em] text-midnight">
            Sales overview
          </h1>
        </div>
        <div className="mono rounded-full bg-surface px-3.5 py-1.5 text-[12px] text-ink-muted shadow-[var(--shadow-card)]">
          {formatFullDate(data.today)} · USD whole dollars
        </div>
      </div>

      {/* Hero KPI row */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[1.45fr_1fr_1fr_1fr]">
        <div className="flex flex-col justify-between gap-4.5 rounded-[22px] bg-midnight px-6.5 py-6 text-sea-mist shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold">
            <span>Open pipeline value</span>
            <span className="mono rounded-full bg-sea-green px-2.5 py-0.5 text-[11px] font-bold text-midnight">
              {summary.open_deal_count}{" "}
              {summary.open_deal_count === 1 ? "deal" : "deals"}
            </span>
          </div>
          <div className="mono text-[36px] font-semibold leading-none tracking-[-0.03em] text-white">
            {formatUSD(summary.open_pipeline_value)}
          </div>
          <div className="flex items-center justify-between text-[12.5px]">
            <span>Expected revenue</span>
            <span className="mono font-semibold text-sea-green">
              {formatUSD(summary.expected_revenue)}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3.5 rounded-[22px] bg-surface px-6 py-5.5 shadow-[var(--shadow-card)]">
          <div className="text-[12.5px] font-semibold text-ink-muted">
            Won revenue (12 mo)
          </div>
          <div className="mono text-[30px] font-semibold leading-none tracking-[-0.03em] text-midnight">
            {formatUSD(summary.won_12m_revenue)}
          </div>
          <div className="flex items-center justify-between text-[12px] text-ink-muted">
            <span>
              {summary.won_12m_count}{" "}
              {summary.won_12m_count === 1 ? "deal closed" : "deals closed"}
            </span>
            <Badge tone="sea">100% won</Badge>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3.5 rounded-[22px] bg-surface px-6 py-5.5 shadow-[var(--shadow-card)]">
          <div className="text-[12.5px] font-semibold text-ink-muted">
            Late open deals
          </div>
          <div className="mono text-[30px] font-semibold leading-none tracking-[-0.03em] text-midnight">
            {summary.late_deal_count}
          </div>
          <div className="flex items-center justify-between text-[12px] text-ink-muted">
            <span>Close date before today</span>
            {summary.late_deal_count > 0 ? (
              <Badge tone="raspberry">Late</Badge>
            ) : (
              <Badge tone="sea">On track</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3.5 rounded-[22px] bg-surface px-6 py-5.5 shadow-[var(--shadow-card)]">
          <div className="text-[12.5px] font-semibold text-ink-muted">
            Follow-ups due
          </div>
          <div
            data-testid="overdue-stat"
            className="mono text-[30px] font-semibold leading-none tracking-[-0.03em] text-midnight"
          >
            {summary.overdue_follow_up_count}
          </div>
          <div className="flex items-center justify-between text-[12px] text-ink-muted">
            <span>Overdue right now</span>
            <Badge tone="marigold">
              {summary.upcoming_follow_up_count} upcoming
            </Badge>
          </div>
        </div>
      </section>

      {/* Pipeline funnel */}
      <section className="rounded-[22px] bg-surface px-6.5 py-6 shadow-[var(--shadow-card)]">
        <div className="mb-4.5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.015em] text-midnight">
              Pipeline funnel
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              Current value sitting in each stage from New through Won (Lost
              excluded: {summary.lost_deal_count}{" "}
              {summary.lost_deal_count === 1 ? "deal" : "deals"},{" "}
              {formatUSD(summary.lost_deal_value)})
            </p>
          </div>
          <Badge tone="slate" className="mono">
            Total: {formatUSD(funnelTotal)}
          </Badge>
        </div>

        <div className="flex flex-col items-center gap-2.5 py-1">
          {funnel.map((row) => {
            const meta = STAGE_META[row.stage];
            const pct =
              funnelTotal > 0
                ? Math.round((row.total_value / funnelTotal) * 100)
                : 0;
            const widthPct =
              row.total_value > 0
                ? Math.max(22, Math.round((row.total_value / maxFunnelValue) * 100))
                : 14;

            return (
              <Link
                key={row.stage}
                to={`/deals?stage=${encodeURIComponent(row.stage)}`}
                className="group grid w-full grid-cols-[120px_minmax(0,1fr)_120px] items-center gap-4.5 rounded-xl py-0.5 transition-opacity hover:opacity-90"
              >
                <div className="text-right">
                  <div className="text-[13.5px] font-bold text-midnight group-hover:text-cerulean-text">
                    {row.stage}
                  </div>
                  <div className="mono text-[11.5px] text-ink-muted">
                    {row.deal_count} {row.deal_count === 1 ? "deal" : "deals"}
                  </div>
                </div>
                <div className="flex justify-center">
                  <div
                    className="mono flex h-10 items-center justify-center rounded-xl px-3 text-[13px] font-semibold transition-transform group-hover:scale-[1.01]"
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: meta.color,
                      color: meta.badgeTextColor,
                    }}
                  >
                    {formatUSD(row.total_value)}
                  </div>
                </div>
                <div className="mono text-[12.5px] font-semibold text-ink-muted">
                  {pct}% of total
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Charts row */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_1fr]">
        <div className="rounded-[22px] bg-surface px-6.5 py-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-midnight">
                Won revenue — last 12 months
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Monthly closed-won total in whole US dollars
              </p>
            </div>
            <Badge tone="cerulean">Line chart</Badge>
          </div>
          <div className="h-[225px] w-full" data-testid="won-revenue-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthly_won}
                margin={{ top: 12, right: 24, left: 6, bottom: 4 }}
              >
                <CartesianGrid stroke="#E6EEF0" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickFormatter={(v: string) => v.split(" ")[0]}
                  tick={{ fontSize: 10.5, fill: "#436673", fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactUSD}
                  tick={{ fontSize: 10.5, fill: "#436673", fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value: number) => [formatUSD(value), "Revenue won"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "none",
                    borderRadius: "12px",
                    boxShadow: "0 6px 18px rgba(7, 59, 76, 0.12)",
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="linear"
                  dataKey="revenue"
                  stroke="#118AB2"
                  strokeWidth={2.6}
                  isAnimationActive={false}
                  dot={{ r: 4, fill: "#118AB2", stroke: "#FFFFFF", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: "#118AB2", stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[22px] bg-surface px-6.5 py-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-midnight">
                Deals won — last 12 months
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Closed-won deal count by month
              </p>
            </div>
            <Badge tone="sea">Bar chart</Badge>
          </div>
          <div className="h-[225px] w-full" data-testid="deals-won-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly_won}
                margin={{ top: 12, right: 12, left: -10, bottom: 4 }}
              >
                <CartesianGrid stroke="#E6EEF0" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tickFormatter={(v: string) => v.split(" ")[0]}
                  tick={{ fontSize: 10.5, fill: "#436673", fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, maxWonCount]}
                  tick={{ fontSize: 10.5, fill: "#436673", fontFamily: "JetBrains Mono, monospace" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number) => [value, "Deals won"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "none",
                    borderRadius: "12px",
                    boxShadow: "0 6px 18px rgba(7, 59, 76, 0.12)",
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="deal_count"
                  fill="#06D6A0"
                  isAnimationActive={false}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {followUpError && <ErrorBanner message={followUpError} />}

      {/* Bottom dual panel */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div
          data-testid="follow-ups-panel"
          className="rounded-[22px] bg-surface px-6.5 py-6 shadow-[var(--shadow-card)]"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-midnight">
                Follow-ups
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Overdue and next 14 days
              </p>
            </div>
            <Badge
              tone={summary.overdue_follow_up_count > 0 ? "raspberry" : "sea"}
              className="mono"
              data-testid="overdue-pill"
            >
              {summary.overdue_follow_up_count} overdue
            </Badge>
          </div>

          {overdue_follow_ups.length === 0 &&
          upcoming_follow_ups.length === 0 ? (
            <EmptyState
              title="No follow-ups due"
              description="Everything overdue and within the next 14 days is complete."
            />
          ) : (
            <div className="flex flex-col gap-4">
              {overdue_follow_ups.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-[12px] font-semibold text-raspberry-text">
                    Overdue
                  </h3>
                  {overdue_follow_ups.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-[14px] bg-raspberry-soft px-3.5 py-3"
                    >
                      <button
                        type="button"
                        aria-label={`Mark "${item.description}" done`}
                        onClick={() =>
                          toggleMutation.mutate({ id: item.id, done: true })
                        }
                        disabled={toggleMutation.isPending}
                        className="grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-full bg-surface text-transparent shadow-[inset_0_0_0_1.5px_rgba(7,59,76,0.28)] transition-colors hover:bg-sea-green hover:text-midnight hover:shadow-none"
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </button>
                      <Link
                        to={targetHref(item)}
                        className="min-w-0 flex-1 hover:underline"
                      >
                        <div className="truncate text-[13px] font-semibold text-midnight">
                          {item.description}
                        </div>
                        <div className="truncate text-[11.5px] text-ink-muted">
                          {item.target_name} · Overdue
                        </div>
                      </Link>
                      <span className="mono shrink-0 text-[11.5px] font-semibold text-raspberry-text">
                        {item.follow_up_date
                          ? formatRelativeDate(item.follow_up_date, data.today)
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {upcoming_follow_ups.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-[12px] font-semibold text-ink-muted">
                    Upcoming (next 14 days)
                  </h3>
                  {upcoming_follow_ups.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-[14px] bg-page px-3.5 py-3"
                    >
                      <button
                        type="button"
                        aria-label={`Mark "${item.description}" done`}
                        onClick={() =>
                          toggleMutation.mutate({ id: item.id, done: true })
                        }
                        disabled={toggleMutation.isPending}
                        className="grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-full bg-surface text-transparent shadow-[inset_0_0_0_1.5px_rgba(7,59,76,0.28)] transition-colors hover:bg-sea-green hover:text-midnight hover:shadow-none"
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </button>
                      <Link
                        to={targetHref(item)}
                        className="min-w-0 flex-1 hover:underline"
                      >
                        <div className="truncate text-[13px] font-semibold text-midnight">
                          {item.description}
                        </div>
                        <div className="truncate text-[11.5px] text-ink-muted">
                          {item.target_name} · Upcoming
                        </div>
                      </Link>
                      <span className="mono shrink-0 text-[11.5px] font-semibold text-marigold-text">
                        {item.follow_up_date
                          ? formatRelativeDate(item.follow_up_date, data.today)
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          data-testid="recent-activity-panel"
          className="rounded-[22px] bg-surface px-6.5 py-6 shadow-[var(--shadow-card)]"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-midnight">
                Recent activity
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Manual entries and read-only stage changes
              </p>
            </div>
            <Badge tone="slate">Newest first</Badge>
          </div>

          {recent_activity.length === 0 ? (
            <EmptyState
              title="No recent activity"
              description="Log a call, note, or email on any contact or deal to see it here."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {recent_activity.map((act) => {
                const meta = ACTIVITY_TYPE_META[act.type];
                return (
                  <Link
                    key={act.id}
                    to={targetHref(act)}
                    className="flex items-start gap-3 rounded-[14px] bg-page px-3.5 py-2.5 transition-colors hover:bg-track"
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.dotColor }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-midnight">
                        {act.description}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-muted">
                        <span>{act.target_name}</span>
                        <span>·</span>
                        <span className="mono">
                          {formatDateTime(act.occurred_at)}
                        </span>
                        {act.is_system && (
                          <>
                            <span>·</span>
                            <span>Read-only</span>
                          </>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
