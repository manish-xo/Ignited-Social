import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activeSignupId } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth/session";
import { billing } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/**
 * The customer asks us to take a failed payment now, after fixing their payment
 * method, instead of waiting for the next automatic try.
 */
const schema = z.object({ id: z.uuid() });

export const POST = async (req: NextRequest) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { message: "Please log in again." },
      { status: 401 },
    );
  }
  // The Instagram account the Billing page is showing (one of theirs).
  const signupId = await activeSignupId(user);
  if (!signupId) {
    return NextResponse.json(
      { message: "We couldn't find subscriptions on this account." },
      { status: 404 },
    );
  }

  try {
    const subscription = await billing.payOverdue({
      signupId,
      id: parsed.data.id,
    });
    return NextResponse.json({ status: subscription.status });
  } catch (error) {
    return billingErrorResponse(
      error,
      "PayPal didn't answer. Refresh the page to see whether the payment went through before you try again.",
    );
  }
};
