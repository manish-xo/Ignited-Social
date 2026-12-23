import { NextRequest, NextResponse } from "next/server";
import { webhooks } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/**
 * Where payment gateways report what happened, e.g. /api/webhooks/paypal.
 * Anything but a 2xx makes the gateway send the event again later.
 */
export const POST = async (
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) => {
  const { provider } = await params;
  try {
    const result = await webhooks.receive(provider, {
      headers: req.headers,
      rawBody: await req.text(),
    });
    if (result.status === "invalid") {
      return NextResponse.json({ message: "Invalid webhook" }, { status: 400 });
    }
    return NextResponse.json({ status: result.status });
  } catch (error) {
    return billingErrorResponse(error, "Couldn't process the webhook.");
  }
};
