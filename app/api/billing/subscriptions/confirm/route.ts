import { NextRequest, NextResponse } from "next/server";
import { billing } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { afterPurchase } from "@/lib/flow/checkout";
import { readFlow, stageUrl, writeFlow } from "@/lib/flow/session";
import { confirmCheckoutSchema } from "@/schema/checkout";

/**
 * The customer approved the subscription: check that with the payment provider,
 * save it and unlock the next step. Safe to repeat with the same ID.
 */
export const POST = async (req: NextRequest) => {
  const parsed = confirmCheckoutSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  const flow = await readFlow(req);
  if (!flow) {
    return NextResponse.json(
      {
        message:
          "Your checkout session has expired. Please contact support so we can finish setting up your account.",
      },
      { status: 401 },
    );
  }

  try {
    const bought = await billing.confirmCheckout({
      signupId: flow.signupId,
      provider: parsed.data.provider,
      providerSubscriptionId: parsed.data.subscriptionId,
    });
    const state = afterPurchase(flow, bought);
    return writeFlow(
      NextResponse.json({
        subscriptionId: bought.providerSubscriptionId,
        next: stageUrl(state),
      }),
      state,
    );
  } catch (error) {
    return billingErrorResponse(
      error,
      "We couldn't confirm your subscription yet. Please try again.",
    );
  }
};
