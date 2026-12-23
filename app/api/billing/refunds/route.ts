import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activeSignupId } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth/session";
import { refunds } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/**
 * A customer asks for their last payment back after cancelling. This only
 * saves the request: an admin decides on it at /admin/refunds.
 */
const schema = z.object({
  subscriptionId: z.uuid(),
  reason: z.string().trim().min(1).max(1000),
});

export const POST = async (req: NextRequest) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Please tell us why you'd like a refund." },
      { status: 400 },
    );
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
    const refund = await refunds.request({ signupId, ...parsed.data });
    return NextResponse.json({ status: refund.status });
  } catch (error) {
    return billingErrorResponse(
      error,
      "Couldn't send your refund request. Please try again.",
    );
  }
};
