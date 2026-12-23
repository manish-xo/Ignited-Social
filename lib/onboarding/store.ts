import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Onboarding answers and Instagram logins are kept per Instagram account
 * (signup_id). Rows saved before that have only a user_id; they belong to
 * the login's first account and are picked up (and given the signup_id) the
 * first time that account is read or saved.
 */
type Row = Record<string, unknown>;

interface Owner {
  userId: string;
  signupId: string;
  /** The login's first account, which may still have a user_id-only row. */
  isPrimary: boolean;
}

/** Update the account's row, else claim an old user_id-only row, else insert. */
async function saveRow(
  table: "onboarding_responses" | "instagram_credentials",
  owner: Owner,
  values: Row,
  insertOnly: Row = {},
): Promise<PostgrestError | null> {
  const bySignup = await supabaseAdmin
    .from(table)
    .update(values)
    .eq("signup_id", owner.signupId)
    .select("signup_id");
  if (bySignup.error) return bySignup.error;
  if (bySignup.data.length) return null;

  if (owner.isPrimary) {
    const legacy = await supabaseAdmin
      .from(table)
      .update({ ...values, signup_id: owner.signupId })
      .eq("user_id", owner.userId)
      .is("signup_id", null)
      .select("signup_id");
    if (legacy.error) return legacy.error;
    if (legacy.data.length) return null;
  }

  const { error } = await supabaseAdmin.from(table).insert({
    ...values,
    ...insertOnly,
    user_id: owner.userId,
    signup_id: owner.signupId,
  });
  return error;
}

export async function readAnswers(owner: Owner): Promise<{
  answers: Row;
  completedAt: string | null;
} | null> {
  const { data, error } = await supabaseAdmin
    .from("onboarding_responses")
    .select("answers, completed_at")
    .eq("signup_id", owner.signupId)
    .limit(1);
  if (error) throw error;
  let row = data[0];

  if (!row && owner.isPrimary) {
    const legacy = await supabaseAdmin
      .from("onboarding_responses")
      .select("answers, completed_at")
      .eq("user_id", owner.userId)
      .is("signup_id", null)
      .limit(1);
    if (legacy.error) throw legacy.error;
    row = legacy.data[0];
  }

  return row
    ? {
        answers: (row.answers ?? {}) as Row,
        completedAt: (row.completed_at as string | null) ?? null,
      }
    : null;
}

export function saveAnswers(
  owner: Owner,
  answers: Row,
  { completed = false }: { completed?: boolean } = {},
) {
  const now = new Date().toISOString();
  return saveRow(
    "onboarding_responses",
    owner,
    { answers, updated_at: now, ...(completed ? { completed_at: now } : {}) },
    { completed_at: now },
  );
}

export function saveCredentials(owner: Owner, values: Row) {
  return saveRow("instagram_credentials", owner, values);
}
