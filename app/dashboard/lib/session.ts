import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { signupIdOf } from "@/lib/auth/session";
import { billing, hasAccess, isRunning } from "@/lib/billing";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPlan } from "@/lib/plans";
import { getSnapshotSummary } from "@/lib/instagram/growth";
import { displayStatus } from "./status";
import type { DashboardShellData } from "./types";

/**
 * The signed-in customer plus their signup row. Wrapped in React `cache` so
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

  // Sessions from before the ID moved here don't have it yet; look it up.
  let signupId = signupIdOf(user);
  if (!signupId) {
    const { data: fresh } = await supabaseAdmin.auth.admin.getUserById(user.id);
    signupId = fresh.user && signupIdOf(fresh.user);
  }

  // The tables have RLS on with no public policies, so read them with the
  // service role — scoped to this user's own signup.
  const [{ data: signup }, subscriptions] = await Promise.all([
    signupId
      ? supabaseAdmin
          .from("Signup")
          .select("instagram_username, instagram_profile_pic, plan, email")
          .eq("id", signupId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    signupId ? billing.listSubscriptions(signupId) : [],
  ]);

  // The plan that's running, or else the last one they had.
  const plans = subscriptions.filter((s) => s.kind === "plan");
  const subscription = plans.find(isRunning) ?? plans[0] ?? null;
  const now = new Date();

  const planSlug: string | null =
    subscription?.items[0] ??
    signup?.plan ??
    (user.user_metadata?.plan as string) ??
    null;

  return {
    user,
    signupId,
    instagramUsername:
      (signup?.instagram_username as string | undefined) ??
      (user.user_metadata?.instagram_username as string | undefined) ??
      null,
    profilePicUrl: (signup?.instagram_profile_pic as string | null) || null,
    planSlug,
    email: (signup?.email as string | undefined) ?? user.email ?? null,
    /** Without it only the Billing page opens. */
    hasAccess: plans.some((plan) => hasAccess(plan, now)),
    /** The main plan. */
    subscription,
    /** Everything they have or had, the main plan included. */
    subscriptions,
  };
});

export async function getShellData(): Promise<DashboardShellData> {
  const u = await getDashboardUser();
  const snapshots = u.instagramUsername
    ? await getSnapshotSummary(u.user.id, u.instagramUsername)
    : { trackingSince: null, todayGain: null };
  return {
    instagramUsername: u.instagramUsername,
    profilePicUrl: u.profilePicUrl,
    planName: u.planSlug ? getPlan(u.planSlug).name : null,
    subscriptionStatus: u.subscription && displayStatus(u.subscription.status),
    ...snapshots,
  };
}
