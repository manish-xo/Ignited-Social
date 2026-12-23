"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import { Loader2, Lock } from "lucide-react";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { countryName, countryOptions } from "@/lib/countries";
import { updateBillingDetails } from "../../(app)/billing/actions";
import type { BillingDetails } from "../../lib/types";
import { BillingCard, DetailRow, pillButton } from "./parts";

const field =
  "h-10 w-full rounded-xl border border-border-strong bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-action focus:ring-[3px] focus:ring-action/15";

/**
 * Who the account is billed to. The name, country and ZIP can be edited here
 * (they're shown on receipts); the payment method itself lives in PayPal.
 */
export default function BillingDetailsCard({
  billing,
  demo = false,
}: {
  billing: BillingDetails;
  /** Preview page: edits stay on the page and aren't saved. */
  demo?: boolean;
}) {
  const ids = useId();
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(billing);
  const [name, setName] = useState(billing.name ?? "");
  const [country, setCountry] = useState(billing.country ?? "US");
  const [zip, setZip] = useState(billing.postalCode ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const editRef = useRef<HTMLButtonElement>(null);
  const countries = useMemo(() => countryOptions(), []);

  // A newer copy from the server (after a save) replaces the local one.
  const [prev, setPrev] = useState(billing);
  if (prev !== billing) {
    setPrev(billing);
    setShown(billing);
  }

  const startEditing = () => {
    setName(shown.name ?? "");
    setCountry(shown.country ?? "US");
    setZip(shown.postalCode ?? "");
    setError(null);
    setEditing(true);
  };

  const stopEditing = () => {
    setEditing(false);
    // Back to the button that opened the form.
    requestAnimationFrame(() => editRef.current?.focus());
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startSaving(async () => {
      const next = { name: name.trim(), country, postalCode: zip.trim() };
      if (demo) {
        setShown({
          ...shown,
          name: next.name,
          country,
          postalCode: next.postalCode || null,
        });
      } else {
        const result = await updateBillingDetails(next).catch(() => ({
          ok: false as const,
          message: "Couldn't save. Please try again.",
        }));
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setShown({
          ...shown,
          name: next.name,
          country,
          postalCode: next.postalCode.toUpperCase() || null,
        });
      }
      showSuccessToast({
        title: "Billing details saved",
        description: "New receipts will show them.",
      });
      stopEditing();
    });
  };

  const notGiven = <span className="font-normal text-muted">Not given</span>;

  return (
    <BillingCard
      id="billing-details-title"
      title="Billing details"
      action={
        !editing && (
          <button
            ref={editRef}
            type="button"
            onClick={startEditing}
            className={pillButton}
          >
            Edit
          </button>
        )
      }
    >
      {editing ? (
        <form onSubmit={save} noValidate className="mt-5 grid gap-4">
          <div>
            <label
              htmlFor={`${ids}-name`}
              className="mb-1.5 block text-[13px] font-semibold"
            >
              Billing name
            </label>
            <input
              id={`${ids}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              autoFocus
              className={field}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
            <div>
              <label
                htmlFor={`${ids}-country`}
                className="mb-1.5 block text-[13px] font-semibold"
              >
                Country
              </label>
              <select
                id={`${ids}-country`}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                autoComplete="country"
                className={field}
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor={`${ids}-zip`}
                className="mb-1.5 block text-[13px] font-semibold"
              >
                ZIP code
              </label>
              <input
                id={`${ids}-zip`}
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                autoComplete="postal-code"
                className={field}
              />
            </div>
          </div>
          <p className="text-xs text-secondary">
            To change the payment method or PayPal email, use Manage in PayPal.
          </p>
          {error && (
            <p role="alert" className="text-sm text-danger-ink">
              {error}
            </p>
          )}
          <div className="flex gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {saving && (
                <Loader2 size={15} className="animate-spin" aria-hidden />
              )}
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={stopEditing}
              disabled={saving}
              className="h-10 cursor-pointer rounded-full px-4 text-sm font-semibold text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <dl className="mt-2">
            <DetailRow label="Payment method">
              <span className="inline-flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="grid size-6 place-items-center rounded-md bg-action-tint-bg text-[11px] font-bold text-action-active"
                >
                  P
                </span>
                PayPal
              </span>
            </DetailRow>
            <DetailRow label="Billing name">{shown.name ?? notGiven}</DetailRow>
            <DetailRow label="Email">
              <span title={shown.email ?? undefined}>
                {shown.email ?? notGiven}
              </span>
            </DetailRow>
            <DetailRow label="Country">
              {countryName(shown.country) ?? notGiven}
            </DetailRow>
            <DetailRow label="ZIP code">
              {shown.postalCode ?? notGiven}
            </DetailRow>
          </dl>
          <p className="mt-3 flex items-center gap-2 text-xs text-secondary">
            <Lock size={13} aria-hidden className="shrink-0" />
            Payments are handled by PayPal. We never see your card.
          </p>
        </>
      )}
    </BillingCard>
  );
}
