"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export interface BillingTab {
  /** Also the URL hash (#plans), so a tab can be linked and survives a refresh. */
  id: string;
  label: string;
  content: ReactNode;
}

// The selected tab lives in the URL hash. Selecting one replaces the hash
// (no history entry, no scroll) and tells the subscribers here.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("hashchange", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("hashchange", fn);
  };
};
const readHash = () => window.location.hash.slice(1);
const setHash = (id: string) => {
  history.replaceState(history.state, "", `#${id}`);
  listeners.forEach((fn) => fn());
};

const SelectContext = createContext<((id: string) => void) | null>(null);

/** A button elsewhere on the page that opens a tab ("Change plan"). */
export function TabLink({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const select = useContext(SelectContext);
  return (
    <button type="button" onClick={() => select?.(to)} className={className}>
      {children}
    </button>
  );
}

/**
 * The Billing sections as tabs: a pill tab bar, then one card at a time.
 * Every panel stays mounted (just hidden), so a half-filled form survives
 * a look at another tab.
 */
export default function BillingTabs({ tabs }: { tabs: BillingTab[] }) {
  const base = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hash = useSyncExternalStore(subscribe, readHash, () => "");
  const current = tabs.some((t) => t.id === hash) ? hash : tabs[0]?.id;

  const select = useCallback((id: string, focus = false) => {
    setHash(id);
    if (focus) refs.current[id]?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight"
        ? i === last
          ? 0
          : i + 1
        : e.key === "ArrowLeft"
          ? i === 0
            ? last
            : i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    select(tabs[next].id, true);
  };

  const linkSelect = useCallback(
    (id: string) => {
      select(id, true);
      refs.current[id]?.scrollIntoView({ block: "nearest" });
    },
    [select],
  );

  return (
    <SelectContext.Provider value={linkSelect}>
      <div
        role="tablist"
        aria-label="Billing sections"
        className="flex max-w-full gap-1 self-start overflow-x-auto rounded-full bg-white p-1 shadow-[0_1px_2px_rgba(34,31,27,0.05)] [scrollbar-width:none] max-sm:self-stretch sm:inline-flex"
      >
        {tabs.map((t, i) => {
          const on = t.id === current;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-controls={`${base}-panel-${t.id}`}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-[18px] py-[9px] text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 max-sm:flex-1 max-sm:px-2.5 max-sm:py-2 max-sm:text-[13.5px]",
                on
                  ? "bg-action-tint font-semibold text-action-shadow"
                  : "font-medium text-secondary hover:bg-subtle-bg hover:text-ink",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tabs.map((t) => (
        <section
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={t.id !== current}
          tabIndex={0}
          className="dash-card min-w-0 p-5 outline-none focus-visible:ring-2 focus-visible:ring-action sm:p-7"
        >
          {t.content}
        </section>
      ))}
    </SelectContext.Provider>
  );
}
