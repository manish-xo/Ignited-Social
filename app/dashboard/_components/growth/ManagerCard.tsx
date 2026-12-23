"use client";

import { useId, useState, useTransition } from "react";
import { Loader2, Mail, MessageSquare, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { sendManagerFeedback } from "../../(app)/actions";
import { formatDate } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { GrowthManager } from "../../lib/types";

const MAX_COMMENT = 1000;

/** The popup for writing feedback about the Brand Manager. */
function FeedbackDialog({
  manager,
  initialComment,
  onClose,
  onSaved,
}: {
  manager: string;
  initialComment: string;
  onClose: () => void;
  onSaved: (comment: string) => void;
}) {
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const commentId = useId();
  const empty = !comment.trim();

  const send = () => {
    if (empty || pending) return;
    setError(null);
    startTransition(async () => {
      const res = await sendManagerFeedback(comment).catch(() => null);
      if (!res?.ok) {
        setError(
          res?.message ?? "Your feedback wasn't saved. Please try again.",
        );
        return;
      }
      onSaved(comment.trim());
      showSuccessToast({
        title: "Thanks for your feedback",
        description: `We've saved your feedback on ${manager}.`,
      });
      onClose();
    });
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 motion-safe:animate-in motion-safe:fade-in" />
        <Dialog.Content
          data-lenis-prevent
          className="fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-24px)] overflow-y-auto rounded-t-2xl bg-white text-ink shadow-[0_30px_80px_-20px_rgb(34_31_27/0.45)] outline-none motion-safe:animate-in motion-safe:fade-in sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(440px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="px-6 pb-6 pt-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Dialog.Title className="text-xl font-bold leading-tight tracking-[-0.03em]">
                  Feedback for {manager}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-secondary">
                  Tell us what&rsquo;s going well, or what {manager} could do
                  better. It goes to our team.
                </Dialog.Description>
              </div>
              <Dialog.Close
                disabled={pending}
                aria-label="Close"
                className="-mr-2 -mt-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action"
              >
                <X size={20} aria-hidden />
              </Dialog.Close>
            </div>

            <label htmlFor={commentId} className="sr-only">
              Your feedback
            </label>
            <textarea
              id={commentId}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={MAX_COMMENT}
              rows={5}
              autoFocus
              placeholder="Write your feedback…"
              className="mt-5 block w-full resize-none rounded-xl border border-border bg-white px-3.5 py-3 text-sm leading-relaxed text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted hover:border-border-strong focus:border-action focus:ring-3 focus:ring-action/15"
            />
            {comment.length > MAX_COMMENT - 200 && (
              <p className="mt-1 text-right text-xs tabular-nums text-secondary">
                {comment.length}/{MAX_COMMENT}
              </p>
            )}

            {error && (
              <p role="alert" className="mt-3 text-sm text-danger-ink">
                {error}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <Dialog.Close
                type="button"
                disabled={pending}
                className="h-11 cursor-pointer rounded-full px-4 text-sm font-semibold text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action"
              >
                Cancel
              </Dialog.Close>
              <button
                type="submit"
                disabled={empty || pending}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50"
              >
                {pending && (
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                )}
                {pending ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default function ManagerCard({
  manager,
  comment: savedComment,
  username,
}: {
  manager: GrowthManager;
  comment: string | null;
  username: string | null;
}) {
  const [comment, setComment] = useState(savedComment ?? "");
  const [open, setOpen] = useState(false);
  const since = formatDate(manager.managingSince);

  return (
    <section
      aria-label="Your Brand Manager"
      className="overflow-hidden rounded-xl border border-action-on-dark bg-white shadow-[0_10px_28px_rgb(90_76_224/0.14),0_1px_2px_rgb(34_31_27/0.05)]"
    >
      <div className="flex items-center gap-4 border-b border-action-tint bg-linear-155 from-action-tint to-action-tint-bg px-[18px] py-5">
        <span
          aria-hidden
          className="grid size-[68px] shrink-0 place-items-center rounded-full bg-action text-2xl font-bold text-white ring-2 ring-action-on-dark-border ring-offset-3 ring-offset-white"
        >
          {manager.avatarInitial}
        </span>
        <div>
          <h2 className="text-2xl font-bold leading-tight tracking-[-0.035em] text-ink">
            {manager.name}
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-action-active">
            Your Brand Manager
          </p>
        </div>
      </div>

      <div className="px-[18px] pb-4 pt-3.5">
        {since && (
          <p className="mb-3.5 flex items-baseline justify-between gap-3 text-sm text-secondary">
            <span className="font-semibold tracking-[-0.028em] text-ink">
              Managing since
            </span>
            {since}
          </p>
        )}

        <a
          href={supportMailto(
            `Message for ${manager.name}`,
            username ? `Instagram: @${username}\n\n` : undefined,
          )}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-action text-[13px] font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
        >
          <Mail size={16} aria-hidden />
          Email {manager.name}
        </a>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-2.5 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-border text-[13px] font-semibold text-ink outline-none transition-colors duration-150 hover:border-border-strong hover:bg-subtle-bg focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
        >
          <MessageSquare size={16} aria-hidden />
          {comment ? "Edit your feedback" : `Give feedback on ${manager.name}`}
        </button>
      </div>

      {open && (
        <FeedbackDialog
          manager={manager.name}
          initialComment={comment}
          onClose={() => setOpen(false)}
          onSaved={setComment}
        />
      )}
    </section>
  );
}
