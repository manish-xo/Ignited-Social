"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Pill buttons with a white indicator that glides to the chosen one. */
export default function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useIsoLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;

    const move = (animate: boolean) => {
      const active = list.querySelector<HTMLElement>(`[data-id="${value}"]`);
      if (!active) return;
      // The CSS transition glides it; off for the first placement and resizes.
      indicator.style.transitionDuration = animate ? "" : "0s";
      indicator.style.transform = `translateX(${active.offsetLeft}px)`;
      indicator.style.width = `${active.offsetWidth}px`;
    };

    move(placed.current);
    placed.current = true;

    // Keep it lined up when fonts load or the layout changes width.
    const ro = new ResizeObserver(() => move(false));
    ro.observe(list);
    return () => ro.disconnect();
  }, [value]);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label={label}
      className={cn(
        "relative inline-flex gap-0.5 rounded-full bg-subtle-bg p-[3px]",
        className,
      )}
    >
      <span
        ref={indicatorRef}
        aria-hidden
        className="absolute bottom-[3px] left-0 top-[3px] rounded-full bg-white transition-[transform,width] duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] motion-reduce:transition-none shadow-[0_1px_2px_rgb(34_31_27/0.08),0_0_0_1px_var(--color-border)]"
      />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          data-id={o.id}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "relative z-10 min-h-[30px] cursor-pointer whitespace-nowrap rounded-full px-3 text-xs font-semibold tracking-[-0.028em] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action",
            value === o.id
              ? "text-action-active"
              : "text-secondary hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
