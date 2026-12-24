import { NextRequest, NextResponse } from "next/server";
import { billing, BillingError } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";
import { afterPurchase, CHECKOUT_STAGE } from "@/lib/flow/checkout";
import {
  readFlow,
  stageUrl,
  writeFlow,
  type FlowState,
} from "@/lib/flow/session";
import { startCheckoutSchema } from "@/schema/checkout";

/**
 * Starts a subscription for the customer to approve with the payment provider.
 * Answers with its ID, or with `next` if they've already paid or belong at
 * another step.
 */
export const POST = async (req: NextRequest) => {
  const parsed = startCheckoutSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  const {
    kind,
    items,
    fullName,
    country,
    postalCode,
    addressLine1,
    addressLine2,
    city,
    state,
  } = parsed.data;
  const freeTrial = parsed.data.freeTrial ?? kind === "plan";

  const flow = await readFlow(req);
  if (!flow || flow.stage !== CHECKOUT_STAGE[kind]) {
    return NextResponse.json({ next: stageUrl(flow) });
  }

  try {
    const { provider, providerSubscriptionId } = await billing.startCheckout({
      signupId: flow.signupId,
      product: { kind, items },
      freeTrial,
      returnUrl: new URL(stageUrl(flow), req.nextUrl.origin).href,
      customer: {
        email: flow.email.toLowerCase(),
        fullName: fullName || null,
        country: country?.toUpperCase() || null,
        postalCode: postalCode?.toUpperCase() || null,
        addressLine1: addressLine1 || null,
        addressLine2: addressLine2 || null,
        city: city || null,
        state: state || null,
        instagramUsername: flow.username || null,
      },
    });
    return writeFlow(
      NextResponse.json({ provider, subscriptionId: providerSubscriptionId }),
      { ...flow, checkout: { provider, id: providerSubscriptionId } },
    );
  } catch (error) {
    const paid = await resumePaidCheckout(error, flow);
    return (
      paid ??
      billingErrorResponse(
        error,
        "We couldn't start your subscription. Please try again.",
      )
    );
  }
};

/**
 * They already paid in this browser but the confirmation never got through.
 * Finish that one instead of leaving them stuck on the payment page.
 */
async function resumePaidCheckout(error: unknown, flow: FlowState) {
  const alreadyPaid =
    error instanceof BillingError && error.code === "already_subscribed";
  if (!alreadyPaid || !flow.checkout) return null;
  try {
    const bought = await billing.confirmCheckout({
      signupId: flow.signupId,
      provider: flow.checkout.provider,
      providerSubscriptionId: flow.checkout.id,
    });
    const state = afterPurchase(flow, bought);
    return writeFlow(NextResponse.json({ next: stageUrl(state) }), state);
  } catch {
    return null; // it was bought elsewhere; the original answer stands
  }
}
