import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { normalizeUsername } from "@/service/utils";

/**
 * One login can hold several Instagram accounts. Each one is a Signup row
 * with its own PayPal plan, onboarding answers and Instagram login.
 *
 * - The first account is the login's user_metadata.signup_id (as before).
 * - Accounts added from the dashboard are linked by Signup.user_id.
 * - The account being looked at is kept in a cookie, checked against this
 *   list on every request so nobody can open an account that isn't theirs.
 * - Accounts paid for but not onboarded yet are listed in
 *   app_metadata.pending_onboarding (only the server can write app_metadata).
 */
export const ACTIVE_ACCOUNT_COOKIE = "dash_account";

export const activeAccountCookie = (signupId: string) => ({
  name: ACTIVE_ACCOUNT_COOKIE,
  value: signupId,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
});

export interface AccountRow {
  id: string;
  instagram_username: string | null;
  instagram_profile_pic: string | null;
  plan: string | null;
  email: string | null;
  created_at: string | null;
}

interface UserLike {
  id: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}

const COLUMNS =
  "id, instagram_username, instagram_profile_pic, plan, email, created_at";

export const primarySignupId = (user: UserLike) =>
  (user.user_metadata?.signup_id as string | undefined) || null;

export const pendingOnboarding = (user: UserLike): string[] => {
  const list = user.app_metadata?.pending_onboarding;
  return Array.isArray(list)
    ? list.filter((id): id is string => typeof id === "string" && !!id)
    : [];
};

/** Every Instagram account on this login: the first one, then by age. */
export async function listAccounts(user: UserLike): Promise<AccountRow[]> {
  const primary = primarySignupId(user);
  const [owned, first] = await Promise.all([
    supabaseAdmin
      .from("Signup")
      .select(COLUMNS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    primary
      ? supabaseAdmin.from("Signup").select(COLUMNS).eq("id", primary).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  // Before the multiple-accounts migration there's no Signup.user_id: the
  // login then has just its first account, as it always did.
  if (owned.error) console.error("Listing accounts failed:", owned.error.message);
  if (first.error) console.error("Reading first account failed:", first.error.message);

  const rows = new Map<string, AccountRow>();
  if (first.data) rows.set(String(first.data.id), first.data as AccountRow);
  for (const row of (owned.data ?? []) as AccountRow[]) {
    rows.set(String(row.id), row);
  }
  return [...rows.values()];
}

/** The account to show: the cookie's, if it's one of theirs; else the first. */
export function pickActiveAccount(
  user: UserLike,
  accounts: AccountRow[],
  cookieValue: string | undefined,
): string | null {
  if (cookieValue && accounts.some((a) => a.id === cookieValue)) {
    return cookieValue;
  }
  const primary = primarySignupId(user);
  if (primary && accounts.some((a) => a.id === primary)) return primary;
  return accounts[0]?.id ?? primary;
}

/**
 * The account the onboarding wizard is for right now, or null when there's
 * nothing to onboard. A brand-new customer onboards their first account; after
 * that, any added account still waiting (the selected one first).
 */
export function onboardingAccount(
  user: UserLike,
  accounts: AccountRow[],
  cookieValue: string | undefined,
): string | null {
  if (user.app_metadata?.onboarding_completed !== true) {
    return primarySignupId(user);
  }
  const pending = pendingOnboarding(user).filter((id) =>
    accounts.some((a) => a.id === id),
  );
  if (!pending.length) return null;
  return cookieValue && pending.includes(cookieValue) ? cookieValue : pending[0];
}

/**
 * Whether the database has the multiple-accounts migration
 * (20261221000000_multiple_instagram_accounts.sql). Checked before anyone
 * pays for an extra account, so nobody pays for one we can't save.
 */
export async function multipleAccountsReady(): Promise<boolean> {
  const checks = await Promise.all([
    supabaseAdmin.from("Signup").select("user_id").limit(1),
    supabaseAdmin.from("instagram_credentials").select("signup_id").limit(1),
    supabaseAdmin.from("onboarding_progress").select("signup_id").limit(1),
  ]);
  const failed = checks.find((c) => c.error);
  if (failed) {
    console.error("Multiple accounts not ready:", failed.error?.message);
    return false;
  }
  return true;
}

/** For route handlers: their accounts, the one shown, and the one onboarding. */
export async function accountContext(
  user: UserLike,
  cookieValue: string | undefined,
) {
  const accounts = await listAccounts(user);
  return {
    accounts,
    active: pickActiveAccount(user, accounts, cookieValue),
    onboarding: onboardingAccount(user, accounts, cookieValue),
  };
}

// Escape LIKE wildcards so "_" in a handle only matches a literal "_".
const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/**
 * Why this handle can't be added, or null if it can: it's already one of
 * theirs, or another customer pays for it.
 */
export async function whyUsernameUnavailable(
  username: string,
  accounts: AccountRow[],
): Promise<string | null> {
  const handle = normalizeUsername(username);
  if (accounts.some((a) => normalizeUsername(a.instagram_username ?? "") === handle)) {
    return "This account is already on your dashboard.";
  }
  const { data: signups, error } = await supabaseAdmin
    .from("Signup")
    .select("id")
    .ilike("instagram_username", escapeLike(handle));
  if (error) throw error;
  if (!signups.length) return null;

  const { data: paid, error: paidError } = await supabaseAdmin
    .from("paypal_subscriptions")
    .select("id")
    .in(
      "signup_id",
      signups.map((s) => s.id),
    )
    .in("status", ["ACTIVE", "APPROVED"])
    .limit(1);
  if (paidError) throw paidError;
  return paid.length
    ? "This Instagram account is already registered with us. If it's yours, chat with us and we'll sort it out."
    : null;
}
