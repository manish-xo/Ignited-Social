"use client";

import { useState } from "react";

// Up to 50 hashtags can be saved; show a handful until asked for the rest.
const SHORT = 8;

/** White pills, with the rest behind a "Show all" button when there are many. */
export default function TagList({ items }: { items: string[] }) {
  const [open, setOpen] = useState(false);
  // Not worth a button to hide only one or two.
  const long = items.length > SHORT + 2;
  const shown = long && !open ? items.slice(0, SHORT) : items;

  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((item) => (
        <span
          key={item}
          className="max-w-full rounded-full bg-white px-[11px] py-[3px] text-[13.5px] font-medium text-secondary [overflow-wrap:anywhere]"
        >
          {item}
        </span>
      ))}
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="cursor-pointer rounded-full px-2 py-[3px] text-[13.5px] font-semibold text-action outline-none hover:underline focus-visible:ring-2 focus-visible:ring-action"
        >
          {open ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}
