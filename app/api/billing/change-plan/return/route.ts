import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { paypalFetch } from "@/lib/paypal/client";
import { slugForPlanId } from "@/lib/paypal/plans";
import { forgetSubscription } from "@/lib/paypal/subscription-cache";
import { activeAccountCookie } from "@/lib/accounts";
import { getDashboardUser } from "@/app/dashboard/lib/session";

/**
 * Where PayPal sends the customer after they approve a plan change. Nothing
 * here trusts the URL: the plan is only updated once PayPal itself reports
 * the subscription on the new plan. If it doesn't yet, Billing picks the
 * change up on a later visit (it reads the plan from PayPal every time).
 */
export const GET = async (req: NextRequest) => {
  const id = req.nextUrl.searchParams.get("sub") ?? "";
  const to = req.nextUrl.searchParams.get("to");
  const back = (result: string) => {
    const url = new URL("/dashboard/billing", req.url);
    url.searchParams.set("plan_change", result);
    if (to === "grow" || to === "scale") url.searchParams.set("to", to);
    return url;
  };

  const { accounts } = await getDashboardUser();
  // Only one of this customer's own subscriptions.
  const { data: owned } = id
    ? await supabaseAdmin
        .from("paypal_subscriptions")
        .select("signup_id")
        .eq("paypal_subscription_id", id)
        .in(
          "signup_id",
          accounts.map((a) => a.id),
        )
        .maybeSingle()
    : { data: null };
  if (!owned?.signup_id) return NextResponse.redirect(back("failed"));

  forgetSubscription(id);
  let result = "pending";
  try {
    const sub = await paypalFetch(`/v1/billing/subscriptions/${id}`);
    const now = slugForPlanId(sub?.plan_id);
    if (now && now === to) {
      await Promise.all([
        supabaseAdmin
          .from("paypal_subscriptions")
          .update({ plan: now })
          .eq("paypal_subscription_id", id),
        supabaseAdmin
          .from("Signup")
          .update({ plan: now })
          .eq("id", owned.signup_id),
      ]);
      result = "done";
    }
  } catch (err) {
    console.error("Plan change return: reading PayPal failed:", err, { id });
  }

  // Show the account whose plan changed.
  const response = NextResponse.redirect(back(result));
  response.cookies.set(activeAccountCookie(owned.signup_id));
  return response;
};
