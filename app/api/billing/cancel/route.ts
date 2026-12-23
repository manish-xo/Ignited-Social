import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { activeSignupId } from "@/lib/accounts";
import { getSessionUser } from "@/lib/auth/session";
import { billing } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/**
 * Cancel one or more of the signed-in customer's subscriptions from the
 * dashboard. Cancelling the main plan cancels the content and add-ons too,
 * since they run on top of it. This stops future charges; nothing already paid
 * is refunded here: the customer can ask for that, and an admin decides.
 */
const schema = z.object({
  ids: z.array(z.uuid()).min(1).max(10),
  reason: z.string().trim().max(500).optional(),
});

export const POST = async (req: NextRequest) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  const { ids, reason } = parsed.data;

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
    const { cancelled, failed } = await billing.cancelSubscriptions({
      signupId,
      ids,
      reason: reason || null,
    });

    if (failed.length && !cancelled.length) {
      return NextResponse.json(
        {
          message:
            "PayPal didn't accept the cancellation. Please try again in a moment.",
        },
        { status: 502 },
      );
    }
    return NextResponse.json({
      cancelled: cancelled.map((s) => s.id),
      failed: failed.map((s) => s.id),
    });
  } catch (error) {
    return billingErrorResponse(
      error,
      "Couldn't cancel your subscriptions. Please try again.",
    );
  }
};
