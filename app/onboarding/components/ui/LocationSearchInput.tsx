"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import axios from "axios";
import { Loader2, MapPin, X } from "lucide-react";
import { Popover } from "radix-ui";
import type { LocationResult } from "@/app/api/location/search/route";

interface LocationSearchInputProps {
  /** Saved as "City, State, Country". */
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  placeholder: string;
}

// Our own route, which asks Photon (OpenStreetMap place search). Nothing here
// talks to Instagram.
const ENDPOINT = "/api/location/search";
const DEBOUNCE_MS = 350;
const MIN_QUERY = 2;

export default function LocationSearchInput({
  values,
  onChange,
  max,
  placeholder,
}: LocationSearchInputProps) {
  const [text, setText] = useState("");
  // What the last search left behind. Only meaningful while there is enough
  // text to search for; see the three values derived below.
  const [foundPlaces, setFoundPlaces] = useState<LocationResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const atMax = values.length >= max;
  const query = text.trim();
  const canSearch = query.length >= MIN_QUERY;
  const results = canSearch ? foundPlaces : [];
  const loading = canSearch && searching;
  const error = canSearch && searchFailed;
  const isSelected = (value: string) =>
    values.some((v) => v.toLowerCase() === value.toLowerCase());

  // Debounced search; cancels the previous request so a slow response for
  // "de" can't overwrite the results for "denver".
  useEffect(() => {
    if (query.length < MIN_QUERY) return;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const { data: res } = await axios.get(ENDPOINT, {
          params: { q: query },
          signal: controller.signal,
        });
        // The same place can come back twice; keep the first so each row
        // (and its React key) is unique.
        const seen = new Set<string>();
        setFoundPlaces(
          (res.data as LocationResult[]).filter((place) => {
            const key = place.label.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }),
        );
        setHighlighted(0);
        setSearching(false);
      } catch (err) {
        if (axios.isCancel(err)) return;
        setFoundPlaces([]);
        setSearchFailed(true);
        setSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Keep the highlighted row in view while arrowing through the list.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${highlighted}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  const add = (value: string) => {
    if (!isSelected(value) && !atMax) onChange([...values, value]);
    setText("");
    setFoundPlaces([]);
    setOpen(false);
    inputRef.current?.focus();
  };

  const remove = (value: string) => {
    onChange(values.filter((v) => v !== value));
  };

  // Fallback for when the place search itself is down: the typed place can be
  // added as written, so this step never blocks onboarding.
  const typedPlace = error && query.length >= MIN_QUERY ? query : "";

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlighted((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = results[highlighted];
      if (open && pick && !isSelected(pick.label)) add(pick.label);
      else if (typedPlace) add(typedPlace);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && text === "" && values.length > 0) {
      remove(values[values.length - 1]);
    }
  };

  const showDropdown = open && query.length >= MIN_QUERY;

  let dropdownBody: ReactNode;
  if (loading) {
    dropdownBody = (
      <div className="flex items-center gap-2 px-3 py-4 text-sm text-muted">
        <Loader2 size={15} className="animate-spin" />
        Searching places…
      </div>
    );
  } else if (error) {
    dropdownBody = (
      <div className="px-3 py-4 text-sm">
        <p className="text-danger">
          Place search isn&apos;t available right now.
        </p>
        {typedPlace && (
          <button
            type="button"
            onClick={() => add(typedPlace)}
            className="mt-2 text-left font-semibold text-action hover:underline"
          >
            Add &ldquo;{typedPlace}&rdquo; as typed (or press Enter)
          </button>
        )}
      </div>
    );
  } else if (results.length === 0) {
    dropdownBody = (
      <p className="px-3 py-4 text-sm text-muted">
        No places found. Try a city, state or country.
      </p>
    );
  } else {
    dropdownBody = results.map((place, i) => {
      const selected = isSelected(place.label);
      return (
        <button
          key={place.label}
          type="button"
          role="option"
          data-index={i}
          aria-selected={i === highlighted}
          disabled={selected || atMax}
          onMouseEnter={() => setHighlighted(i)}
          onClick={() => add(place.label)}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
            i === highlighted ? "bg-border/25" : ""
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action-tint-bg text-action">
            <MapPin size={15} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-ink">
              {place.name}
            </span>
            <span className="block truncate text-xs text-muted">
              {place.detail}
            </span>
          </span>
          {selected && <span className="text-xs text-muted">Added</span>}
        </button>
      );
    });
  }

  return (
    <div>
      <Popover.Root open={showDropdown} onOpenChange={setOpen}>
        <Popover.Anchor asChild>
          <div ref={anchorRef} className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
              <MapPin size={16} />
            </span>
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setOpen(true);
                // A search is about to start, unless only spaces changed
                // (then the search text is the same and nothing reruns).
                if (e.target.value.trim() !== query) {
                  setSearching(true);
                  setSearchFailed(false);
                }
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder={atMax ? `Limit reached (${max})` : placeholder}
              disabled={atMax}
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={showDropdown}
              aria-controls={listId}
              aria-autocomplete="list"
              className="w-full rounded-xl border border-action/50 bg-white py-3 pl-10 pr-10 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-action/30 disabled:opacity-60"
            />
            {loading && (
              <Loader2
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-muted"
              />
            )}
          </div>
        </Popover.Anchor>

        <Popover.Portal>
          {/* Portalled so the stepper card's overflow-hidden can't clip it. */}
          <Popover.Content
            side="bottom"
            align="start"
            sideOffset={6}
            collisionPadding={12}
            // Keep typing focus in the input, and don't treat a click on the
            // input itself as an "outside" click that closes the list.
            onOpenAutoFocus={(e) => e.preventDefault()}
            onInteractOutside={(e) => {
              if (anchorRef.current?.contains(e.target as Node)) {
                e.preventDefault();
              }
            }}
            className="z-50 w-(--radix-popover-trigger-width) rounded-xl border border-border bg-white p-1.5 shadow-lg"
          >
            <div
              ref={listRef}
              id={listId}
              // Lenis (site-wide smooth scroll) otherwise swallows the wheel.
              data-lenis-prevent
              role="listbox"
              className="max-h-[min(18rem,calc(var(--radix-popover-content-available-height)-1rem))] overflow-y-auto overscroll-contain pr-1 [scrollbar-color:#d6d0c4_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d6d0c4] [&::-webkit-scrollbar-track]:bg-transparent"
            >
              {dropdownBody}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {values.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {values.map((value) => (
            <span
              key={value}
              className="flex items-center gap-1.5 rounded-full bg-action-tint-bg px-3 py-1.5 text-sm font-medium text-action"
            >
              {value}
              <button
                type="button"
                onClick={() => remove(value)}
                aria-label={`Remove ${value}`}
                className="text-action/70 hover:text-action"
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}

      <p className="mt-2 text-xs text-muted">
        {values.length}/{max} · pick places from the search results
      </p>
    </div>
  );
}
