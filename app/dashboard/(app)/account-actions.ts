"use server";

import { cookies, headers } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { billing } from "@/lib/billing";
import {
  activeAccountCookie,
  multipleAccountsReady,
  syncAccount,
  whyUsernameUnavailable,
} from "@/lib/accounts";
import { normalizeUsername } from "@/service/utils";
import { getDashboardUser } from "../lib/session";

type Result = { ok: true } | { ok: false; message: string };

const TRY_AGAIN = "Something went wrong. Please try again.";

// Instagram handles: letters, numbers, full stops and underscores, up to 30.
const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .pipe(
    z
      .string()
      .min(1, "Enter the Instagram username.")
      .max(30, "Instagram usernames are 30 characters at most.")
      .regex(
        /^[a-z0-9._]+$/,
        "Usernames only have letters, numbers, full stops and underscores.",
      ),
  );

/** Show another of the customer's Instagram accounts. */
export async function switchAccount(signupId: string): Promise<Result> {
  const { accounts } = await getDashboardUser();
  if (!accounts.some((a) => a.id === signupId)) {
    return { ok: false, message: "That account isn't on your dashboard." };
  }
  (await cookies()).set(activeAccountCookie(signupId));
  refresh();
  return { ok: true };
}

/** Before payment: is this a handle they can add? */
export async function checkNewAccount(username: string): Promise<Result> {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }
  const { accounts } = await getDashboardUser();
  try {
    if (!(await multipleAccountsReady())) {
      return {
        ok: false,
        message:
          "Adding accounts isn't switched on yet. Please chat with us and we'll add it for you.",
      };
    }
    const reason = await whyUsernameUnavailable(parsed.data, accounts);
    return reason ? { ok: false, message: reason } : { ok: true };
  } catch (err) {
    console.error("Checking new account failed:", err);
    return { ok: false, message: TRY_AGAIN };
  }
}

const startSchema = z.object({
  plan: z.enum(["grow", "scale"]),
  username: usernameSchema,
  profilePicUrl: z.string().max(2000).optional(),
});

/** What the payment window needs, and what to confirm once it's approved. */
interface NewAccountCheckout {
  signupId: string;
  provider: string;
  subscriptionId: string;
}

/**
 * The customer opened the payment window: save the new account and start its
 * subscription. It stays off the dashboard until it's paid for.
 */
export async function startNewAccount(
  input: z.input<typeof startSchema>,
): Promise<
  { ok: true; checkout: NewAccountCheckout } | { ok: false; message: string }
> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: TRY_AGAIN };
  const { plan, username, profilePicUrl } = parsed.data;
  const {
    user,
    accounts,
    email,
    subscription: current,
  } = await getDashboardUser();

  try {
    const reason = await whyUsernameUnavailable(username, accounts);
    if (reason) return { ok: false, message: reason };

    const signupId = await saveUnpaidAccount(user.id, {
      instagram_username: username,
      instagram_profile_pic: profilePicUrl || "",
      email: email ?? user.email,
      plan,
    });
    const origin = (await headers()).get("origin");
    const { provider, providerSubscriptionId } = await billing.startCheckout({
      signupId,
      product: { kind: "plan", items: [plan] },
      // The customer already had their trial, so it's charged today.
      freeTrial: false,
      existingCustomer: true,
      returnUrl: new URL("/dashboard/billing", origin ?? undefined).href,
      // Billing details are the customer's, so carry them over.
      customer: {
        email: (email ?? user.email)?.toLowerCase() ?? null,
        fullName: current?.fullName ?? null,
        country: current?.country ?? null,
        postalCode: current?.postalCode ?? null,
        addressLine1: current?.addressLine1 ?? null,
        addressLine2: current?.addressLine2 ?? null,
        city: current?.city ?? null,
        state: current?.state ?? null,
        instagramUsername: username,
      },
    });
    return {
      ok: true,
      checkout: { signupId, provider, subscriptionId: providerSubscriptionId },
    };
  } catch (err) {
    console.error("Starting a new account failed:", err);
    return { ok: false, message: TRY_AGAIN };
  }
}

/** One row per handle, however often the payment window is opened. */
async function saveUnpaidAccount(
  userId: string,
  details: Record<string, string | null>,
): Promise<string> {
  const { data: earlier, error } = await supabaseAdmin
    .from("Signup")
    .select("id")
    .eq("user_id", userId)
    .eq("instagram_username", details.instagram_username)
    .limit(1);
  if (error) throw error;

  const table = supabaseAdmin.from("Signup");
  const saved = await (
    earlier.length
      ? table.update(details).eq("id", earlier[0].id)
      : table.insert({ ...details, user_id: userId })
  )
    .select("id")
    .single();
  if (saved.error) throw saved.error;
  return saved.data.id;
}

const confirmSchema = z.object({
  signupId: z.uuid(),
  provider: z.string().min(1).max(30),
  subscriptionId: z.string().min(1).max(64),
});

/**
 * After the customer approves the new account's subscription: check it with
 * the payment provider, queue the account's onboarding and show it. If this
 * never arrives, the webhook does the same.
 */
export async function addInstagramAccount(
  input: NewAccountCheckout,
): Promise<Result> {
  const parsed = confirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: TRY_AGAIN };
  const { signupId, provider, subscriptionId } = parsed.data;
  const { user } = await getDashboardUser();

  try {
    const { data: signup, error } = await supabaseAdmin
      .from("Signup")
      .select("id")
      .eq("id", signupId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!signup) return { ok: false, message: TRY_AGAIN };

    await syncAccount(
      await billing.confirmCheckout({
        signupId,
        provider,
        providerSubscriptionId: subscriptionId,
      }),
    );
    (await cookies()).set(activeAccountCookie(signupId));
    return { ok: true };
  } catch (err) {
    console.error("Add account failed:", err, { subscriptionId, signupId });
    // They've approved it, so they must be able to reach us.
    return {
      ok: false,
      message:
        "Your payment went through, but we couldn't finish adding the account. Refresh in a minute; if it isn't there, chat with us and we'll add it for you.",
    };
  }
}
