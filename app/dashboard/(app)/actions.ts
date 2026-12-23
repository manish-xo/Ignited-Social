"use server";

import { refresh } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { answersPatchSchema } from "../lib/editable-answers";
import { getDashboardUser } from "../lib/session";

export async function rateManager(rating: number) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false as const };
  }
  const { user, hasAccess } = await getDashboardUser();
  if (!hasAccess) return { ok: false as const };

  const { error } = await supabaseAdmin.from("manager_ratings").upsert({
    user_id: user.id,
    rating,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error(`Saving manager rating failed: ${error.code} ${error.message}`);
    return { ok: false as const };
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
  const { user, signupId, hasAccess } = await getDashboardUser();
  if (!hasAccess) return { ok: false as const };

  // Read first, so the answers that weren't edited are kept as they are.
  const { data: saved, error: readError } = await supabaseAdmin
    .from("onboarding_responses")
    .select("answers")
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError) {
    console.error("Reading answers failed:", readError);
    return { ok: false as const };
  }

  const answers: Record<string, unknown> = {
    ...(saved?.answers as Record<string, unknown> | undefined),
    ...parsed.data,
  };
  // Older accounts have a typed-in niche that would hide the new one.
  if (parsed.data.niche) delete answers.customNiche;

  const now = new Date().toISOString();
  const { error } = saved
    ? await supabaseAdmin
        .from("onboarding_responses")
        .update({ answers, updated_at: now })
        .eq("user_id", user.id)
    : await supabaseAdmin.from("onboarding_responses").insert({
        user_id: user.id,
        signup_id: signupId,
        answers,
        completed_at: now,
        updated_at: now,
      });
  if (error) {
    console.error("Saving edited answers failed:", error);
    return { ok: false as const };
  }

  refresh();
  return { ok: true as const };
}
