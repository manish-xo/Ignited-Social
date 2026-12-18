import {
  ArrowUpRight,
  Mail,
  MapPin,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { BillingDetails } from "../../lib/types";

/** One detail: an icon tile, the value, and what it is underneath. */
function Row({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
}) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-subtle-bg text-ink">
        <Icon size={18} strokeWidth={1.8} aria-hidden />
      </span>
      <div className="min-w-0">
        {/* Long PayPal emails are cut short; the full one is on hover. */}
        <p
          title={value ?? undefined}
          className="truncate text-[15px] font-semibold tracking-[-0.02em] text-ink"
        >
          {value ?? <span className="font-normal text-muted">Not given</span>}
        </p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </li>
  );
}

export default function BillingDetailsCard({
  billing,
  paypalManageUrl,
}: {
  billing: BillingDetails;
  paypalManageUrl: string;
}) {
  const place =
    [billing.country, billing.postalCode].filter(Boolean).join(" · ") || null;
  const rows: { icon: LucideIcon; label: string; value: string | null }[] = [
    { icon: Wallet, label: "Payment method", value: "PayPal" },
    { icon: UserRound, label: "Billing name", value: billing.name },
    { icon: Mail, label: "PayPal email", value: billing.email },
    { icon: MapPin, label: "Country and postal code", value: place },
  ];

  return (
    <section
      aria-label="Billing details"
      className="dash-card min-w-0 p-4 sm:p-[18px]"
    >
      <h2 className="text-lg font-bold leading-tight tracking-[-0.028em] text-ink">
        Billing details
      </h2>
      <p className="mt-0.5 text-[13.5px] text-secondary">
        What PayPal has on file for you.
      </p>

      {/* Full width below xl, so two columns there; one in the side column. */}
      <ul className="mt-4 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-1">
        {rows.map((r) => (
          <Row key={r.label} {...r} />
        ))}
      </ul>

      <div className="mt-5 sm:max-xl:flex sm:max-xl:items-center sm:max-xl:gap-4">
        <a
          href={paypalManageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-action text-[13.5px] font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 sm:max-xl:px-6"
        >
          Update payment method
          <ArrowUpRight
            size={15}
            aria-hidden
            className="transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </a>
        <p className="mt-2.5 text-balance text-center text-xs text-muted sm:max-xl:mt-0 sm:max-xl:text-left">
          Payments are handled by PayPal. We never see your card.
        </p>
      </div>
    </section>
  );
}
