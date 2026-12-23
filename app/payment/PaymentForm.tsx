"use client";

import { useEffect, useRef, useState } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useAppDispatch, useAppSelector } from "@/libs/store";
import { setPayment } from "@/libs/dataslice";
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import ConfirmAgain from "@/components/payment/ConfirmAgain";
import { useSubscriptionCheckout } from "@/hook/useSubscriptionCheckout";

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

const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "IN", name: "India" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "AE", name: "United Arab Emirates" },
];

const inputClass =
  "w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-action/30";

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
  const [fullName, setFullName] = useState("");
  const [typedEmail, setTypedEmail] = useState("");
  const [country, setCountry] = useState("US");

  // The account is created with the signup email, so it can't be changed
  // here. Only ask for one if we somehow don't know it.
  const knownEmail = signupEmail || signup?.email || "";
  const email = knownEmail || typedEmail;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const formValid = emailValid && fullName.trim().length > 0;

  // PayPalButtons can hold on to the callbacks from its first render, which
  // would see the empty initial form. Read the latest values through a ref.
  const formRef = useRef({
    fullName,
    email,
    country,
    plan,
    price,
    freeTrial,
  });
  useEffect(() => {
    formRef.current = { fullName, email, country, plan, price, freeTrial };
  }, [fullName, email, country, plan, price, freeTrial]);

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
    <div className="mt-8 space-y-6">
      {/* From PayPal closing until the next page opens (or an error). */}
      {submitting && (
        <FullScreenLoader
          title="Confirming your subscription…"
          description="This takes a few seconds. Please don't close or refresh this page."
        />
      )}

      <div>
        <label
          htmlFor="fullName"
          className="mb-2 block text-sm font-semibold text-ink"
        >
          Full name
        </label>
        <input
          id="fullName"
          type="text"
          required
          autoComplete="name"
          placeholder="Your full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="payment-email"
          className="mb-2 block text-sm font-semibold text-ink"
        >
          Email{" "}
          <span className="font-normal text-muted-foreground">
            for receipts and your login
          </span>
        </label>
        {knownEmail ? (
          <p
            id="payment-email"
            className="rounded-xl border border-border bg-subtle-bg px-3.5 py-3 text-sm text-ink"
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

      <div>
        <label
          htmlFor="country"
          className="mb-2 block text-sm font-semibold text-ink"
        >
          Country
        </label>
        <select
          id="country"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className={inputClass}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* What they pay and when: one box, three lines */}
      <div>
        <dl className="space-y-1.5 rounded-xl border border-border bg-  white px-4 py-3 text-sm">
          <div className="flex items-baseline justify-between gap-4 border-b border-border pb-1.5">
            <dt className="font-semibold text-ink">Due today</dt>
            <dd className="font-heading text-lg font-bold text-ink">
              {freeTrial ? "$0" : `$${price}`}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-secondary">
              {freeTrial ? "First" : "Next"} payment <span className="text-muted">•</span>{" "}
              {firstChargeLabel}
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
                style={{ layout: "vertical", shape: "pill", label: "subscribe" }}
                createSubscription={() =>
                  checkout.start({
                    kind: "plan",
                    items: [formRef.current.plan],
                    fullName: formRef.current.fullName,
                    country: formRef.current.country,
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
