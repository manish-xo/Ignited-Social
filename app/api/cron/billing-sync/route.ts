import { NextRequest, NextResponse } from "next/server";
import { billing, webhooks } from "@/lib/billing";

// Called once a day by Vercel Cron (vercel.json). The safety net under the
// payment webhooks: retries ones that failed, then checks subscriptions that
// should have renewed by now with the gateway.
export const maxDuration = 300;

const WEBHOOKS_PER_RUN = 100;
const SUBSCRIPTIONS_PER_RUN = 500;

export async function GET(req: NextRequest) {
  // Vercel sends `Authorization: Bearer <CRON_SECRET>` on cron requests.
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  // One failing mustn't stop the other.
  const [events, subscriptions] = await Promise.allSettled([
    webhooks.retryUnfinished(WEBHOOKS_PER_RUN),
    billing.syncOverdue(SUBSCRIPTIONS_PER_RUN),
  ]);
  const report = (result: PromiseSettledResult<object>) => {
    if (result.status === "fulfilled") return result.value;
    console.error("Cron: billing sync failed:", result.reason);
    return { error: true };
  };
  const failed = [events, subscriptions].some((r) => r.status === "rejected");
  return NextResponse.json(
    { webhooks: report(events), subscriptions: report(subscriptions) },
    { status: failed ? 500 : 200 },
  );
}
