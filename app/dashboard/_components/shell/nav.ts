import { TrendingUp, CreditCard } from "lucide-react";

// Growth first, Billing second.
export const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Growth",
    title: "Your growth",
    icon: TrendingUp,
  },
  {
    href: "/dashboard/billing",
    label: "Billing",
    title: "Plan & billing",
    icon: CreditCard,
  },
] as const;

export const activeNav = (pathname: string) =>
  NAV_ITEMS.find((i) => i.href === pathname) ?? NAV_ITEMS[0];
