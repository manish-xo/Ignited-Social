import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { getBillingData } from "@/app/dashboard/lib/get-billing-data";
import { getDashboardUser } from "@/app/dashboard/lib/session";
import { SUPPORT_EMAIL } from "@/app/dashboard/lib/support";
import { formatDate, formatMoney } from "@/app/dashboard/lib/format";
import { countryName } from "@/lib/countries";

/**
 * A PDF for one paid payment of the account being viewed. Built from what
 * PayPal reports (via the Billing data), so only the customer's own payments
 * can be downloaded.
 */
const INK = rgb(0.133, 0.122, 0.106); // #221f1b
const MUTED = rgb(0.42, 0.4, 0.38);
const LINE = rgb(0.88, 0.875, 0.863); // #e0dfdc
const ACTION = rgb(0.353, 0.298, 0.878); // #5a4ce0

const addMonth = (iso: string) => {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString();
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const [data, { instagramUsername }] = await Promise.all([
    getBillingData(),
    getDashboardUser(),
  ]);
  const invoice = data.invoices.find((i) => i.id === id);
  if (!invoice) {
    return NextResponse.json(
      { message: "Invoice not found." },
      { status: 404 },
    );
  }

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Invoice ${invoice.number}`);
  pdf.setAuthor("Ignited Social");
  const page = pdf.addPage([595.28, 841.89]); // A4
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // The built-in fonts only cover Latin text: anything else prints as "?".
  const safe = (text: string, font: PDFFont) =>
    [...text]
      .map((ch) => {
        try {
          font.encodeText(ch);
          return ch;
        } catch {
          return "?";
        }
      })
      .join("");

  const M = 56; // margin
  const W = page.getWidth();
  const text = (
    value: string,
    x: number,
    y: number,
    {
      size = 10,
      font = regular,
      color = INK,
      align = "left" as "left" | "right",
    } = {},
  ) => {
    const s = safe(value, font);
    const width = font.widthOfTextAtSize(s, size);
    page.drawText(s, {
      x: align === "right" ? x - width : x,
      y,
      size,
      font,
      color,
    });
  };
  const rule = (y: number, color = LINE, thickness = 0.75) =>
    page.drawLine({
      start: { x: M, y },
      end: { x: W - M, y },
      thickness,
      color,
    });

  let y = 841.89 - M;

  // Header
  page.drawRectangle({ x: M, y: y - 4, width: 28, height: 4, color: ACTION });
  y -= 26;
  text("Ignited Social", M, y, { size: 16, font: bold });
  text("Invoice", W - M, y, { size: 22, font: bold, align: "right" });
  y -= 18;
  text(SUPPORT_EMAIL, M, y, { color: MUTED });
  text(invoice.number, W - M, y, { color: MUTED, align: "right" });
  y -= 14;
  text("PAID", W - M, y, {
    size: 9,
    font: bold,
    color: rgb(0.16, 0.45, 0.27),
    align: "right",
  });

  // Billed to / details
  y -= 44;
  text("Billed to", M, y, { size: 9, font: bold, color: MUTED });
  text("Details", W / 2 + 10, y, { size: 9, font: bold, color: MUTED });
  y -= 16;
  const billedTo = [
    data.billing.name,
    data.billing.email,
    data.billing.addressLine1,
    data.billing.addressLine2,
    [
      [data.billing.city, data.billing.state].filter(Boolean).join(", "),
      data.billing.postalCode,
    ]
      .filter(Boolean)
      .join(" "),
    countryName(data.billing.country),
  ].filter((v): v is string => !!v);
  const details: [string, string][] = [
    ["Invoice number", invoice.number],
    ["Date paid", formatDate(invoice.date) ?? ""],
    ["Payment method", "PayPal"],
    ["Transaction ID", invoice.id],
  ];
  const top = y;
  billedTo.forEach((line, i) =>
    text(line, M, top - i * 15, { font: i === 0 ? bold : regular }),
  );
  details.forEach(([label, value], i) => {
    text(label, W / 2 + 10, top - i * 15, { color: MUTED });
    text(value, W - M, top - i * 15, { align: "right" });
  });
  y = top - Math.max(billedTo.length, details.length) * 15 - 30;

  // Line item
  text("Description", M, y, { size: 9, font: bold, color: MUTED });
  text("Amount", W - M, y, {
    size: 9,
    font: bold,
    color: MUTED,
    align: "right",
  });
  y -= 10;
  rule(y);
  y -= 22;
  const account = instagramUsername
    ? `@${instagramUsername.replace(/^@/, "")}`
    : null;
  text(invoice.description, M, y, { font: bold });
  text(formatMoney(invoice.amount, invoice.currency), W - M, y, {
    align: "right",
  });
  y -= 15;
  text(
    [
      account,
      `${formatDate(invoice.date)} to ${formatDate(addMonth(invoice.date))}`,
      "billed monthly",
    ]
      .filter(Boolean)
      .join(" · "),
    M,
    y,
    { color: MUTED, size: 9 },
  );
  y -= 18;
  rule(y);

  // Total
  y -= 24;
  text("Total paid", W - M - 120, y, { font: bold, align: "right" });
  text(formatMoney(invoice.amount, invoice.currency), W - M, y, {
    size: 13,
    font: bold,
    align: "right",
  });

  // Footer
  text(`Questions about this invoice? Email ${SUPPORT_EMAIL}.`, M, M, {
    size: 9,
    color: MUTED,
  });

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Ignited-Social-${invoice.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
