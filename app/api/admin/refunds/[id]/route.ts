import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth/session";
import { refunds } from "@/lib/billing";
import { billingErrorResponse } from "@/lib/billing/http";

/** An admin's decision on a refund request. Approving sends the money back. */
const schema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("approve"),
    note: z.string().trim().max(500).optional(),
  }),
  // The customer is told why.
  z.object({
    decision: z.literal("reject"),
    note: z.string().trim().min(1).max(500),
  }),
]);

export const POST = async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const admin = await getAdmin();
  if (!admin) {
    return NextResponse.json({ message: "Admins only." }, { status: 403 });
  }

  const id = z.uuid().safeParse((await params).id);
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!id.success || !body.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  try {
    const decided = { id: id.data, adminId: admin.id };
    const refund =
      body.data.decision === "approve"
        ? await refunds.approve({ ...decided, note: body.data.note || null })
        : await refunds.reject({ ...decided, note: body.data.note });
    return NextResponse.json({ status: refund.status });
  } catch (error) {
    return billingErrorResponse(
      error,
      "PayPal didn't answer, so we don't know if the refund went through. Approve it again to finish it; the customer can't be refunded twice.",
    );
  }
};
