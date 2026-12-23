import { notFound } from "next/navigation";
import { StatusChip } from "@/app/dashboard/_components/ui";
import { formatDate, formatMoney } from "@/app/dashboard/lib/format";
import { getAdmin } from "@/lib/auth/session";
import { refunds } from "@/lib/billing";
import type { RefundForReview } from "@/lib/billing/refund-store";
import RefundDecision from "./RefundDecision";

const LIMIT = 100;

/** Where a refund's status isn't the name of its chip. */
const CHIP: Record<string, string> = {
  completed: "refunded",
  failed: "refund_failed",
};

function Request({ refund }: { refund: RefundForReview }) {
  const { subscription: s } = refund;
  const facts = [
    ["Plan", s.items.join(", ")],
    ["Instagram", s.instagramUsername && `@${s.instagramUsername}`],
    ["Customer since", formatDate(s.createdAt)],
    ["Cancelled", formatDate(s.cancelledAt)],
    ["Reason for cancelling", s.cancelReason],
    ["PayPal payment", refund.paymentId],
    ["PayPal refund", refund.refundId],
    ["Decided", formatDate(refund.reviewedAt)],
  ].filter(([, value]) => value);

  return (
    <li className="dash-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">
            {s.fullName || s.email || "Unknown customer"}
          </p>
          <p className="truncate text-sm text-secondary">
            {s.email} · asked {formatDate(refund.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold tabular-nums text-ink">
            {formatMoney(refund.amount, refund.currency)}
          </span>
          <StatusChip
            status={CHIP[refund.status] ?? refund.status}
          />
        </div>
      </div>

      <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-subtle-bg p-4 text-sm text-ink">
        {refund.reason}
      </p>

      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="break-words text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      {refund.note && (
        <p className="mt-4 text-sm text-secondary">
          Note to customer: {refund.note}
        </p>
      )}
      {refund.lastError && (
        <p className="mt-4 break-words rounded-xl bg-warning-bg p-3 text-sm text-warning-ink">
          {refund.status === "processing"
            ? "PayPal didn't answer, so approve it again to finish it. "
            : "PayPal refused it. "}
          {refund.lastError}
        </p>
      )}

      {["requested", "processing", "failed"].includes(refund.status) && (
        <RefundDecision
          id={refund.id}
          amount={formatMoney(refund.amount, refund.currency)}
          canReject={refund.status !== "processing"}
        />
      )}
    </li>
  );
}

export default async function RefundsPage() {
  // Anyone else gets a plain 404, so the page doesn't show it exists.
  if (!(await getAdmin())) notFound();

  const [open, decided] = await Promise.all([
    refunds.listForReview(["requested", "processing", "failed"], LIMIT),
    refunds.listForReview(["completed", "rejected"], LIMIT),
  ]);

  return (
    <main className="min-h-screen bg-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-ink">
          Refund requests
        </h1>
        <p className="mt-2 text-sm text-secondary">
          Approving sends the full payment back through PayPal and ends the
          customer&apos;s access right away. It can&apos;t be undone.
          Someone who cancelled while their payment was under review has no
          access; rejecting theirs gives the paid month back.
        </p>

        <h2 className="mt-8 text-lg font-bold text-ink">
          To review ({open.length})
        </h2>
        {open.length ? (
          <ul className="mt-3 space-y-4">
            {open.map((r) => (
              <Request key={r.id} refund={r} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-secondary">Nothing to review.</p>
        )}

        {decided.length > 0 && (
          <>
            <h2 className="mt-10 text-lg font-bold text-ink">Decided</h2>
            <ul className="mt-3 space-y-4">
              {decided.map((r) => (
                <Request key={r.id} refund={r} />
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
