"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { paypalFetch } from "@/lib/paypal/client";
import { noTrialPlanId, noTrialPlansReady } from "@/lib/paypal/plans";
import {
  activeAccountCookie,
  multipleAccountsReady,
  pendingOnboarding,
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
    // Added accounts are charged from day one (the customer already had
    // their free trial), so they need the no-trial PayPal plans.
    if (!noTrialPlansReady() || !(await multipleAccountsReady())) {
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

const addSchema = z.object({
  subscriptionID: z.string().min(1).max(64),
  plan: z.enum(["grow", "scale"]),
  username: usernameSchema,
  profilePicUrl: z.string().max(2000).optional(),
});

/**
 * After PayPal approves the new account's subscription: check it with PayPal,
 * save the account and its plan, and queue its onboarding.
 */
export async function addInstagramAccount(
  input: z.input<typeof addSchema>,
): Promise<Result> {
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: TRY_AGAIN };
  const { subscriptionID, plan, username, profilePicUrl } = parsed.data;
  const {
    user,
    accounts,
    email,
    subscription: current,
  } = await getDashboardUser();

  // Paid, but the account couldn't be saved: they must be able to reach us.
  const PAID_NOT_SAVED =
    "Your payment went through, but we couldn't add the account. Please chat with us and we'll add it for you.";

  try {
    const sub = await paypalFetch(
      `/v1/billing/subscriptions/${subscriptionID}`,
    );
    // Right after approval PayPal can still say APPROVED for a few seconds.
    if (!["ACTIVE", "APPROVED"].includes(sub.status)) {
      return {
        ok: false,
        message:
          "PayPal hasn't confirmed the subscription yet. Please try again.",
      };
    }
    // Must be the no-trial plan: an added account doesn't get a second trial.
    if (sub.plan_id !== noTrialPlanId(plan)) {
      console.error("Add account: PayPal plan mismatch", {
        subscriptionID,
        claimed: plan,
        actual: sub.plan_id,
      });
      return { ok: false, message: PAID_NOT_SAVED };
    }

    // Pressed twice, or the first try timed out after saving: already done.
    const { data: existing } = await supabaseAdmin
      .from("paypal_subscriptions")
      .select("signup_id")
      .eq("paypal_subscription_id", subscriptionID)
      .maybeSingle();
    if (
      existing?.signup_id &&
      accounts.some((a) => a.id === existing.signup_id)
    ) {
      (await cookies()).set(activeAccountCookie(existing.signup_id));
      return { ok: true };
    }

    const reason = await whyUsernameUnavailable(username, accounts);
    if (reason) {
      console.error(
        `Add account: @${username} paid for but unavailable: ${reason}`,
        {
          subscriptionID,
        },
      );
      return { ok: false, message: PAID_NOT_SAVED };
    }

    const { data: signup, error: signupError } = await supabaseAdmin
      .from("Signup")
      .insert({
        instagram_username: username,
        instagram_profile_pic: profilePicUrl || "",
        email: email ?? user.email,
        plan,
        user_id: user.id,
      })
      .select("id")
      .single();
    if (signupError) {
      console.error("Add account: saving signup failed:", signupError, {
        subscriptionID,
      });
      return { ok: false, message: PAID_NOT_SAVED };
    }

    // Billing details are the customer's, so carry them over.
    const { error: subError } = await supabaseAdmin
      .from("paypal_subscriptions")
      .insert({
        signup_id: signup.id,
        paypal_subscription_id: subscriptionID,
        plan,
        status: sub.status,
        email: email ?? user.email,
        full_name: current?.full_name ?? null,
        country: current?.country ?? null,
        postal_code: current?.postal_code ?? null,
        instagram_username: username,
      });
    if (subError) {
      console.error("Add account: saving subscription failed:", subError, {
        subscriptionID,
        signupId: signup.id,
      });
      return { ok: false, message: PAID_NOT_SAVED };
    }

    // Read app_metadata fresh: the session's copy can be out of date.
    const { data: fresh } = await supabaseAdmin.auth.admin.getUserById(user.id);
    const appMetadata = fresh.user?.app_metadata ?? user.app_metadata;
    const { error: metaError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      {
        app_metadata: {
          ...appMetadata,
          pending_onboarding: [
            ...pendingOnboarding({ id: user.id, app_metadata: appMetadata }),
            signup.id,
          ],
        },
      },
    );
    (await cookies()).set(activeAccountCookie(signup.id));
    if (metaError) {
      // Saved and on the dashboard, but onboarding can't open for it.
      console.error("Add account: queueing onboarding failed:", metaError, {
        signupId: signup.id,
      });
      return {
        ok: false,
        message:
          "We added the account, but couldn't start its setup. Please chat with us and we'll finish it with you.",
      };
    }
    return { ok: true };
  } catch (err) {
    console.error("Add account failed:", err, { subscriptionID });
    return { ok: false, message: PAID_NOT_SAVED };
  }
}
