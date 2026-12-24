"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import type { SubscriptionKind } from "@/lib/billing/types";

interface StartInput {
  kind: SubscriptionKind;
  items: string[];
  fullName?: string;
  country?: string;
  postalCode?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  /** Whether the page promised free days; the server refuses if that's wrong. */
  freeTrial?: boolean;
}

interface Approved {
  provider: string;
  subscriptionId: string;
}

const messageFrom = (error: unknown, fallback: string): string =>
  (axios.isAxiosError(error) && error.response?.data?.message) || fallback;

/**
 * Buying a subscription: our server creates it, the customer approves it with
 * the payment provider, our server confirms it. `onConfirmed` runs before
 * moving on to the next step.
 *
 * If confirming fails, `retry` is set. Offer that instead of the payment
 * button: it re-checks the same subscription, so they can't end up paying twice.
 */
export function useSubscriptionCheckout(
  onConfirmed?: (subscriptionId: string) => void,
) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<Approved | null>(null);
  const provider = useRef("");
  // The payment button reports our own errors back to onError; this stops its
  // general message from replacing the specific one.
  const explained = useRef(false);

  /** For the payment button: answers with the subscription to approve. */
  const start = async (input: StartInput): Promise<string> => {
    explained.current = false;
    setError(null);
    try {
      const { data } = await axios.post("/api/billing/subscriptions", input);
      if (data.next) {
        explained.current = true;
        setSubmitting(true);
        router.replace(data.next);
        throw new Error("Already past this step");
      }
      provider.current = data.provider;
      return data.subscriptionId;
    } catch (err) {
      if (!explained.current) {
        explained.current = true;
        setError(
          messageFrom(
            err,
            "We couldn't start your subscription. Please try again.",
          ),
        );
      }
      throw err;
    }
  };

  const confirm = async (approved: Approved) => {
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await axios.post(
        "/api/billing/subscriptions/confirm",
        approved,
      );
      onConfirmed?.(data.subscriptionId);
      // replace: Back mustn't return to the paid-for form.
      router.replace(data.next);
    } catch (err) {
      console.error("Confirming the subscription failed:", err);
      setUnconfirmed(approved);
      setError(
        messageFrom(
          err,
          "We couldn't confirm your subscription yet. Please try again.",
        ),
      );
      setSubmitting(false);
    }
  };

  /** For the payment button: the customer approved it. */
  const approve = (subscriptionId: string) =>
    confirm({ provider: provider.current, subscriptionId });

  /** For the payment button: something went wrong on the provider's side. */
  const fail = (err: unknown) => {
    console.error("Payment provider error:", err);
    if (explained.current) return;
    setError("PayPal couldn't complete that. Please try again.");
  };

  return {
    start,
    approve,
    fail,
    retry: unconfirmed ? () => confirm(unconfirmed) : null,
    submitting,
    setSubmitting,
    error,
    setError,
  };
}
