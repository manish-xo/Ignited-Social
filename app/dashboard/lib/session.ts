import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { signupIdOf } from "@/lib/auth/session";
import { billing, hasAccess, isRunning } from "@/lib/billing";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPlan } from "@/lib/plans";
import { getSnapshotSummary } from "@/lib/instagram/growth";
import { isStoredPicture, savePicture } from "@/lib/instagram/picture";
import {
  ACTIVE_ACCOUNT_COOKIE,
  listAccounts,
  pendingOnboarding,
  pickActiveAccount,
  primarySignupId,
} from "@/lib/accounts";
import { displayStatus } from "./status";
import type { DashboardShellData } from "./types";

/**
 * The signed-in customer plus the Instagram account they're looking at (its
 * signup row and plan), and the list of all their accounts. Wrapped in React `cache` so
 * the layout and the page share one lookup per request.
 */
export const getDashboardUser = cache(async () => {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } },
  );
  // getClaims checks the session's signature locally (ES256 keys), instead of
  // the round trip to Supabase Auth that getUser makes on every page.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  // proxy.ts already guards /dashboard; this covers an expired session.
  if (!claims) redirect("/dashboard/login");

  const user = {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    user_metadata: (claims.user_metadata ?? {}) as Record<string, unknown>,
    app_metadata: (claims.app_metadata ?? {}) as Record<string, unknown>,
  };

  // Sessions from before the signup ID was in app_metadata don't have it yet.
  if (!signupIdOf(user)) {
    const { data: fresh } = await supabaseAdmin.auth.admin.getUserById(user.id);
    if (fresh.user) user.app_metadata = fresh.user.app_metadata;
  }

  // The tables have RLS on with no public policies, so read them with the
  // service role, scoped to this user's own accounts.
  const accounts = await listAccounts(user);
  const signupId = pickActiveAccount(
    user,
    accounts,
    cookieStore.get(ACTIVE_ACCOUNT_COOKIE)?.value,
  );
  const isPrimary = signupId === primarySignupId(user);
  const signup = accounts.find((a) => a.id === signupId) ?? null;
  const subscriptions = signupId
    ? await billing.listSubscriptions(signupId)
    : [];

  // The plan that's running, or else the last one they had.
  const plans = subscriptions.filter((s) => s.kind === "plan");
  const subscription = plans.find(isRunning) ?? plans[0] ?? null;
  const now = new Date();

  const planSlug: string | null =
    subscription?.items[0] ??
    signup?.plan ??
    (isPrimary ? (user.user_metadata?.plan as string) : null) ??
    null;

  return {
    user,
    signupId,
    /** The login's first account (the one from signup). */
    isPrimary,
    accounts,
    /** Accounts paid for whose onboarding isn't finished yet. */
    pendingOnboarding: pendingOnboarding(user),
    instagramUsername:
      signup?.instagram_username ??
      (isPrimary
        ? (user.user_metadata?.instagram_username as string | undefined)
        : undefined) ??
      null,
    profilePicUrl: signup?.instagram_profile_pic || null,
    planSlug,
    email: signup?.email ?? user.email ?? null,
    /** Without it only the Billing page opens. */
    hasAccess: plans.some((plan) => hasAccess(plan, now)),
    /** The main plan. */
    subscription,
    /** Everything this account has or had, the main plan included. */
    subscriptions,
  };
});

export async function getShellData(): Promise<DashboardShellData> {
  const u = await getDashboardUser();
  // Still on Instagram's expiring link: keep our own copy, after the response.
  const { signupId, instagramUsername } = u;
  if (signupId && instagramUsername && !isStoredPicture(u.profilePicUrl)) {
    after(() => savePicture(signupId, instagramUsername));
  }
  const snapshots = u.instagramUsername
    ? await getSnapshotSummary(u.user.id, u.instagramUsername)
    : { trackingSince: null, todayGain: null };
  return {
    accounts: u.accounts.map((a) => ({
      id: a.id,
      username: a.instagram_username?.replace(/^@/, "") ?? "",
      profilePicUrl: a.instagram_profile_pic || null,
      planName: a.plan ? getPlan(a.plan).name : null,
      needsSetup: u.pendingOnboarding.includes(a.id),
    })),
    activeAccountId: u.signupId,
    instagramUsername: u.instagramUsername,
    profilePicUrl: u.profilePicUrl,
    planName: u.planSlug ? getPlan(u.planSlug).name : null,
    subscriptionStatus: u.subscription && displayStatus(u.subscription.status),
    ...snapshots,
  };
}
