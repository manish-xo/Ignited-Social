"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";

/** The updated list, or the reason the typed value can't be added. */
export type AddResult =
  | { values: string[]; error: null }
  | { values: null; error: string };

export interface TypedListInputProps {
  /** Saved values, shown as chips. */
  values: string[];
  onChange: (values: string[]) => void;
  /** What is typed in the box but not added yet. Held by the step so it can
   *  check it again when Next is pressed. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Shown under the box, e.g. after a failed check on Next. */
  error: string | null;
  onErrorChange: (error: string | null) => void;
  max: number;
  placeholder: string;
  icon: ReactNode;
  /** Why the typed text isn't acceptable yet, or null. Runs while typing. */
  getError: (draft: string) => string | null;
  /** Full check when adding: format, duplicates and the limit. */
  addValue: (values: string[], draft: string, max: number) => AddResult;
}

/**
 * A box where the customer types values one at a time (no lookup), with the
 * added ones shown as chips. The checks are passed in, so the same box serves
 * usernames and hashtags.
 */
export default function TypedListInput({
  values,
  onChange,
  draft,
  onDraftChange,
  error,
  onErrorChange,
  max,
  placeholder,
  icon,
  getError,
  addValue,
}: TypedListInputProps) {
  const errorId = useId();
  const atMax = values.length >= max;

  const add = () => {
    const result = addValue(values, draft, max);
    if (result.error !== null) return onErrorChange(result.error);
    onChange(result.values);
    onDraftChange("");
    onErrorChange(null);
  };

  const remove = (value: string) => {
    onChange(values.filter((v) => v !== value));
  };

  const handleChange = (text: string) => {
    onDraftChange(text);
    // Check while typing, but stay quiet on an empty box.
    onErrorChange(text.trim() ? getError(text) : null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (draft.trim()) add();
    } else if (e.key === "Backspace" && draft === "" && values.length > 0) {
      remove(values[values.length - 1]);
    }
  };

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
            {icon}
          </span>
          <input
            type="text"
            value={draft}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={atMax ? `Limit reached (${max})` : placeholder}
            disabled={atMax}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            className={`w-full rounded-xl border bg-white py-3 pl-10 pr-3.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 disabled:opacity-60 ${
              error
                ? "border-danger focus:ring-danger/30"
                : "border-action/50 focus:ring-action/30"
            }`}
          />
        </div>
        <button
          type="button"
          onClick={add}
          disabled={atMax || !draft.trim()}
          className="h-[46px] shrink-0 rounded-xl border border-border px-5 text-sm font-semibold text-ink transition-colors hover:bg-border/20 disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {error && (
        <p id={errorId} role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}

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
    </div>
  );
}
