"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil } from "lucide-react";

type DialogComponent = typeof import("./EditAnswersDialog").default;

// The onboarding questions are kept out of the page's first download, then
// fetched while the browser is idle (or on hover), so Edit opens at once.
// Loaded by hand rather than with next/dynamic: a lazy component makes React
// hold the first open back by about 300 ms, even when its code is ready.
let loading: Promise<DialogComponent> | null = null;
const loadDialog = () => {
  loading ??= import("./EditAnswersDialog").then(
    (m) => m.default,
    (error) => {
      loading = null; // Let the next press try again.
      throw error;
    },
  );
  return loading;
};
const preload = () => void loadDialog().catch(() => {});

/** The Edit button on Targeting & strategy, and the dialog it opens. */
export default function EditAnswers({
  answers,
  manager,
}: {
  answers: Record<string, unknown>;
  manager: string;
}) {
  const [Dialog, setDialog] = useState<DialogComponent | null>(null);
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      loadDialog().then(
        (component) => live && setDialog(() => component),
        () => {},
      );
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(load, { timeout: 4000 });
      return () => {
        live = false;
        window.cancelIdleCallback(id);
      };
    }
    const id = window.setTimeout(load, 2000);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, []);

  const openDialog = () => {
    if (Dialog) return setOpen(true);
    if (waiting) return;
    setWaiting(true);
    loadDialog()
      .then(
        (component) => {
          setDialog(() => component);
          setOpen(true);
        },
        (error) => console.error("Loading the Edit dialog failed:", error),
      )
      .finally(() => setWaiting(false));
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-label="Edit your onboarding answers"
        aria-busy={waiting || undefined}
        onClick={openDialog}
        onPointerEnter={preload}
        onFocus={preload}
        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-white px-3 text-[13px] font-semibold text-ink outline-none transition-colors duration-150 hover:border-action-tint hover:bg-action-tint-bg hover:text-action-active focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
      >
        {waiting ? (
          <Loader2 size={14} className="animate-spin" aria-hidden />
        ) : (
          <Pencil size={14} aria-hidden />
        )}
        Edit
      </button>
      {open && Dialog && (
        <Dialog
          answers={answers}
          manager={manager}
          returnFocusTo={buttonRef}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
