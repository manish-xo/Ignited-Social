"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { ArrowLeft, Loader2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { PayPalButtons, PayPalScriptProvider } from "@paypal/react-paypal-js";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import InstagramUsernameInput from "@/components/signup/InstagramUsernameInput";
import { openChat } from "@/components/chat/openChat";
import { BothPlan } from "@/lib/plans";
import { createClient } from "@/lib/supabaseClient";
import { resetAll } from "@/libs/dataslice";
import { cn } from "@/lib/utils";
import {
  addInstagramAccount,
  checkNewAccount,
  startNewAccount,
} from "../../(app)/account-actions";

type PlanSlug = "grow" | "scale";

const PLANS: PlanSlug[] = ["grow", "scale"];

const handleOf = (value: string) =>
  value.trim().replace(/^@/, "").toLowerCase();

/**
 * "Jan 22, 2027": the second payment. Added accounts have no free trial (the
 * customer had theirs with their first account), so PayPal charges today and
 * then monthly.
 */
const nextChargeDate = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

/** Best effort: the account's picture, for the summary and the switcher. */
async function lookUpPicture(handle: string): Promise<string | null> {
  try {
    const res = await fetch(
      `/api/instagram/search?${new URLSearchParams({ type: "account", q: handle })}`,
    );
    const body = await res.json();
    const match = (
      body?.data as
        { username: string; profilePicUrl: string | null }[] | undefined
    )?.find((a) => a.username?.toLowerCase() === handle);
    return match?.profilePicUrl ?? null;
  } catch {
    return null;
  }
}

/**
 * Add another Instagram account: handle and plan, then the PayPal
 * subscription, then onboarding for the new account.
 */
export default function AddAccountDialog({
  defaultPlan,
  onClose,
}: {
  defaultPlan: PlanSlug;
  onClose: () => void;
}) {
  const router = useRouter();
  const dispatch = useDispatch();
  const ids = useId();

  const [step, setStep] = useState<"details" | "pay">("details");
  const [username, setUsername] = useState("");
  const [plan, setPlan] = useState<PlanSlug>(defaultPlan);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    message: string;
    chat?: boolean;
  } | null>(null);
  const [picture, setPicture] = useState<string | null>(null);

  const handle = handleOf(username);
  const chosen = BothPlan[plan];

  // PayPal keeps the callbacks from its first render: read current values here.
  const latest = useRef({ handle, plan, picture });
  useEffect(() => {
    latest.current = { handle, plan, picture };
  }, [handle, plan, picture]);

  const formRef = useRef<HTMLFormElement>(null);
  const focusUsername = () =>
    formRef.current
      ?.querySelector<HTMLInputElement>("input[type=text]")
      ?.focus();

  const toPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checking) return;
    setError(null);
    setChecking(true);
    const [result, pic] = await Promise.all([
      checkNewAccount(username).catch(() => ({
        ok: false as const,
        message: "Something went wrong. Please try again.",
      })),
      // Picked from the list: we have the picture. Typed: look it up.
      picture ? Promise.resolve(picture) : lookUpPicture(handle),
    ]);
    setChecking(false);
    if (!result.ok) {
      setError({ message: result.message });
      focusUsername();
      return;
    }
    setPicture(pic);
    setStep("pay");
  };

  // What PayPal's window is open for, and why it couldn't be opened.
  type Started = Awaited<ReturnType<typeof startNewAccount>>;
  const checkout = useRef<Extract<Started, { ok: true }>["checkout"]>(null);
  const refusal = useRef<string | null>(null);

  const createSubscription = async () => {
    setError(null);
    refusal.current = null;
    const { handle: h, plan: p, picture: pic } = latest.current;
    const started = await startNewAccount({
      plan: p,
      username: h,
      profilePicUrl: pic ?? undefined,
    });
    if (!started.ok) {
      refusal.current = started.message;
      throw new Error(started.message);
    }
    checkout.current = started.checkout;
    return started.checkout.subscriptionId;
  };

  const onApproved = async () => {
    if (!checkout.current) return;
    setSubmitting(true);
    setError(null);
    const result = await addInstagramAccount(checkout.current).catch(() => ({
      ok: false as const,
      message:
        "Your payment went through, but we couldn't add the account. Please chat with us and we'll add it for you.",
    }));

    if (!result.ok) {
      setSubmitting(false);
      setError({ message: result.message, chat: true });
      router.refresh();
      return;
    }
    // Saved details in this browser belong to the first account; the
    // onboarding steps then ask the server for the new one.
    dispatch(resetAll());
    await createClient()
      .auth.refreshSession()
      .catch(() => {});
    router.push("/onboarding");
  };

  return (
    <Dialog.Root
      open
      // Always modal: switching it off mid-way would rebuild the contents and
      // lose the chosen account.
      onOpenChange={(open) => !open && !submitting && onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 motion-safe:animate-in motion-safe:fade-in" />
        {/* PayPal can open its checkout as an overlay on the page instead of
            a window. The open dialog turns off clicks on everything else, so
            turn them back on for PayPal's overlay. */}
        {step === "pay" && (
          <style>{`[id^="zoid-paypal"],.paypal-checkout-sandbox{pointer-events:auto}`}</style>
        )}
        <Dialog.Content
          data-lenis-prevent
          // Clicks in PayPal's checkout land outside the dialog: keep it open.
          onInteractOutside={(e) => step === "pay" && e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            focusUsername();
          }}
          // From sm up it's a centred card: let the account suggestions hang
          // below it instead of being clipped.
          className="fixed inset-x-0 bottom-0 z-50 max-h-[calc(100dvh-24px)] overflow-y-auto rounded-t-2xl sm:max-h-none sm:overflow-visible bg-white text-ink shadow-[0_30px_80px_-20px_rgb(34_31_27/0.45)] outline-none motion-safe:animate-in motion-safe:fade-in sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(440px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-6">
            <div className="min-w-0">
              {step === "pay" && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep("details");
                  }}
                  disabled={submitting}
                  className="-ml-1 mb-2 inline-flex cursor-pointer items-center gap-1 rounded-full px-1 text-xs font-semibold text-secondary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
                >
                  <ArrowLeft size={14} aria-hidden />
                  Change details
                </button>
              )}
              <Dialog.Title className="text-xl font-bold leading-tight tracking-[-0.03em]">
                {step === "details"
                  ? "Add an Instagram account"
                  : "Start the plan"}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-secondary">
                {step === "details"
                  ? "It gets its own plan, growth chart and targeting."
                  : "After this, you'll set up its targeting, like you did for your first account."}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Close"
              disabled={submitting}
              className="-mr-2 -mt-1 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action disabled:opacity-50"
            >
              <X size={18} aria-hidden />
            </Dialog.Close>
          </div>

          {/* Stays mounted while paying, so "Change details" keeps the choice. */}
          <form
            ref={formRef}
            onSubmit={toPayment}
            noValidate
            hidden={step !== "details"}
            className="px-6 pb-6 pt-5"
          >
            {/* The same account search as signup: pick from the list (with
                  the picture) or type the exact handle. */}
            <InstagramUsernameInput
              invalid={!!error && step === "details"}
              onSelect={(selected, suggestion) => {
                // It reports on every keystroke; only act on real changes.
                const pic = suggestion?.profilePicUrl ?? null;
                if (selected === username && pic === picture) return;
                setUsername(selected);
                setPicture(pic);
                setError(null);
              }}
            />
            {error && step === "details" && (
              <p
                id={`${ids}-error`}
                role="alert"
                className="mt-2 text-sm text-danger-ink"
              >
                {error.message}
              </p>
            )}

            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Plan</legend>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {PLANS.map((slug) => {
                  const p = BothPlan[slug];
                  const selected = plan === slug;
                  return (
                    <label
                      key={slug}
                      className={cn(
                        "relative flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-150 has-focus-visible:ring-2 has-focus-visible:ring-action has-focus-visible:ring-offset-2",
                        selected
                          ? "border-action bg-action-tint-bg shadow-[inset_0_0_0_1px_var(--color-action)]"
                          : "border-border-strong hover:border-secondary",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${ids}-plan`}
                        value={slug}
                        checked={selected}
                        onChange={() => setPlan(slug)}
                        className="sr-only"
                      />
                      <span className="text-[15px] font-semibold">
                        {p.name}
                      </span>
                      <span className="text-sm text-secondary">
                        ${p.price}
                        <span className="text-xs">/mo</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={checking || !handle}
              className="mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-action text-[15px] font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50"
            >
              {checking && (
                <Loader2 size={16} className="animate-spin" aria-hidden />
              )}
              {checking ? "Checking the account…" : "Continue to payment"}
            </button>
            <p className="mt-3 text-center text-xs text-secondary">
              Billed separately through PayPal. You&apos;ll see it in Billing.
            </p>
          </form>
          {step === "pay" && (
            <div className="px-6 pb-6 pt-5">
              <div className="flex items-center gap-3 rounded-xl bg-subtle-bg px-3.5 py-3">
                <InstagramAvatar
                  src={picture}
                  username={handle}
                  size={40}
                  className="shrink-0"
                  fallbackClassName="bg-action-tint text-sm font-bold text-action-active"
                />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">
                    @{handle}
                  </p>
                  <p className="text-sm text-secondary">{chosen.name} plan</p>
                </div>
              </div>

              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-2">
                  <dt className="font-semibold">Due today</dt>
                  <dd className="text-lg font-bold">${chosen.price}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 pt-0.5">
                  <dt className="text-secondary">
                    Then monthly, from {nextChargeDate()}
                  </dt>
                  <dd className="font-medium">
                    ${chosen.price}
                    <span className="text-xs font-normal text-secondary">
                      /mo
                    </span>
                  </dd>
                </div>
              </dl>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl bg-danger-bg px-3.5 py-3 text-sm text-danger-ink"
                >
                  <p>{error.message}</p>
                  {error.chat && (
                    <button
                      type="button"
                      onClick={() => void openChat()}
                      className="mt-2 cursor-pointer font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-action"
                    >
                      Chat with us
                    </button>
                  )}
                </div>
              )}

              <div className="relative mt-5 min-h-[50px]">
                {submitting && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-xl bg-white/90 text-sm font-semibold">
                    <Loader2 size={16} className="animate-spin" aria-hidden />
                    Adding @{handle}…
                  </div>
                )}
                {/* Hidden once the account couldn't be saved: they've paid. */}
                {!error?.chat && (
                  <PayPalScriptProvider
                    options={{
                      clientId: process.env
                        .NEXT_PUBLIC_PAYPAL_CLIENT_ID as string,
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
                      createSubscription={createSubscription}
                      onApprove={onApproved}
                      onError={(err) => {
                        console.error("PayPal SDK error (add account):", err);
                        setError({
                          message:
                            refusal.current ??
                            "PayPal couldn't complete that. Please try again.",
                        });
                      }}
                    />
                  </PayPalScriptProvider>
                )}
              </div>
              <p className="mt-3 text-center text-xs text-secondary">
                No free trial here: that came with your first account. Cancel
                anytime in Billing.
              </p>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
