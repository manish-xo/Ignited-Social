"use client";

import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import type { DailyPoint } from "../../lib/types";
import SegmentedTabs from "../SegmentedTabs";
import ChartPlot, { type PlotPoint } from "./ChartPlot";
import UpdatedAt from "./UpdatedAt";

const DAY_MS = 24 * 60 * 60 * 1000;

type Metric = "followers" | "change";
type Range = "7" | "30" | "all";

const METRICS: { id: Metric; label: string }[] = [
  { id: "followers", label: "Followers" },
  { id: "change", label: "Daily change" },
];

const RANGES: { id: Range; label: string }[] = [
  { id: "7", label: "7D" },
  { id: "30", label: "30D" },
  { id: "all", label: "All" },
];

const count = (n: number) => n.toLocaleString("en-US");
const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US", {
    // An average of 0.4 a day shouldn't read as 0.
    maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0,
  })}`;
const date = (day: number, weekday?: "short") =>
  new Date(day).toLocaleDateString("en-US", {
    weekday,
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** Everything on show for one metric and range. Null when there's nothing to plot. */
function getView(
  daily: DailyPoint[],
  today: number,
  metric: Metric,
  range: Range,
) {
  if (!daily.length) return null;
  const start =
    range === "all" ? daily[0].day : today - (Number(range) - 1) * DAY_MS;

  const shown = daily
    .map((p, i) => {
      const before = daily[i - 1];
      return {
        ...p,
        change: before ? p.followers - before.followers : null,
        // After a missed day the change covers several days, so say from when.
        since:
          before && p.day - before.day > DAY_MS
            ? `since ${date(before.day)}`
            : null,
      };
    })
    .filter(
      (p) => p.day >= start && (metric === "followers" || p.change !== null),
    );
  if (!shown.length) return null;

  const points: PlotPoint[] = shown.map(({ day, followers, change, since }) =>
    metric === "followers"
      ? {
          day,
          value: followers,
          title: `${count(followers)} followers`,
          detail:
            change === null
              ? date(day, "short")
              : `${date(day, "short")} · ${signed(change)} ${since ?? "that day"}`,
        }
      : {
          day,
          value: change ?? 0,
          title: `${signed(change ?? 0)} followers`,
          detail: since
            ? `${date(day, "short")} · ${since}`
            : date(day, "short"),
        },
  );

  // Gain is measured from the last count before the range, if there is one.
  const base =
    daily.findLast((p) => p.day < start) ??
    daily.find((p) => p.day >= start) ??
    daily[0];
  const latest = daily[daily.length - 1];
  const days = (latest.day - base.day) / DAY_MS;
  const gain = days > 0 ? latest.followers - base.followers : null;

  // Over a week, point out the best day; otherwise the latest one.
  let initial = points.length - 1;
  if (range === "7") {
    shown.forEach((p, i) => {
      if ((p.change ?? -Infinity) > (shown[initial].change ?? -Infinity)) {
        initial = i;
      }
    });
  }

  return {
    points,
    start,
    initial,
    latest: latest.followers,
    gain,
    perDay: gain === null ? null : gain / days,
    period:
      range !== "all" && base.day === start - DAY_MS
        ? `last ${range} days`
        : `since ${date(base.day)}`,
  };
}

function Empty({ metric, total }: { metric: Metric; total: number }) {
  const [title, text] =
    total === 0
      ? [
          "We can't read your stats yet",
          "Your numbers and chart appear here as soon as we can reach your Instagram account.",
        ]
      : total === 1 && metric === "change"
        ? [
            "Daily change starts with your second snapshot",
            "Check back after the next one.",
          ]
        : [
            "No snapshots in this range yet",
            "Choose All to see your full history.",
          ];
  return (
    <div className="mt-[18px] flex min-h-[295px] flex-col items-center justify-center rounded-lg bg-subtle-bg px-6 text-center">
      <p className="text-base font-semibold tracking-[-0.028em] text-ink">
        {title}
      </p>
      <p className="mt-1 max-w-sm text-sm text-secondary">{text}</p>
    </div>
  );
}

export default function GrowthChart({
  daily,
  today,
  updatedAt,
}: {
  daily: DailyPoint[];
  today: number;
  updatedAt: string | null;
}) {
  const [metric, setMetric] = useState<Metric>("followers");
  const [range, setRange] = useState<Range>("7");
  const view = getView(daily, today, metric, range);
  const followers = metric === "followers";

  return (
    <section data-reveal className="dash-card p-4 sm:p-[18px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold leading-tight tracking-[-0.028em] text-ink">
            Follower chart
          </h2>
          <UpdatedAt iso={updatedAt} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <SegmentedTabs
            label="Metric"
            options={METRICS}
            value={metric}
            onChange={setMetric}
          />
          <SegmentedTabs
            label="Chart range"
            options={RANGES}
            value={range}
            onChange={setRange}
          />
        </div>
      </div>

      {view ? (
        <>
          <div className="mb-1.5 mt-[18px]">
            <p className="text-sm font-semibold tracking-[-0.028em] text-ink">
              {followers ? "Followers" : "Average new followers per day"}
            </p>
            <p className="mb-3 mt-1 text-5xl leading-[1.05] tracking-[-0.04em] text-ink lg:text-[64px]">
              {followers
                ? count(view.latest)
                : view.perDay === null
                  ? "—"
                  : signed(view.perDay)}
            </p>
            {view.gain === null ? (
              <p className="text-[13px] text-secondary">
                This is your first snapshot. The line grows with each new one.
              </p>
            ) : (
              <p className="inline-flex items-center gap-[7px] rounded-full border border-border bg-subtle-bg px-3 py-1.5 text-[13px] text-secondary">
                <b className="text-sm font-medium tabular-nums text-ink">
                  {view.gain === 0 ? "No change" : signed(view.gain)}
                </b>
                {view.gain > 0 && (
                  <TrendingUp size={15} className="text-ink" aria-hidden />
                )}
                {view.gain < 0 && (
                  <TrendingDown size={15} className="text-ink" aria-hidden />
                )}
                {view.period}
              </p>
            )}
          </div>
          <ChartPlot
            // Remount on a switch so the drawing plays again.
            key={`${metric}-${range}`}
            kind={followers ? "line" : "bars"}
            points={view.points}
            start={view.start}
            end={today}
            initial={view.initial}
            label={followers ? "Followers by day" : "New followers by day"}
          />
        </>
      ) : (
        <Empty metric={metric} total={daily.length} />
      )}
    </section>
  );
}
