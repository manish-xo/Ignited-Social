import { NextRequest, NextResponse } from "next/server";
import { activeAccountCookie, listAccounts, syncAccount } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth/session";
import { billing } from "@/lib/billing";

/**
 * Where the customer comes back to after approving a plan change. Nothing here
 * trusts the URL: the plan only changes once the payment provider reports the
 * subscription on it. If it doesn't yet, the webhook brings it later.
 */
export const GET = async (req: NextRequest) => {
  const signupId = req.nextUrl.searchParams.get("account");
  const to = req.nextUrl.searchParams.get("to");
  const back = (result: string) => {
    const url = new URL("/dashboard/billing", req.url);
    url.searchParams.set("plan_change", result);
    if (to === "grow" || to === "scale") url.searchParams.set("to", to);
    return url;
  };

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.redirect(new URL("/dashboard/login", req.url));
  }
  // Only one of this customer's own accounts.
  const account = (await listAccounts(user)).find((a) => a.id === signupId);
  if (!account) return NextResponse.redirect(back("failed"));

  let result = "pending";
  try {
    const plan = await billing.refreshPlan(account.id);
    if (plan) await syncAccount(plan);
    if (plan && to && plan.items.includes(to)) result = "done";
  } catch (error) {
    console.error("Plan change return failed:", error, { signupId });
  }

  // Show the account whose plan changed.
  const response = NextResponse.redirect(back(result));
  response.cookies.set(activeAccountCookie(account.id));
  return response;
};
