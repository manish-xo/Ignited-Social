import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activeSignupId } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth/session";
import { billing } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/**
 * Start switching the shown account's plan (Grow ⇄ Scale). The customer has to
 * approve the new price, so this returns the approval link; they come back to
 * ./return. The new price starts with the next payment, with no proration.
 */
const schema = z.object({ plan: z.enum(["grow", "scale"]) });

export const POST = async (req: NextRequest) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  const { plan } = parsed.data;

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { message: "Please log in again." },
      { status: 401 },
    );
  }
  const signupId = await activeSignupId(user);
  if (!signupId) {
    return NextResponse.json(
      { message: "There's no plan on this account to change." },
      { status: 404 },
    );
  }

  const { origin } = req.nextUrl;
  const query = new URLSearchParams({ account: signupId, to: plan });
  try {
    const approveUrl = await billing.startPlanChange({
      signupId,
      plan,
      returnUrl: `${origin}/api/billing/change-plan/return?${query}`,
      cancelUrl: `${origin}/dashboard/billing?plan_change=cancelled`,
    });
    return NextResponse.json({ approveUrl });
  } catch (error) {
    return billingErrorResponse(
      error,
      "We couldn't start the plan change. Please chat with us and we'll switch it for you.",
    );
  }
};
