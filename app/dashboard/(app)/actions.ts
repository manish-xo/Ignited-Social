"use server";

import { refresh } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { readAnswers, saveAnswers } from "@/lib/onboarding/store";
import { answersPatchSchema } from "../lib/editable-answers";
import { getDashboardUser } from "../lib/session";

/** Saves the customer's written feedback about their Brand Manager. */
export async function sendManagerFeedback(comment: string) {
  const text = comment.trim().slice(0, 1000);
  if (!text)
    return { ok: false as const, message: "Write your feedback first." };
  const { user, hasAccess } = await getDashboardUser();
  if (!hasAccess) {
    return { ok: false as const, message: "Your plan has ended." };
  }

  const { error } = await supabaseAdmin.from("manager_ratings").upsert({
    user_id: user.id,
    comment: text,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    // PGRST204 / 42703 / 23502: the comment migration hasn't run yet.
    console.error(
      `Saving manager feedback failed: ${error.code} ${error.message}`,
    );
    return {
      ok: false as const,
      message:
        "Your feedback wasn't saved. Please try again, or email it to us.",
    };
  }
  return { ok: true as const };
}

/** Saves the onboarding answers changed from the dashboard's Edit dialog. */
export async function updateAnswers(patch: Record<string, unknown>) {
  const parsed = answersPatchSchema.safeParse(patch);
  if (!parsed.success) {
    console.error("Edited answers rejected:", parsed.error.issues);
    return { ok: false as const };
  }
  const { user, signupId, isPrimary, hasAccess } = await getDashboardUser();
  if (!signupId || !hasAccess) return { ok: false as const };
  const owner = { userId: user.id, signupId, isPrimary };

  // Read first, so the answers that weren't edited are kept as they are.
  let saved: Awaited<ReturnType<typeof readAnswers>>;
  try {
    saved = await readAnswers(owner);
  } catch (err) {
    console.error("Reading answers failed:", err);
    return { ok: false as const };
  }

  const answers: Record<string, unknown> = {
    ...saved?.answers,
    ...parsed.data,
  };
  // Older accounts have a typed-in niche that would hide the new one.
  if (parsed.data.niche) delete answers.customNiche;

  const error = await saveAnswers(owner, answers);
  if (error) {
    console.error("Saving edited answers failed:", error);
    return { ok: false as const };
  }

  refresh();
  return { ok: true as const };
}
