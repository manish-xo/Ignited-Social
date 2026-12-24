"use client";

import { useEffect, useRef, useState } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useAppDispatch, useAppSelector } from "@/libs/store";
import { setPayment } from "@/libs/dataslice";
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import ConfirmAgain from "@/components/payment/ConfirmAgain";
import { useSubscriptionCheckout } from "@/hook/useSubscriptionCheckout";
import { ChevronDown } from "lucide-react";
import { countryOptions } from "@/lib/countries";
import { addressFormat } from "@/lib/regions";
import { cn } from "@/lib/utils";

interface PaymentFormProps {
  plan: "grow" | "scale";
  planName: string;
  price: number;
  username: string;
  /** The email they signed up with (from the checkout cookie), if known. */
  signupEmail: string;
  /** Without it the first month is charged today. */
  freeTrial: boolean;
  /** When PayPal takes the next payment after today, e.g. "15 Dec". */
  firstChargeLabel: string;
  /** The same date with the year, e.g. "Dec 15, 2026". */
  cancelByLabel: string;
}

// All 249 countries, A to Z.
const COUNTRIES = countryOptions();

type Address = {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
};

const EMPTY_ADDRESS: Address = {
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
};

function Field({
  id,
  label,
  optional = false,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[13px] font-semibold text-ink"
      >
        {label}
        {optional && (
          <span className="font-normal text-muted-foreground"> (optional)</span>
        )}
      </label>
      {children}
    </div>
  );
}

function Chevron() {
  return (
    <ChevronDown
      size={16}
      aria-hidden
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-secondary"
    />
  );
}

const inputClass =
  "h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-ink placeholder:text-placeholder transition-[border-color,box-shadow] duration-150 focus:border-action focus:outline-none focus:ring-[3px] focus:ring-action/15";

export default function PaymentForm({
  plan,
  planName,
  price,
  username: usernameFromServer,
  signupEmail,
  freeTrial,
  firstChargeLabel,
  cancelByLabel,
}: PaymentFormProps) {
  const dispatch = useAppDispatch();
  // Fallback for when the checkout cookie is missing: signup also keeps the
  // user in Redux.
  const signup = useAppSelector((state) => state.dataSlice.signup);
  const username = usernameFromServer || signup?.username || "";
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const [typedEmail, setTypedEmail] = useState("");
  const [country, setCountry] = useState("");
  const [address, setAddress] = useState<Address>(EMPTY_ADDRESS);

  // The account is created with the signup email, so it can't be changed
  // here. Only ask for one if we somehow don't know it.
  const knownEmail = signupEmail || signup?.email || "";
  const email = knownEmail || typedEmail;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  // Which of State and ZIP the country uses, what they're called, and
  // whether they're required (Google's address data, lib/regions).
  const { state: stateField, zip: zipField } = addressFormat(country);
  const regions = stateField?.options ?? null;
  // City shares its row with whichever of State and ZIP the country uses.
  const rowCount = 1 + (stateField ? 1 : 0) + (zipField ? 1 : 0);
  const cityClass =
    rowCount === 3
      ? "col-span-6 sm:col-span-2"
      : rowCount === 2
        ? "col-span-3"
        : "col-span-6";
  const pairClass = rowCount === 3 ? "col-span-3 sm:col-span-2" : "col-span-3";
  const addressValid =
    address.addressLine1.trim().length > 0 &&
    address.city.trim().length > 0 &&
    (!stateField?.required || address.state.trim().length > 0) &&
    (!zipField?.required || address.postalCode.trim().length > 0);
  const formValid =
    emailValid &&
    country.length > 0 &&
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    addressValid;

  const setField =
    (key: keyof Address) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setAddress((a) => ({ ...a, [key]: e.target.value }));

  // PayPalButtons can hold on to the callbacks from its first render, which
  // would see the empty initial form. Read the latest values through a ref.
  const formRef = useRef({
    fullName,
    email,
    country,
    address,
    plan,
    price,
    freeTrial,
  });
  useEffect(() => {
    formRef.current = {
      fullName,
      email,
      country,
      address,
      plan,
      price,
      freeTrial,
    };
  }, [fullName, email, country, address, plan, price, freeTrial]);

  // Saved in the database by the API; keep a copy in Redux too so the next
  // pages can read it.
  const checkout = useSubscriptionCheckout((subscriptionId) => {
    const form = formRef.current;
    dispatch(
      setPayment({
        paymentId: subscriptionId,
        username,
        email: form.email,
        plan: form.plan,
        amount: form.price,
        paymentMethod: "paypal",
        status: "active",
        fullName: form.fullName,
        country: form.country,
      }),
    );
  });
  const { submitting, error } = checkout;

  return (
    <div className="mt-7 space-y-5">
      {/* From PayPal closing until the next page opens (or an error). */}
      {submitting && (
        <FullScreenLoader
          title="Confirming your subscription…"
          description="This takes a few seconds. Please don't close or refresh this page."
        />
      )}

      <fieldset className="grid grid-cols-6 gap-x-3 gap-y-3.5">
        <legend className="sr-only">Billing details</legend>

        <Field id="firstName" label="First name" className="col-span-3">
          <input
            id="firstName"
            type="text"
            required
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field id="lastName" label="Last name" className="col-span-3">
          <input
            id="lastName"
            type="text"
            required
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="col-span-6">
          <label
            htmlFor="payment-email"
            className="mb-1.5 block text-[13px] font-semibold text-ink"
          >
            Email{" "}
            <span className="font-normal text-muted-foreground">
              for receipts and your login
            </span>
          </label>
          {knownEmail ? (
            <p
              id="payment-email"
              className="flex h-10 items-center rounded-lg border border-border bg-subtle-bg px-3 text-sm text-ink"
            >
              {knownEmail}
            </p>
          ) : (
            <input
              id="payment-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={typedEmail}
              onChange={(e) => setTypedEmail(e.target.value)}
              className={inputClass}
            />
          )}
        </div>

        <Field id="country" label="Country" className="col-span-6">
          <div className="relative">
            <select
              id="country"
              autoComplete="country"
              required
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                // Another country's state or postcode doesn't carry over.
                setAddress((a) => ({ ...a, state: "", postalCode: "" }));
              }}
              className={cn(
                inputClass,
                "cursor-pointer appearance-none pr-10",
                !country && "text-placeholder",
              )}
            >
              <option value="" disabled>
                Select your country
              </option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code} className="text-ink">
                  {c.name}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </Field>

        {/* The rest depends on the country (labels, state list, postcode),
            so it only appears once one is picked. */}
        {country && (
          <div className="col-span-6 grid grid-cols-6 gap-x-3 gap-y-3.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-200">
            <Field
              id="addressLine1"
              label="Street address"
              className="col-span-6 sm:col-span-3"
            >
              <input
                id="addressLine1"
                type="text"
                required
                autoComplete="address-line1"
                placeholder="Street and number"
                value={address.addressLine1}
                onChange={setField("addressLine1")}
                className={inputClass}
              />
            </Field>
            <Field
              id="addressLine2"
              label="Apartment, suite"
              optional
              className="col-span-6 sm:col-span-3"
            >
              <input
                id="addressLine2"
                type="text"
                autoComplete="address-line2"
                value={address.addressLine2}
                onChange={setField("addressLine2")}
                className={inputClass}
              />
            </Field>

            <Field id="city" label="City" className={cityClass}>
              <input
                id="city"
                type="text"
                required
                autoComplete="address-level2"
                value={address.city}
                onChange={setField("city")}
                className={inputClass}
              />
            </Field>
            {stateField && (
              <Field
                id="state"
                label={stateField.label}
                optional={!stateField.required}
                className={pairClass}
              >
                {regions ? (
                  <div className="relative">
                    <select
                      id="state"
                      required={stateField.required}
                      autoComplete="address-level1"
                      value={address.state}
                      onChange={setField("state")}
                      className={cn(
                        inputClass,
                        "cursor-pointer appearance-none pr-10",
                        !address.state && "text-placeholder",
                      )}
                    >
                      <option value="" disabled={stateField.required}>
                        Select
                      </option>
                      {/* A looked-up value that isn't on the list still shows. */}
                      {address.state &&
                        !regions.some((r) => r.code === address.state) && (
                          <option value={address.state}>{address.state}</option>
                        )}
                      {regions.map((r) => (
                        <option
                          key={r.code}
                          value={r.code}
                          className="text-ink"
                        >
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <Chevron />
                  </div>
                ) : (
                  <input
                    id="state"
                    type="text"
                    required={stateField.required}
                    autoComplete="address-level1"
                    value={address.state}
                    onChange={setField("state")}
                    className={inputClass}
                  />
                )}
              </Field>
            )}
            {zipField && (
              <Field
                id="postalCode"
                label={zipField.label}
                optional={!zipField.required}
                className={pairClass}
              >
                <input
                  id="postalCode"
                  type="text"
                  required={zipField.required}
                  autoComplete="postal-code"
                  value={address.postalCode}
                  onChange={setField("postalCode")}
                  className={inputClass}
                />
              </Field>
            )}
          </div>
        )}
      </fieldset>

      {/* What they pay and when: one box, three lines */}
      <div>
        <dl className="space-y-1.5 rounded-xl border border-border bg-white px-4 py-3 text-sm">
          <div className="flex items-baseline justify-between gap-4 border-b border-border pb-1.5">
            <dt className="font-semibold text-ink">Due today</dt>
            <dd className="font-heading text-lg font-bold text-ink">
              {freeTrial ? "$0" : `$${price}`}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-secondary">
              {freeTrial ? "First" : "Next"} payment{" "}
              <span className="text-muted">•</span> {firstChargeLabel}
            </dt>
            <dd className="font-medium text-ink">${price}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-secondary">Monthly after that</dt>
            <dd className="font-medium text-ink">
              ${price}
              <span className="text-xs font-normal text-muted">/month</span>
            </dd>
          </div>
        </dl>
        {/* Sits right under the box so it reads as part of it */}
        <p className="mt-2 text-center text-xs text-muted">
          Cancel before{" "}
          <span className="font-semibold text-ink">{cancelByLabel}</span>
          {freeTrial
            ? ` and you won't be charged.`
            : ` and you won't be charged again.`}
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-danger/10 px-3 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}

      <div>
        {checkout.retry ? (
          <ConfirmAgain onRetry={checkout.retry} disabled={submitting} />
        ) : (
          <div
            className={
              !formValid || submitting ? "pointer-events-none opacity-40" : ""
            }
          >
            <PayPalScriptProvider
              options={{
                clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID as string,
                vault: true,
                intent: "subscription",
              }}
            >
              <PayPalButtons
                style={{
                  layout: "vertical",
                  shape: "pill",
                  label: "subscribe",
                }}
                createSubscription={() =>
                  checkout.start({
                    kind: "plan",
                    items: [formRef.current.plan],
                    fullName: formRef.current.fullName,
                    country: formRef.current.country,
                    ...formRef.current.address,
                    freeTrial: formRef.current.freeTrial,
                  })
                }
                onApprove={async (data) => {
                  if (data.subscriptionID) {
                    await checkout.approve(data.subscriptionID);
                  }
                }}
                onError={checkout.fail}
              />
            </PayPalScriptProvider>
          </div>
        )}
      </div>
    </div>
  );
}
