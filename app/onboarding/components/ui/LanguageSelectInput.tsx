"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, Languages, X } from "lucide-react";
import { Popover } from "radix-ui";

interface LanguageSelectInputProps {
  /** Saved as English language names, e.g. ["English", "Spanish"]. */
  values: string[];
  onChange: (values: string[]) => void;
  max: number;
  placeholder: string;
}

// ISO 639-1 codes. The names come from the browser's built-in
// Intl.DisplayNames, so there's no outside service to call or wait for.
// The first few are shown at the top before anything is typed.
const POPULAR = ["en", "es", "fr", "de", "pt", "it", "ar", "hi", "zh"];
const OTHERS = [
  "af",
  "am",
  "az",
  "bg",
  "bn",
  "cs",
  "cy",
  "da",
  "el",
  "et",
  "fa",
  "fi",
  "ga",
  "gu",
  "ha",
  "he",
  "hr",
  "hu",
  "hy",
  "id",
  "is",
  "ja",
  "ka",
  "kk",
  "km",
  "kn",
  "ko",
  "ku",
  "lo",
  "lt",
  "lv",
  "mk",
  "ml",
  "mn",
  "mr",
  "ms",
  "my",
  "ne",
  "nl",
  "no",
  "pa",
  "pl",
  "ps",
  "ro",
  "ru",
  "si",
  "sk",
  "sl",
  "so",
  "sq",
  "sr",
  "sv",
  "sw",
  "ta",
  "te",
  "th",
  "tl",
  "tr",
  "uk",
  "ur",
  "uz",
  "vi",
  "yo",
  "zu",
];

interface Language {
  code: string;
  /** English name, which is what gets saved. */
  name: string;
  /** The language's own name for itself, e.g. "Español". */
  native: string;
}

function buildLanguages(): Language[] {
  const english = new Intl.DisplayNames(["en"], { type: "language" });
  const toLanguage = (code: string): Language => {
    const name = english.of(code) ?? code;
    let native = name;
    try {
      const own = new Intl.DisplayNames([code], { type: "language" }).of(code);
      if (own) native = own.charAt(0).toLocaleUpperCase(code) + own.slice(1);
    } catch {
      // Browser without data for this language: the English name will do.
    }
    return { code, name, native };
  };
  const others = OTHERS.map(toLanguage).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  return [...POPULAR.map(toLanguage), ...others];
}

export default function LanguageSelectInput({
  values,
  onChange,
  max,
  placeholder,
}: LanguageSelectInputProps) {
  const languages = useMemo(() => buildLanguages(), []);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const atMax = values.length >= max;
  const query = text.trim().toLowerCase();
  const isSelected = (name: string) => values.includes(name);

  // Matches either the English or the native name, so "deutsch" finds
  // German too. Words that start with the query come first.
  const results = useMemo(() => {
    if (!query) return languages;
    const starts: Language[] = [];
    const contains: Language[] = [];
    for (const lang of languages) {
      const names = [lang.name.toLowerCase(), lang.native.toLowerCase()];
      if (names.some((n) => n.startsWith(query))) starts.push(lang);
      else if (names.some((n) => n.includes(query))) contains.push(lang);
    }
    return [...starts, ...contains];
  }, [languages, query]);

  // Keep the highlighted row in view while arrowing through the list.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${highlighted}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);

  // The language now in the box, if what's there is a real language name
  // (English or native). Picking from the list puts its name in the box;
  // the Add button then adds it as a chip.
  const match = query
    ? languages.find(
        (l) =>
          l.name.toLowerCase() === query || l.native.toLowerCase() === query,
      )
    : undefined;
  const canAdd = !!match && !isSelected(match.name) && !atMax;

  const choose = (lang: Language) => {
    setText(lang.name);
    setOpen(false);
    inputRef.current?.focus();
  };

  // Adds a language as a chip and clears the box.
  const addLanguage = (name: string) => {
    if (isSelected(name) || atMax) return;
    onChange([...values, name]);
    setText("");
    setHighlighted(0);
    // Stay closed after adding; the list opens again when they click or
    // type in the box.
    setOpen(false);
  };

  const add = () => {
    if (match && canAdd) addLanguage(match.name);
  };

  const remove = (name: string) => onChange(values.filter((v) => v !== name));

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
      // List open: one Enter adds the highlighted language straight away.
      // List closed with a language in the box: Enter works like Add.
      const pick = results[highlighted];
      if (open && pick && !isSelected(pick.name)) addLanguage(pick.name);
      else add();
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && text === "" && values.length > 0) {
      remove(values[values.length - 1]);
    }
  };

  return (
    <div>
      <div className="flex gap-2">
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Anchor asChild>
            <div ref={anchorRef} className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
                <Languages size={16} />
              </span>
              <input
                ref={inputRef}
                id="target-languages"
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setHighlighted(0);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onClick={() => setOpen(true)}
                onKeyDown={handleKeyDown}
                placeholder={atMax ? `Limit reached (${max})` : placeholder}
                autoComplete="off"
                spellCheck={false}
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                className="block h-12 w-full rounded-xl border border-border bg-white pl-11 pr-4 text-sm text-ink transition-colors placeholder:text-placeholder hover:border-action/40 focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30"
              />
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
                aria-multiselectable
                className="max-h-[min(16rem,calc(var(--radix-popover-content-available-height)-1rem))] overflow-y-auto overscroll-contain pr-1 [scrollbar-color:#d6d0c4_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d6d0c4] [&::-webkit-scrollbar-track]:bg-transparent"
              >
                {results.length === 0 ? (
                  <p className="px-3 py-4 text-sm text-muted">
                    No language matches &ldquo;{text.trim()}&rdquo;.
                  </p>
                ) : (
                  results.map((lang, i) => {
                    const selected = isSelected(lang.name);
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        role="option"
                        data-index={i}
                        aria-selected={selected}
                        disabled={selected || atMax}
                        onMouseEnter={() => setHighlighted(i)}
                        onClick={() => choose(lang)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm disabled:cursor-default disabled:opacity-60 ${
                          i === highlighted ? "bg-border/25" : ""
                        }`}
                      >
                        <span className="min-w-0">
                          <span
                            className={
                              selected
                                ? "font-semibold text-action"
                                : "text-ink"
                            }
                          >
                            {lang.name}
                          </span>
                          {lang.native !== lang.name && (
                            <span className="ml-2 text-xs text-muted">
                              {lang.native}
                            </span>
                          )}
                        </span>
                        {selected && (
                          <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
                            <Check size={13} /> Added
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <button
          type="button"
          onClick={add}
          disabled={!canAdd}
          className="h-12 shrink-0 rounded-xl border border-border px-5 text-sm font-semibold text-ink transition-colors hover:bg-border/20 disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {values.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {values.map((name) => (
            <span
              key={name}
              className="flex items-center gap-1.5 rounded-full bg-action-tint-bg px-3 py-1.5 text-sm font-medium text-action"
            >
              {name}
              <button
                type="button"
                onClick={() => remove(name)}
                aria-label={`Remove ${name}`}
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
