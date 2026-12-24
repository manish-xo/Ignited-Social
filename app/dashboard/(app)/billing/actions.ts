"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { billing } from "@/lib/billing";
import { getDashboardUser } from "../../lib/session";

const detailsSchema = z.object({
  name: z.string().trim().min(1, "Enter the billing name.").max(120),
  addressLine1: z.string().trim().max(200, "That address is too long."),
  addressLine2: z.string().trim().max(200, "That address is too long."),
  city: z.string().trim().max(120, "That city name is too long."),
  state: z.string().trim().max(120, "That state name is too long."),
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
 * The billing name and address shown on Billing and printed on receipts,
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
  const { signupId, subscription } = await getDashboardUser();
  if (!signupId || !subscription) {
    return {
      ok: false,
      message: "There's no subscription on this account yet.",
    };
  }

  const { name, addressLine1, addressLine2, city, state, country, postalCode } =
    parsed.data;
  try {
    await billing.updateCustomerDetails({
      signupId,
      id: subscription.id,
      details: {
        fullName: name,
        addressLine1: addressLine1 || null,
        addressLine2: addressLine2 || null,
        city: city || null,
        state: state || null,
        country,
        postalCode: postalCode.toUpperCase() || null,
      },
    });
  } catch (error) {
    console.error("Saving billing details failed:", error);
    return { ok: false, message: "Couldn't save. Please try again." };
  }

  refresh();
  return { ok: true };
}
