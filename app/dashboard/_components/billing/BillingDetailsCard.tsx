"use client";

import { useId, useMemo, useRef, useState, useTransition } from "react";
import { Loader2, Lock } from "lucide-react";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { countryName, countryOptions } from "@/lib/countries";
import { addressFormat } from "@/lib/regions";
import { updateBillingDetails } from "../../(app)/billing/actions";
import type { BillingDetails } from "../../lib/types";
import { ListRow, PanelHeading, smallButton } from "./parts";

const field =
  "h-10 w-full rounded-xl border border-border-strong bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-action focus:ring-[3px] focus:ring-action/15";

type Form = {
  name: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
};

const toForm = (b: BillingDetails): Form => ({
  name: b.name ?? "",
  addressLine1: b.addressLine1 ?? "",
  addressLine2: b.addressLine2 ?? "",
  city: b.city ?? "",
  state: b.state ?? "",
  country: b.country ?? "US",
  postalCode: b.postalCode ?? "",
});

function Field({
  id,
  label,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold">
        {label}
        {optional && (
          <span className="font-normal text-muted"> (optional)</span>
        )}
      </label>
      {children}
    </div>
  );
}

/**
 * Who the account is billed to. The name and address start as what the
 * customer entered in the PayPal checkout and can be edited here (they're
 * shown on receipts); the payment method itself lives in PayPal.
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
  const [form, setForm] = useState(() => toForm(billing));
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
    setForm(toForm(shown));
    setError(null);
    setEditing(true);
  };

  const stopEditing = () => {
    setEditing(false);
    // Back to the button that opened the form.
    requestAnimationFrame(() => editRef.current?.focus());
  };

  // Which of State and ZIP this country uses, and what they're called.
  const { state: stateField, zip: zipField } = addressFormat(form.country);
  const regions = stateField?.options ?? null;
  const cityRowCols =
    1 + (stateField ? 1 : 0) + (zipField ? 1 : 0) === 3
      ? "sm:grid-cols-3"
      : stateField || zipField
        ? "sm:grid-cols-2"
        : "";

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const next = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v.trim()]),
    ) as Form;
    // A field the country doesn't use isn't kept.
    if (!stateField) next.state = "";
    if (!zipField) next.postalCode = "";
    if (stateField?.required && !next.state) {
      setError(`Pick a ${stateField.label.toLowerCase()}.`);
      return;
    }
    if (zipField?.required && !next.postalCode) {
      setError(`Enter the ${zipField.label}.`);
      return;
    }
    startSaving(async () => {
      if (!demo) {
        const result = await updateBillingDetails(next).catch(() => ({
          ok: false as const,
          message: "Couldn't save. Please try again.",
        }));
        if (!result.ok) {
          setError(result.message);
          return;
        }
      }
      setShown({
        ...shown,
        name: next.name,
        addressLine1: next.addressLine1 || null,
        addressLine2: next.addressLine2 || null,
        city: next.city || null,
        state: next.state || null,
        country: next.country,
        postalCode: next.postalCode.toUpperCase() || null,
      });
      showSuccessToast({
        title: "Billing details saved",
        description: "New receipts will show them.",
      });
      stopEditing();
    });
  };

  const set =
    (key: keyof Form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  // Street, unit, then "City, State ZIP".
  const address = [
    shown.addressLine1,
    shown.addressLine2,
    [[shown.city, shown.state].filter(Boolean).join(", "), shown.postalCode]
      .filter(Boolean)
      .join(" "),
    countryName(shown.country),
  ].filter((line): line is string => !!line);

  const notGiven = (
    <span className="text-sm font-normal text-muted">Not given</span>
  );
  const value =
    "min-w-0 text-right text-sm font-medium text-ink [overflow-wrap:anywhere]";

  return (
    <>
      <PanelHeading
        id="billing-details-title"
        title="Billing details"
        subtitle="Shown on your receipts and invoices."
        action={
          !editing && (
            <button
              ref={editRef}
              type="button"
              onClick={startEditing}
              className={smallButton}
            >
              Edit
            </button>
          )
        }
        className="mb-1.5"
      />
      {editing ? (
        <form onSubmit={save} noValidate className="mt-4 grid gap-4">
          <Field id={`${ids}-name`} label="Billing name">
            <input
              id={`${ids}-name`}
              value={form.name}
              onChange={set("name")}
              autoComplete="name"
              autoFocus
              className={field}
            />
          </Field>
          <Field id={`${ids}-country`} label="Country">
            <select
              id={`${ids}-country`}
              value={form.country}
              onChange={(e) =>
                // Another country's state or postcode doesn't carry over.
                setForm((f) => ({
                  ...f,
                  country: e.target.value,
                  state: "",
                  postalCode: "",
                }))
              }
              autoComplete="country"
              className={field}
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id={`${ids}-line1`} label="Address">
            <input
              id={`${ids}-line1`}
              value={form.addressLine1}
              onChange={set("addressLine1")}
              autoComplete="address-line1"
              placeholder="Street and number"
              className={field}
            />
            <input
              aria-label="Apartment, suite or unit (optional)"
              value={form.addressLine2}
              onChange={set("addressLine2")}
              autoComplete="address-line2"
              placeholder="Apartment, suite or unit (optional)"
              className={`${field} mt-2`}
            />
          </Field>
          <div className={`grid gap-4 ${cityRowCols}`}>
            <Field id={`${ids}-city`} label="City">
              <input
                id={`${ids}-city`}
                value={form.city}
                onChange={set("city")}
                autoComplete="address-level2"
                className={field}
              />
            </Field>
            {stateField && (
              <Field
                id={`${ids}-state`}
                label={stateField.label}
                optional={!stateField.required}
              >
                {regions ? (
                  <select
                    id={`${ids}-state`}
                    value={form.state}
                    onChange={set("state")}
                    autoComplete="address-level1"
                    className={field}
                  >
                    <option value="" disabled={stateField.required}>
                      Select
                    </option>
                    {/* A saved value that isn't on the list still shows. */}
                    {form.state &&
                      !regions.some((r) => r.code === form.state) && (
                        <option value={form.state}>{form.state}</option>
                      )}
                    {regions.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`${ids}-state`}
                    value={form.state}
                    onChange={set("state")}
                    autoComplete="address-level1"
                    className={field}
                  />
                )}
              </Field>
            )}
            {zipField && (
              <Field
                id={`${ids}-zip`}
                label={zipField.label}
                optional={!zipField.required}
              >
                <input
                  id={`${ids}-zip`}
                  value={form.postalCode}
                  onChange={set("postalCode")}
                  autoComplete="postal-code"
                  className={field}
                />
              </Field>
            )}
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
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:opacity-60"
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
              className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div>
            <ListRow label="Payment method">
              <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-ink">
                <span
                  aria-hidden
                  className="grid size-6 place-items-center rounded-[7px] bg-action-tint text-xs font-bold text-action-hover"
                >
                  P
                </span>
                PayPal
              </span>
            </ListRow>
            <ListRow label="Name">
              <span className={value}>{shown.name ?? notGiven}</span>
            </ListRow>
            <ListRow label="Email">
              <span className={value}>{shown.email ?? notGiven}</span>
            </ListRow>
            <ListRow label="Address" className="items-start">
              {address.length ? (
                <span className={value}>
                  {address.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              ) : (
                notGiven
              )}
            </ListRow>
          </div>
          <p className="mt-3.5 flex items-center gap-2 text-[12.5px] text-muted">
            <Lock size={13} aria-hidden className="shrink-0" />
            Payments are handled by PayPal. We never see your card.
          </p>
        </>
      )}
    </>
  );
}
