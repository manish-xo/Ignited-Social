"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getDashboardUser } from "../../lib/session";

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter the billing name.").max(120),
  country: z
    .string()
    .trim()
    .regex(/^[A-Z]{2}$/, "Pick a country."),
  postalCode: z
    .string()
    .trim()
    .max(16, "That ZIP or postal code is too long.")
    .regex(/^[A-Za-z0-9 -]*$/, "Use letters, numbers, spaces or dashes."),
});

/**
 * The billing name, country and ZIP shown on Billing and printed on receipts,
 * for the account being viewed. PayPal keeps its own copy; this doesn't
 * change the payment method.
 */
export async function updateBillingDetails(
  input: z.input<typeof detailsSchema>,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }
  const { subscription } = await getDashboardUser();
  if (!subscription?.paypal_subscription_id) {
    return {
      ok: false,
      message: "There's no subscription on this account yet.",
    };
  }

  const { name, country, postalCode } = parsed.data;
  const { error } = await supabaseAdmin
    .from("paypal_subscriptions")
    .update({
      full_name: name,
      country,
      postal_code: postalCode.toUpperCase() || null,
    })
    .eq("paypal_subscription_id", subscription.paypal_subscription_id);
  if (error) {
    console.error("Saving billing details failed:", error);
    return { ok: false, message: "Couldn't save. Please try again." };
  }

  refresh();
  return { ok: true };
}
