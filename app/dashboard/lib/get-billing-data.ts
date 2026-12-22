import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { paypalFetch } from "@/lib/paypal/client";
import {
  cachedSubscription,
  rememberSubscription,
} from "@/lib/paypal/subscription-cache";
import { getPlan } from "@/lib/plans";
import { slugForPlanId } from "@/lib/paypal/plans";
import { UPSELL_OFFERS } from "@/lib/upsells";
import { ADDON_OFFERS } from "@/app/Addons/lib/addons";
import { getDashboardUser } from "./session";
import type {
  BillingPageData,
  Invoice,
  OfferCard,
  Payment,
  SubscriptionLine,
} from "./types";

const PAYPAL_TIMEOUT_MS = 8_000;

const PAYPAL_MANAGE_URL =
  process.env.PAYPAL_ENV === "live"
    ? "https://www.paypal.com/myaccount/autopay/"
    : "https://www.sandbox.paypal.com/myaccount/autopay/";

// The parts of PayPal's subscription and transaction responses we use.
interface PayPalSubscription {
  status?: string;
  plan_id?: string;
  start_time?: string;
  subscriber?: {
    email_address?: string;
    name?: { given_name?: string; surname?: string };
    shipping_address?: {
      address?: { country_code?: string; postal_code?: string };
    };
  };
  billing_info?: {
    next_billing_time?: string;
    last_payment?: { time?: string };
  };
}

/** Same day next month (PayPal bills monthly from the payment date). */
const addMonth = (iso: string) => {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString();
};

interface PayPalTransaction {
  id: string;
  status: string;
  time: string;
  amount_with_breakdown?: {
    gross_amount?: { value: string; currency_code: string };
  };
}

const paypalGet = <T>(path: string) =>
  paypalFetch(path, {
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  }) as Promise<T>;

function paymentStatus(s: string): Payment["status"] {
  if (s === "COMPLETED") return "paid";
  if (s === "REFUNDED" || s === "PARTIALLY_REFUNDED") return "refunded";
  if (s === "DECLINED") return "failed";
  return "pending";
}

interface Row {
  id: string;
  name: string;
  kind: SubscriptionLine["kind"];
  monthlyPrice: number;
  dbStatus: string | null;
  createdAt: string;
  slugs: string[];
}

export async function getBillingData(): Promise<BillingPageData> {
  const {
    signupId,
    subscription,
    planSlug: storedSlug,
    email,
  } = await getDashboardUser();

  const [{ data: upsells }, { data: addons }] = await Promise.all([
    signupId
      ? supabaseAdmin
          .from("paypal_upsells")
          .select(
            "paypal_subscription_id, offer, monthly_amount, status, created_at",
          )
          .eq("signup_id", signupId)
      : Promise.resolve({ data: [] }),
    signupId
      ? supabaseAdmin
          .from("paypal_addons")
          .select(
            "paypal_subscription_id, addons, monthly_amount, status, created_at",
          )
          .eq("signup_id", signupId)
      : Promise.resolve({ data: [] }),
  ]);

  // Replaced below by what PayPal says the subscription is on, if it differs
  // (e.g. after a plan change the customer approved on PayPal).
  let plan = storedSlug ? getPlan(storedSlug) : null;

  const rows: Row[] = [];
  if (subscription?.paypal_subscription_id) {
    rows.push({
      id: subscription.paypal_subscription_id,
      name: `${plan?.name ?? "Growth"} plan`,
      kind: "plan",
      monthlyPrice: plan?.price ?? 0,
      dbStatus: subscription.status,
      createdAt: subscription.created_at,
      slugs: [],
    });
  }
  for (const u of upsells ?? []) {
    rows.push({
      id: u.paypal_subscription_id,
      name: UPSELL_OFFERS.find((o) => o.slug === u.offer)?.name ?? u.offer,
      kind: "upsell",
      monthlyPrice: Number(u.monthly_amount) || 0,
      dbStatus: u.status,
      createdAt: u.created_at,
      slugs: [u.offer],
    });
  }
  for (const a of addons ?? []) {
    const slugs = (a.addons ?? []) as string[];
    rows.push({
      id: a.paypal_subscription_id,
      name: slugs
        .map((s) => ADDON_OFFERS.find((o) => o.slug === s)?.name ?? s)
        .join(" + "),
      kind: "addon",
      monthlyPrice: Number(a.monthly_amount) || 0,
      dbStatus: a.status,
      createdAt: a.created_at,
      slugs,
    });
  }

  // Live details from PayPal. One failing call doesn't break the page; the
  // stored status is shown instead. Answers from the last minute are reused.
  let paypalReachable = rows.length === 0;
  const live = await Promise.all(
    rows.map(async (row) => {
      const hit = cachedSubscription<{
        sub: PayPalSubscription;
        transactions: PayPalTransaction[];
      }>(row.id);
      if (hit) {
        paypalReachable = true;
        return { row, ...hit };
      }
      const since = new Date(Date.parse(row.createdAt) - 86_400_000);
      const [sub, tx] = await Promise.allSettled([
        paypalGet<PayPalSubscription>(`/v1/billing/subscriptions/${row.id}`),
        paypalGet<{ transactions?: PayPalTransaction[] }>(
          `/v1/billing/subscriptions/${row.id}/transactions?` +
            new URLSearchParams({
              start_time: since.toISOString(),
              end_time: new Date().toISOString(),
            }),
        ),
      ]);
      if (sub.status === "rejected") {
        console.error(`PayPal subscription ${row.id}:`, sub.reason);
        return { row, sub: null, transactions: [] };
      }
      paypalReachable = true;
      const fetched = {
        sub: sub.value,
        transactions:
          tx.status === "fulfilled" ? (tx.value?.transactions ?? []) : [],
      };
      // Only complete answers are kept, so a failed call is retried next time.
      if (tx.status === "fulfilled") rememberSubscription(row.id, fetched);
      return { row, ...fetched };
    }),
  );

  // PayPal is the source of truth for the plan: a plan change shows up here
  // once the customer has approved it. Keep our records in step with it.
  const mainLive = live.find((l) => l.row.kind === "plan");
  const paypalSlug = slugForPlanId(mainLive?.sub?.plan_id);
  if (paypalSlug && mainLive && paypalSlug !== storedSlug) {
    plan = getPlan(paypalSlug);
    mainLive.row.name = `${plan.name} plan`;
    mainLive.row.monthlyPrice = plan.price;
    void Promise.all([
      supabaseAdmin
        .from("paypal_subscriptions")
        .update({ plan: paypalSlug })
        .eq("paypal_subscription_id", mainLive.row.id),
      signupId
        ? supabaseAdmin
            .from("Signup")
            .update({ plan: paypalSlug })
            .eq("id", signupId)
        : null,
    ]).catch((err) => console.error("Syncing plan from PayPal failed:", err));
  }

  const subscriptions: SubscriptionLine[] = live.map(({ row, sub }) => {
    const status = sub?.status ?? row.dbStatus ?? "UNKNOWN";
    const lastPaid = sub?.billing_info?.last_payment?.time ?? null;
    const next = sub?.billing_info?.next_billing_time ?? null;
    const periodStart = lastPaid ?? sub?.start_time ?? row.createdAt;
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      monthlyPrice: row.monthlyPrice,
      status,
      nextBillingDate: next,
      startedAt: sub?.start_time ?? row.createdAt,
      periodStart,
      // Once cancelled PayPal drops the next billing date, so the paid period
      // runs a month from the last payment.
      paidUntil: next ?? (periodStart ? addMonth(periodStart) : null),
      inTrial: status === "ACTIVE" && !!sub && !lastPaid,
    };
  });

  const payments: Payment[] = live
    .flatMap(({ row, transactions }) =>
      transactions.map((t) => ({
        id: t.id,
        description: row.name,
        status: paymentStatus(t.status),
        date: t.time,
        amount: Number(t.amount_with_breakdown?.gross_amount?.value) || 0,
        currency: t.amount_with_breakdown?.gross_amount?.currency_code ?? "USD",
      })),
    )
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const active = subscriptions.filter((s) => s.status === "ACTIVE");
  const nextDates = active
    .map((s) => s.nextBillingDate)
    .filter((d): d is string => !!d)
    .sort();

  // Receipts: paid payments, numbered from this account's first one.
  const invoices: Invoice[] = payments
    .filter((p) => p.status === "paid")
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .map((p, i) => ({
      id: p.id,
      number: `INV-${String(i + 1).padStart(4, "0")}`,
      description: p.description,
      date: p.date,
      amount: p.amount,
      currency: p.currency,
    }))
    .reverse();

  // Billing details: what the customer gave us (at checkout, or edited on
  // this page), else what PayPal has for the main subscription.
  const mainSub = live.find((l) => l.row.kind === "plan")?.sub;
  const name = [
    mainSub?.subscriber?.name?.given_name,
    mainSub?.subscriber?.name?.surname,
  ]
    .filter(Boolean)
    .join(" ");

  // Offers the customer doesn't have yet. Either Content Creation tier counts
  // as having content creation.
  const owned = new Set(live.flatMap((l) => l.row.slugs));
  const hasContent = UPSELL_OFFERS.some((o) => owned.has(o.slug));
  const offers: OfferCard[] = [
    ...(hasContent
      ? []
      : UPSELL_OFFERS.map((o) => ({
          slug: o.slug,
          name: o.name,
          monthlyPrice: o.monthlyPrice,
          description: o.features[0],
        }))),
    ...ADDON_OFFERS.filter((o) => !owned.has(o.slug)).map((o) => ({
      slug: o.slug,
      name: o.name,
      monthlyPrice: o.monthlyPrice,
      description: o.description,
    })),
  ];

  return {
    plan: plan
      ? {
          slug: plan.slug,
          name: plan.name,
          price: plan.price,
          features: plan.features.map((f) => f.text),
        }
      : null,
    canChangePlan:
      !!mainLive &&
      (mainLive.sub?.status ?? mainLive.row.dbStatus) === "ACTIVE",
    subscriptions,
    monthlyTotal: active.reduce((sum, s) => sum + s.monthlyPrice, 0),
    nextBillingDate: nextDates[0] ?? null,
    billing: {
      name: subscription?.full_name || name || null,
      email: mainSub?.subscriber?.email_address ?? subscription?.email ?? email,
      country:
        subscription?.country ||
        mainSub?.subscriber?.shipping_address?.address?.country_code ||
        null,
      postalCode:
        subscription?.postal_code ||
        mainSub?.subscriber?.shipping_address?.address?.postal_code ||
        null,
    },
    payments,
    invoices,
    paypalReachable,
    paypalManageUrl: PAYPAL_MANAGE_URL,
    offers,
    asOf: Date.now(),
  };
}
