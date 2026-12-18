"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Pencil } from "lucide-react";

// The onboarding questions are only downloaded once Edit is pressed.
const EditAnswersDialog = dynamic(() => import("./EditAnswersDialog"), {
  ssr: false,
});

/** The Edit button on Targeting & strategy, and the dialog it opens. */
export default function EditAnswers({
  answers,
  manager,
}: {
  answers: Record<string, unknown>;
  manager: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-label="Edit your onboarding answers"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-white px-3 text-[13px] font-semibold text-ink outline-none transition-colors duration-150 hover:border-action-tint hover:bg-action-tint-bg hover:text-action-active focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
      >
        <Pencil size={14} aria-hidden />
        Edit
      </button>
      {open && (
        <EditAnswersDialog
          answers={answers}
          manager={manager}
          returnFocusTo={buttonRef}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
