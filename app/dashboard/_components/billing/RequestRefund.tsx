"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Asks for a payment back, with a reason. An admin decides on it. */
export default function RequestRefund({
  subscriptionId,
}: {
  subscriptionId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId, reason: reason.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message);
      router.refresh(); // the payment now shows "Refund requested"
    } catch (err) {
      setError(
        (err instanceof Error && err.message) ||
          "Something went wrong. Please try again.",
      );
      setSending(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded text-[13px] font-semibold text-action-hover underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-action"
      >
        Request a refund
      </button>
    );
  }

  return (
    <form onSubmit={send} className="max-w-md font-normal">
      <label
        htmlFor={`refund-${subscriptionId}`}
        className="text-[13px] font-semibold text-ink"
      >
        Why would you like a refund?
      </label>
      <textarea
        id={`refund-${subscriptionId}`}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={1000}
        rows={3}
        autoFocus
        className="mt-1.5 w-full rounded-xl border border-border bg-white p-3 text-sm text-ink outline-none focus:ring-2 focus:ring-action/30"
      />
      <p className="mt-1 text-[12.5px] text-muted">
        Our team reviews every request, and you&apos;ll see the answer here. If
        it&apos;s approved, your access ends right away.
      </p>
      {error && (
        <p role="alert" className="mt-1 text-[13px] text-danger-ink">
          {error}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        <button
          type="submit"
          disabled={sending || !reason.trim()}
          className="h-9 rounded-full bg-ink px-4 text-[13px] font-semibold text-white transition-colors hover:bg-action disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send request"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={sending}
          className="h-9 rounded-full px-3 text-[13px] font-semibold text-secondary hover:bg-subtle-bg"
        >
          Not now
        </button>
      </div>
    </form>
  );
}
