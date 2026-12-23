"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const button =
  "h-10 rounded-full px-5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50";

/** Approve or reject one request. Both ask once more before doing anything. */
export default function RefundDecision({
  id,
  amount,
  canReject,
}: {
  id: string;
  amount: string;
  canReject: boolean;
}) {
  const router = useRouter();
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setWorking(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/refunds/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: note.trim() || undefined }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.message ?? "Something went wrong. Refresh and check.");
      }
    } catch {
      setError("No answer from the server. Refresh and check the status.");
    }
    setWorking(false);
    setDecision(null);
    router.refresh();
  };

  return (
    <div className="mt-5 border-t border-hairline pt-4">
      {decision ? (
        <>
          <label
            htmlFor={`note-${id}`}
            className="text-sm font-semibold text-ink"
          >
            Note to the customer{decision === "approve" && " (optional)"}
          </label>
          <textarea
            id={`note-${id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            className="mt-2 w-full rounded-xl border border-border bg-white p-3 text-sm text-ink outline-none focus:ring-2 focus:ring-action/30"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={send}
              disabled={working || (decision === "reject" && !note.trim())}
              className={`${button} bg-ink text-white hover:bg-action`}
            >
              {working
                ? "Working…"
                : decision === "approve"
                  ? `Refund ${amount}`
                  : "Reject request"}
            </button>
            <button
              type="button"
              onClick={() => setDecision(null)}
              disabled={working}
              className={`${button} text-secondary hover:bg-subtle-bg`}
            >
              Back
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDecision("approve")}
            className={`${button} bg-ink text-white hover:bg-action`}
          >
            Approve
          </button>
          {canReject && (
            <button
              type="button"
              onClick={() => setDecision("reject")}
              className={`${button} border border-border text-ink hover:bg-subtle-bg`}
            >
              Reject
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
