import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { paypalFetch } from "@/lib/paypal/client";
import {
  getPaypalPlanId,
  isNoTrialPlanId,
  noTrialPlanId,
  slugForPlanId,
} from "@/lib/paypal/plans";
import { getDashboardUser } from "@/app/dashboard/lib/session";

/**
 * Start switching the shown account's plan (Grow ⇄ Scale). PayPal needs the
 * customer to approve the new price, so this returns PayPal's approval link;
 * they come back to ./return. PayPal charges the new price from the next
 * billing date, with no proration.
 */
const schema = z.object({ plan: z.enum(["grow", "scale"]) });

interface PayPalLink {
  href: string;
  rel: string;
}

export const POST = async (req: NextRequest) => {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }
  const to = parsed.data.plan;

  const { subscription } = await getDashboardUser();
  const id = subscription?.paypal_subscription_id;
  if (!id) {
    return NextResponse.json(
      { message: "There's no plan on this account to change." },
      { status: 404 },
    );
  }

  try {
    const current = await paypalFetch(`/v1/billing/subscriptions/${id}`);
    if (current?.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Only an active plan can be changed." },
        { status: 409 },
      );
    }
    if (slugForPlanId(current.plan_id) === to) {
      return NextResponse.json(
        { message: "You're already on this plan." },
        { status: 409 },
      );
    }

    // An added account stays on the no-trial version of the new plan.
    const targetPlanId = isNoTrialPlanId(current.plan_id)
      ? noTrialPlanId(to)
      : getPaypalPlanId(to);
    if (!targetPlanId) {
      return NextResponse.json(
        {
          message:
            "This plan can't be changed online yet. Please chat with us.",
        },
        { status: 409 },
      );
    }

    const origin = req.nextUrl.origin;
    const revised = await paypalFetch(
      `/v1/billing/subscriptions/${id}/revise`,
      {
        method: "POST",
        body: JSON.stringify({
          plan_id: targetPlanId,
          application_context: {
            brand_name: "Ignited Social",
            shipping_preference: "NO_SHIPPING",
            return_url: `${origin}/api/billing/change-plan/return?${new URLSearchParams({ sub: id, to })}`,
            cancel_url: `${origin}/dashboard/billing?plan_change=cancelled`,
          },
        }),
      },
    );

    const links = (revised?.links ?? []) as PayPalLink[];
    const approve =
      links.find((l) => l.rel === "approve") ??
      links.find((l) => /approv/i.test(l.rel) || /approv/i.test(l.href));
    if (!approve) {
      console.error("Plan change: PayPal sent no approval link", {
        id,
        to,
        links,
      });
      return NextResponse.json(
        { message: "PayPal didn't start the change. Please chat with us." },
        { status: 502 },
      );
    }
    return NextResponse.json({ approveUrl: approve.href });
  } catch (err) {
    // e.g. the two plans aren't under the same PayPal product.
    console.error("Plan change failed:", err, { id, to });
    return NextResponse.json(
      {
        message:
          "We couldn't start the plan change. Please chat with us and we'll switch it for you.",
      },
      { status: 502 },
    );
  }
};
