import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { GrowthStats } from "../../lib/types";

const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US")}`;

/** "+34.7% since Oct 1, 2026", or just the date when there's no percentage to give. */
function growthCaption(stats: GrowthStats, trackingSince: string | null) {
  if (stats.totalGrowth === null || !trackingSince) {
    return "Starts after your second snapshot";
  }
  const since = formatDate(trackingSince);
  const start = (stats.followers ?? 0) - stats.totalGrowth;
  if (start <= 0) return `Since ${since}`;
  const pct = Math.round((stats.totalGrowth / start) * 1000) / 10;
  return `${signed(pct)}% since ${since}`;
}

export default function StatTiles({
  stats,
  trackingSince,
  todayGain,
}: {
  stats: GrowthStats;
  trackingSince: string | null;
  todayGain: number | null;
}) {
  const grew = stats.totalGrowth !== null && stats.totalGrowth > 0;
  const tiles = [
    {
      label: "Total followers",
      value: stats.followers,
      caption:
        todayGain === null ? (
          "People following you"
        ) : todayGain === 0 ? (
          "No change today"
        ) : (
          <>
            <b className="font-semibold">{signed(todayGain)}</b> today
          </>
        ),
      tone: "bg-action-tint text-action-shadow",
      captionTone: "text-action-active",
    },
    {
      label: "Total follower growth",
      value: stats.totalGrowth,
      caption: growthCaption(stats, trackingSince),
      tone: "bg-white text-ink",
      // Green figures only once there's growth to be green about.
      valueTone: grew && "text-success-ink",
      captionTone: grew ? "text-success-ink" : "text-secondary",
      sign: true,
    },
    {
      label: "Total posts",
      value: stats.posts,
      caption: "On your profile",
      tone: "bg-white text-ink",
      captionTone: "text-secondary",
    },
    {
      label: "Total following",
      value: stats.following,
      caption: "Accounts you follow",
      tone: "bg-white text-ink",
      captionTone: "text-secondary",
    },
  ];

  return (
    <section
      aria-label="Account stats"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5"
    >
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className={cn(
            "flex min-w-0 flex-col rounded-[18px] p-4 shadow-[0_0_0_1px_rgb(34_31_27/0.05),0_1px_2px_rgb(34_31_27/0.05),0_6px_16px_-6px_rgb(34_31_27/0.14)] sm:min-h-[150px] sm:px-[22px] sm:pb-5 sm:pt-[22px]",
            tile.tone,
          )}
        >
          <p className="text-[15px] font-semibold leading-snug tracking-[-0.02em] sm:text-[17px]">
            {tile.label}
          </p>
          {/* Number and caption sit at the bottom, apart from the label. */}
          <div className="mt-auto pt-5">
            <span
              className={cn(
                "block text-[28px] font-bold leading-[1.05] tracking-[-0.06em] sm:text-4xl",
                tile.valueTone,
              )}
            >
              {tile.value === null
                ? "—"
                : tile.sign
                  ? signed(tile.value)
                  : tile.value.toLocaleString("en-US")}
            </span>
            <p className={cn("mt-1.5 text-xs", tile.captionTone)}>
              {tile.caption}
            </p>
          </div>
        </div>
      ))}
    </section>
  );
}
