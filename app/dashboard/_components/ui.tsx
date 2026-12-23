import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function GlassCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("glass rounded-3xl p-5 sm:p-6", className)}>
      {children}
    </section>
  );
}

export function CardHeader({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-border text-ink">
          <Icon size={18} />
        </span>
        <div>
          <h2 className="font-heading text-base font-bold tracking-tight text-ink">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const STATUS: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-success-bg text-success-ink" },
  APPROVED: { label: "Starting", className: "bg-info-bg text-info-ink" },
  APPROVAL_PENDING: {
    label: "Pending",
    className: "bg-warning-bg text-warning-ink",
  },
  SUSPENDED: { label: "Paused", className: "bg-warning-bg text-warning-ink" },
  CANCELLED: { label: "Cancelled", className: "bg-danger-bg text-danger-ink" },
  EXPIRED: { label: "Expired", className: "bg-danger-bg text-danger-ink" },
  PAYMENT_FAILED: {
    label: "Payment failed",
    className: "bg-danger-bg text-danger-ink",
  },
  paid: { label: "Paid", className: "bg-success-bg text-success-ink" },
  pending: { label: "Payment under review", className: "bg-warning-bg text-warning-ink" },
  failed: { label: "Payment failed", className: "bg-danger-bg text-danger-ink" },
  refund_failed: {
    label: "Refund failed",
    className: "bg-danger-bg text-danger-ink",
  },
  requested: {
    label: "Refund requested",
    className: "bg-warning-bg text-warning-ink",
  },
  processing: {
    label: "Refund in progress",
    className: "bg-info-bg text-info-ink",
  },
  rejected: {
    label: "Refund declined",
    className: "bg-danger-bg text-danger-ink",
  },
  refunded: { label: "Refunded", className: "bg-info-bg text-info-ink" },
};

export function StatusChip({
  status,
  className,
}: {
  status: string | null;
  className?: string;
}) {
  const s = (status && STATUS[status]) || {
    label: status
      ? status.charAt(0) + status.slice(1).toLowerCase()
      : "Unknown",
    className: "bg-subtle-bg text-secondary",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
        s.className,
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {s.label}
    </span>
  );
}
