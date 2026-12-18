"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { cn } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;
const HEIGHT = 295;
const TOP = 72; // room for the label above the highest point
const BOTTOM = 4;
const PAD_X = 8;
// Half the widest label, so it never runs off the card.
const LABEL_HALF = 104;

export interface PlotPoint {
  /** Midnight UTC, in milliseconds */
  day: number;
  value: number;
  title: string;
  detail: string;
}

/**
 * A smooth line through the points that never rises above or dips below
 * them (monotone cubic), so it can't suggest a peak that didn't happen.
 */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  const last = pts.length - 1;
  const slope = (i: number) =>
    (pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]);
  const tangents = pts.map((_, i) => {
    if (i === 0 || i === last) return 0;
    const before = slope(i - 1);
    const after = slope(i);
    if (before * after <= 0) return 0;
    const h0 = pts[i][0] - pts[i - 1][0];
    const h1 = pts[i + 1][0] - pts[i][0];
    const mid = (before * h1 + after * h0) / (h0 + h1);
    const size = Math.min(Math.abs(before), Math.abs(after), Math.abs(mid) / 2);
    return Math.sign(before) * size * 2;
  });
  if (last === 1) tangents.fill(slope(0));
  else {
    tangents[0] = (3 * slope(0) - tangents[1]) / 2;
    tangents[last] = (3 * slope(last - 1) - tangents[last - 1]) / 2;
  }

  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < last; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const third = (x1 - x0) / 3;
    d += ` C${x0 + third} ${y0 + tangents[i] * third} ${x1 - third} ${y1 - tangents[i + 1] * third} ${x1} ${y1}`;
  }
  return d;
}

/** Evenly spaced days along the bottom: weekdays for a week, else dates. */
function axisDays(start: number, end: number) {
  const days = Math.round((end - start) / DAY_MS) + 1;
  const count = Math.min(days, days <= 7 ? 7 : 5);
  const format: Intl.DateTimeFormatOptions =
    days <= 7 ? { weekday: "short" } : { month: "short", day: "numeric" };
  return Array.from({ length: count }, (_, i) => {
    const day =
      i === 0
        ? start
        : start + Math.round((i * (days - 1)) / (count - 1)) * DAY_MS;
    const label =
      day === end
        ? "Today"
        : new Date(day).toLocaleDateString("en-US", {
            timeZone: "UTC",
            ...format,
          });
    return { day, label };
  });
}

/** The chart itself. Days are placed by date, so a missed day leaves a gap. */
export default function ChartPlot({
  kind,
  points,
  start,
  end,
  initial,
  label,
}: {
  kind: "line" | "bars";
  points: PlotPoint[];
  start: number;
  end: number;
  /** Which point is picked out before anyone touches the chart */
  initial: number;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(initial);
  const current = Math.min(picked, points.length - 1);

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const span = Math.round((end - start) / DAY_MS);
  const slot = width / (span + 1);
  const x = (day: number) => {
    const i = (day - start) / DAY_MS;
    if (kind === "bars") return (i + 0.5) * slot;
    if (span === 0) return width / 2;
    return PAD_X + (i / span) * Math.max(0, width - PAD_X * 2);
  };

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.08 || 10;
  const low = kind === "bars" ? Math.min(0, min) : min - pad * 3;
  const high = (kind === "bars" ? Math.max(0, max) : max) + pad;
  const y = (v: number) =>
    TOP + (1 - (v - low) / (high - low)) * (HEIGHT - TOP - BOTTOM);

  const xy = points.map((p): [number, number] => [x(p.day), y(p.value)]);
  const line = kind === "line" ? smoothPath(xy) : "";
  const barWidth = Math.min(40, Math.max(1.5, slot * 0.6));
  const [cx, cy] = xy[current];

  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    xy.forEach(([px], i) => {
      if (Math.abs(px - at) < Math.abs(xy[best][0] - at)) best = i;
    });
    setPicked(best);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      Home: 0,
      End: points.length - 1,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(points.length - 1, moves[e.key])));
  };

  const glide =
    "transition-all duration-200 ease-out motion-reduce:transition-none";
  const ticks = axisDays(start, end);

  return (
    <div>
      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={current}
        aria-valuetext={`${points[current].title}. ${points[current].detail}`}
        onKeyDown={onKeyDown}
        onPointerMove={pickAt}
        onPointerDown={pickAt}
        className="relative cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-4"
        style={{ height: HEIGHT }}
      >
        {width > 0 && (
          <>
            <span
              aria-hidden
              className={cn("absolute bottom-0 left-0 w-px bg-border", glide)}
              style={{ top: TOP - 8, transform: `translateX(${cx}px)` }}
            />
            <svg
              aria-hidden
              width={width}
              height={HEIGHT}
              className="animate-chart-draw absolute inset-0"
            >
              {kind === "bars" && (
                <>
                  {points.map((p, i) => {
                    const [px, py] = xy[i];
                    const h = Math.max(2, Math.abs(y(0) - py));
                    return (
                      <rect
                        key={p.day}
                        x={px - barWidth / 2}
                        y={p.value < 0 ? y(0) : y(0) - h}
                        width={barWidth}
                        height={h}
                        rx={Math.min(9, barWidth / 2, h / 2)}
                        className={
                          p.value < 0
                            ? "fill-border-strong"
                            : "fill-action-on-dark-border"
                        }
                      />
                    );
                  })}
                  <line
                    x1={0}
                    x2={width}
                    y1={y(0)}
                    y2={y(0)}
                    className="stroke-border"
                  />
                </>
              )}
              {line && (
                <>
                  <path
                    d={`${line} L${xy[xy.length - 1][0]} ${HEIGHT} L${xy[0][0]} ${HEIGHT} Z`}
                    className="fill-action-on-dark/28"
                  />
                  <path
                    d={line}
                    fill="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    className="stroke-action-large"
                  />
                </>
              )}
            </svg>
            <span
              aria-hidden
              className={cn(
                "absolute -left-2 -top-2 size-4 rounded-full border-3 border-action bg-white",
                glide,
              )}
              style={{ transform: `translate(${cx}px, ${cy}px)` }}
            />
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white",
                glide,
              )}
              style={{
                left: Math.max(LABEL_HALF, Math.min(cx, width - LABEL_HALF)),
                top: cy - 16,
              }}
            >
              <b className="block font-semibold">{points[current].title}</b>
              <span className="block text-border-strong">
                {points[current].detail}
              </span>
            </div>
          </>
        )}
      </div>

      <div
        aria-hidden
        className="relative mt-2 h-7 border-t border-hairline text-xs text-secondary"
      >
        {width > 0 &&
          ticks.map(({ day, label: text }, i) => {
            // The first and last labels line up with the edges of the line.
            const edge = kind === "line" && ticks.length > 1;
            const first = edge && i === 0;
            const final = edge && i === ticks.length - 1;
            return (
              <span
                key={day}
                className={cn(
                  "absolute top-2 whitespace-nowrap",
                  final ? "-translate-x-full" : !first && "-translate-x-1/2",
                )}
                style={{
                  left: first
                    ? 0
                    : final
                      ? width
                      : Math.max(20, Math.min(x(day), width - 20)),
                }}
              >
                {text}
              </span>
            );
          })}
      </div>
    </div>
  );
}
