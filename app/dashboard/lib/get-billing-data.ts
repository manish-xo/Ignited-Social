import "server-only";
import { after } from "next/server";
import { syncAccount } from "@/lib/accounts";
import {
  accessUntil,
  billing,
  isRunning,
  latestPayment,
  refundablePayment,
  refunds,
} from "@/lib/billing";
import type { GatewayPayment } from "@/lib/billing/gateway";
import type { Refund } from "@/lib/billing/refund-store";
import type { Subscription } from "@/lib/billing/types";
import { offerForPlan } from "@/lib/paypal/catalog";
import { paypalFetch } from "@/lib/paypal/client";
import {
  paymentProblem,
  type PayPalBillingInfo,
} from "@/lib/paypal/payment-problem";
import {
  cachedSubscription,
  rememberSubscription,
} from "@/lib/paypal/subscription-cache";
import { getPlan } from "@/lib/plans";
import { UPSELL_OFFERS } from "@/lib/upsells";
import { ADDON_OFFERS } from "@/app/Addons/lib/addons";
import {
  paypalAddress,
  paypalName,
  type PayPalSubscriber,
} from "@/lib/paypal/address";
import { getDashboardUser } from "./session";
import { displayStatus } from "./status";
import type {
  AccountPlan,
  BillingDetails,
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
  subscriber?: PayPalSubscriber;
  billing_info?: PayPalBillingInfo & {
    cycle_executions?: { tenure_type: string }[];
  };
}

/**
 * Who the account is billed to. The saved address wins; until one is saved,
 * the address the customer gave in the PayPal checkout is shown.
 */
function billingDetails(
  saved: Subscription | null,
  subscriber: PayPalSubscriber | undefined,
  name: string | null,
  email: string | null,
): BillingDetails {
  // What they typed on our payment page (or saved on Billing) wins; the
  // address from the PayPal checkout fills in when there isn't one.
  const fromPaypal = paypalAddress(subscriber);
  const hasSaved = !!(saved?.addressLine1 || saved?.city);
  return {
    name: saved?.fullName || paypalName(subscriber) || name || null,
    email: subscriber?.email_address ?? saved?.email ?? email,
    addressLine1: hasSaved
      ? saved?.addressLine1 || null
      : fromPaypal.address_line1,
    addressLine2: hasSaved
      ? saved?.addressLine2 || null
      : fromPaypal.address_line2,
    city: hasSaved ? saved?.city || null : fromPaypal.city,
    state: hasSaved ? saved?.state || null : fromPaypal.state,
    country: saved?.country || fromPaypal.country,
    postalCode: saved?.postalCode || fromPaypal.postal_code,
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

function paymentStatus(s: string): GatewayPayment["status"] {
  if (s === "COMPLETED") return "paid";
  if (s === "REFUNDED" || s === "PARTIALLY_REFUNDED") return "refunded";
  if (s === "DECLINED") return "failed";
  return "pending";
}

const toPayments = (transactions: PayPalTransaction[]): GatewayPayment[] =>
  transactions.map((t) => ({
    id: t.id,
    status: paymentStatus(t.status),
    paidAt: t.time,
    amount: Number(t.amount_with_breakdown?.gross_amount?.value) || 0,
    currency: t.amount_with_breakdown?.gross_amount?.currency_code ?? "USD",
  }));

/** What the customer sees for a payment they asked to get back. */
function refundStatus({ status }: Refund): Payment["status"] {
  if (status === "completed") return "refunded";
  // PayPal refusing it is for us to sort out.
  return status === "failed" ? "processing" : status;
}

const nameOf = (s: Subscription) => {
  if (s.kind === "plan") return `${getPlan(s.items[0]).name} plan`;
  const offers = [...UPSELL_OFFERS, ...ADDON_OFFERS];
  return s.items
    .map((slug) => offers.find((o) => o.slug === slug)?.name ?? slug)
    .join(" + ");
};

/**
 * The Subscription tab's row for an account other than the one shown: what we
 * have stored, so the table needs no PayPal calls.
 */
function storedAccountPlan(
  stored: Subscription[],
): Omit<AccountPlan, "id" | "username" | "profilePicUrl" | "current" | "needsSetup"> {
  const plans = stored.filter((s) => s.kind === "plan");
  const plan = plans.find(isRunning) ?? plans[0];
  if (!plan) {
    return {
      planName: null,
      status: null,
      monthlyPrice: null,
      currency: "USD",
      nextDate: null,
      inTrial: false,
      extras: [],
    };
  }
  const status = displayStatus(plan.status);
  return {
    planName: getPlan(plan.items[0]).name,
    status,
    monthlyPrice: plan.amount ?? getPlan(plan.items[0]).price,
    currency: plan.currency,
    nextDate:
      status === "ACTIVE"
        ? (plan.nextBillingTime ?? plan.paidUntil)
        : status === "CANCELLED"
          ? plan.paidUntil
          : null,
    inTrial: status === "ACTIVE" && !plan.lastPaymentAt,
    extras: stored
      .filter((s) => s.kind !== "plan" && isRunning(s))
      .map(nameOf),
  };
}

export async function getBillingData(): Promise<BillingPageData> {
  const {
    accounts,
    signupId,
    pendingOnboarding,
    subscription,
    subscriptions: all,
    planSlug,
    email,
  } = await getDashboardUser();

  let plan = planSlug ? getPlan(planSlug) : null;

  // The other accounts' plans, from the database, while PayPal is asked about
  // this one.
  const othersPromise = Promise.all(
    accounts
      .filter((a) => a.id !== signupId)
      .map((a) =>
        billing.listSubscriptions(a.id).catch((error): Subscription[] => {
          console.error(`Loading subscriptions for ${a.id} failed:`, error);
          return [];
        }),
      ),
  );

  // The main plan first (only the current one), then everything on top of it.
  const rows = [
    ...(subscription ? [subscription] : []),
    ...all.filter((s) => s.kind === "upsell"),
    ...all.filter((s) => s.kind === "addon"),
  ];
  // What they really pay, which can differ from today's price.
  const priceOf = (s: Subscription) =>
    s.amount ?? (s.kind === "plan" ? (plan?.price ?? 0) : 0);

  // Live details from PayPal. One failing call doesn't break the page; the
  // stored status is shown instead. Answers from the last minute are reused.
  let paypalReachable = rows.length === 0;
  const refundsPromise = refunds
    .listBySubscriptions(rows.map((row) => row.id))
    .catch((error): null => {
      console.error("Loading refunds failed:", error);
      return null;
    });
  const live = await Promise.all(
    rows.map(async (row) => {
      // Other gateways' subscriptions show what we've stored.
      if (row.provider !== "paypal")
        return { row, sub: null, transactions: [] };
      const id = row.providerSubscriptionId;
      const hit = cachedSubscription<{
        sub: PayPalSubscription;
        transactions: PayPalTransaction[];
      }>(id, row.updatedAt);
      if (hit) {
        paypalReachable = true;
        return { row, ...hit };
      }
      const since = new Date(Date.parse(row.createdAt) - 86_400_000);
      const [sub, tx] = await Promise.allSettled([
        paypalGet<PayPalSubscription>(`/v1/billing/subscriptions/${id}`),
        paypalGet<{ transactions?: PayPalTransaction[] }>(
          `/v1/billing/subscriptions/${id}/transactions?` +
            new URLSearchParams({
              start_time: since.toISOString(),
              end_time: new Date().toISOString(),
            }),
        ),
      ]);
      if (sub.status === "rejected") {
        console.error(`PayPal subscription ${id}:`, sub.reason);
        return { row, sub: null, transactions: [] };
      }
      paypalReachable = true;
      const fetched = {
        sub: sub.value,
        transactions:
          tx.status === "fulfilled" ? (tx.value?.transactions ?? []) : [],
      };
      // Only complete answers are kept, so a failed call is retried next time.
      if (tx.status === "fulfilled") {
        rememberSubscription(id, row.updatedAt, fetched);
      }
      return { row, ...fetched };
    }),
  );

  // A plan change the customer has just approved can reach PayPal before our
  // webhook has saved it. Show what PayPal says, and save it once we've answered.
  const mainLive = live.find((l) => l.row.kind === "plan");
  const paypalProduct =
    mainLive?.sub?.plan_id && offerForPlan(mainLive.sub.plan_id)?.product;
  if (
    mainLive &&
    paypalProduct &&
    paypalProduct.kind === "plan" &&
    paypalProduct.items[0] !== mainLive.row.items[0]
  ) {
    const { provider, providerSubscriptionId: id } = mainLive.row;
    plan = getPlan(paypalProduct.items[0]);
    mainLive.row = {
      ...mainLive.row,
      items: paypalProduct.items,
      amount: null,
    };
    after(async () => {
      try {
        const synced = await billing.syncSubscription(provider, id);
        if (synced) await syncAccount(synced);
      } catch (error) {
        console.error("Saving the plan from PayPal failed:", error);
      }
    });
  }

  const subscriptions: SubscriptionLine[] = live.map(
    ({ row, sub, transactions }) => {
      const status = sub?.status ?? displayStatus(row.status);
      const lastPaid = sub?.billing_info?.last_payment?.time ?? null;
      const next = sub?.billing_info?.next_billing_time ?? null;
      // Without an answer from PayPal, what we last saved.
      const failing =
        status === "ACTIVE" || status === "SUSPENDED"
          ? sub
            ? paymentProblem(sub.billing_info)
            : row.status === "past_due" && {
                owed: 0,
                currency: row.currency,
                retryAt: null,
              }
          : null;
      const hasTrial = !!sub?.billing_info?.cycle_executions?.some(
        (cycle) => cycle.tenure_type === "TRIAL",
      );
      const periodStart = lastPaid ?? sub?.start_time ?? row.createdAt;
      return {
        id: row.id,
        name: nameOf(row),
        kind: row.kind,
        monthlyPrice: priceOf(row),
        status,
        nextBillingDate: failing ? failing.retryAt : next,
        startedAt: sub?.start_time ?? row.createdAt,
        periodStart,
        // Once cancelled PayPal drops the next billing date. We keep it when they
        // cancel with us; failing that, it's a month from the last payment.
        // While a payment is failing, PayPal's next date isn't paid for.
        paidUntil:
          (failing ? null : next) ??
          row.paidUntil ??
          (periodStart ? addMonth(periodStart) : null),
        problem: failing
          ? {
              ...failing,
              accessUntil:
                row.kind === "plan"
                  ? accessUntil({ ...row, status: "past_due" })
                  : null,
            }
          : undefined,
        // Cancelling during the trial doesn't make it a paid period.
        inTrial:
          (status === "ACTIVE" || status === "CANCELLED") &&
          hasTrial &&
          !lastPaid &&
          !failing,
        lastPayment: latestPayment(toPayments(transactions))?.status,
      };
    },
  );

  const requested = await refundsPromise;
  const payments: Payment[] = live
    .flatMap(({ row, transactions }) => {
      const taken = toPayments(transactions);
      const refundable = refundablePayment(row, taken);
      return taken.map(({ paidAt, ...payment }): Payment => {
        const refund = requested?.find((r) => r.paymentId === payment.id);
        return {
          ...payment,
          description: nameOf(row),
          date: paidAt,
          status:
            refund && payment.status !== "refunded"
              ? refundStatus(refund)
              : payment.status,
          refundNote: refund?.note,
          // Not offered if we couldn't check whether they've already asked.
          refundableSubscriptionId:
            requested && !refund && payment.id === refundable?.id
              ? row.id
              : undefined,
        };
      });
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  const active = subscriptions.filter((s) => s.status === "ACTIVE");
  const nextDates = active
    .map((s) => s.nextBillingDate)
    .filter((d): d is string => !!d)
    .sort();

  // Receipts: every payment that went through, numbered from this account's
  // first one. Refunded ones keep their number but have no receipt, so asking
  // for a refund never renumbers the rest.
  const invoices: Invoice[] = live
    .flatMap(({ row, transactions }) =>
      toPayments(transactions).map((p) => ({ ...p, description: nameOf(row) })),
    )
    .filter((p) => p.status === "paid" || p.status === "refunded")
    .sort((a, b) => Date.parse(a.paidAt) - Date.parse(b.paidAt))
    .map(({ paidAt, ...p }, i) => ({
      ...p,
      number: `INV-${String(i + 1).padStart(4, "0")}`,
      date: paidAt,
    }))
    .filter((p) => p.status === "paid")
    .map(({ id, number, description, date, amount, currency }) => ({
      id,
      number,
      description,
      date,
      amount,
      currency,
    }))
    .reverse();

  // Signing up again is refused while another of their accounts is running.
  const main = subscriptions.find((s) => s.kind === "plan");
  const canRestart =
    main?.status === "CANCELLED" &&
    !(
      await billing.listRunningPlans({
        signupIds: accounts.map((a) => a.id),
        email: email ?? "",
      })
    ).length;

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
  const owned = new Set(rows.flatMap((row) => row.items));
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

  // Every account for the Subscription tab: this one from PayPal's answer,
  // the others as stored.
  const others = await othersPromise;
  const otherAccounts = accounts.filter((a) => a.id !== signupId);
  const current = accounts.find((a) => a.id === signupId);
  const accountRow = (
    a: (typeof accounts)[number],
    isCurrent: boolean,
  ) => ({
    id: a.id,
    username: a.instagram_username?.replace(/^@/, "") ?? "",
    profilePicUrl: a.instagram_profile_pic || null,
    current: isCurrent,
    needsSetup: pendingOnboarding.includes(a.id),
  });
  const accountPlans: AccountPlan[] = [
    ...(current
      ? [
          {
            ...accountRow(current, true),
            planName: plan?.name ?? null,
            status: main?.status ?? null,
            monthlyPrice: main?.monthlyPrice ?? plan?.price ?? null,
            currency: main?.problem?.currency ?? "USD",
            nextDate:
              main?.status === "CANCELLED"
                ? main.paidUntil
                : (main?.nextBillingDate ?? null),
            inTrial: !!main?.inTrial,
            extras: subscriptions
              .filter(
                (s) =>
                  s.kind !== "plan" &&
                  (s.status === "ACTIVE" || s.status === "SUSPENDED"),
              )
              .map((s) => s.name),
          },
        ]
      : []),
    ...otherAccounts.map((a, i) => ({
      ...accountRow(a, false),
      ...storedAccountPlan(others[i]),
    })),
  ];

  return {
    accounts: accountPlans,
    plan: plan
      ? {
          slug: plan.slug,
          name: plan.name,
          price: mainLive ? priceOf(mainLive.row) : plan.price,
          features: plan.features.map((f) => f.text),
        }
      : null,
    canChangePlan: main?.status === "ACTIVE" && !main.problem,
    canRestart,
    subscriptions,
    monthlyTotal: active.reduce((sum, s) => sum + s.monthlyPrice, 0),
    nextBillingDate: nextDates[0] ?? null,
    billing: billingDetails(subscription, mainSub?.subscriber, name, email),
    payments,
    invoices,
    paypalReachable,
    paypalManageUrl: PAYPAL_MANAGE_URL,
    offers,
    asOf: Date.now(),
  };
}
