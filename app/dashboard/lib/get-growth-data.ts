import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  getInstagramGrowth,
  getSnapshotSummary,
  startOfUtcDay,
} from "@/lib/instagram/growth";
import { readAnswers } from "@/lib/onboarding/store";
import { pickEditable } from "./editable-answers";
import { getDashboardUser } from "./session";
import { DEFAULT_MANAGER } from "./support";
import type { GrowthPageData, TargetingStrategy } from "./types";

const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()) : [];
const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

function targetingFrom(answers: Record<string, unknown>): TargetingStrategy {
  const limit = Number(answers.followingLimit);
  return {
    targetAudience: text(answers.targetAudience),
    niche: text(answers.customNiche) ?? text(answers.niche),
    maxFollowing:
      answers.followingLimit === "No limit"
        ? "No limit"
        : Number.isFinite(limit) && limit > 0
          ? limit.toLocaleString("en-US")
          : null,
    targetGender: text(answers.targetGender),
    locationAccuracy:
      answers.locationScope === "local"
        ? "Local only"
        : answers.locationScope === "local-plus-national"
          ? "Local + national"
          : null,
    goals: list(answers.goals),
    locations: list(answers.locations),
    inspirationalProfiles: list(answers.similarAccounts).map((a) =>
      a.startsWith("@") ? a : `@${a}`,
    ),
    hashtags: list(answers.targetHashtags).map((h) =>
      h.startsWith("#") ? h : `#${h}`,
    ),
    languages: list(answers.targetLanguages),
    additionalInfo: text(answers.additionalDetails),
  };
}

export async function getGrowthData(): Promise<GrowthPageData> {
  const { user, signupId, isPrimary, instagramUsername } =
    await getDashboardUser();

  const [onboarding, { data: rating }, growth, summary] =
    await Promise.all([
      signupId
        ? readAnswers({ userId: user.id, signupId, isPrimary }).catch((err) => {
            console.error("Reading onboarding answers failed:", err);
            return null;
          })
        : Promise.resolve(null),
      supabaseAdmin
        .from("manager_ratings")
        .select("rating")
        .eq("user_id", user.id)
        .maybeSingle(),
      instagramUsername
        ? getInstagramGrowth(user.id, instagramUsername)
        : Promise.resolve(null),
      instagramUsername
        ? getSnapshotSummary(user.id, instagramUsername)
        : Promise.resolve(null),
    ]);

  const answers = onboarding?.answers ?? {};

  return {
    growthStats: growth?.growthStats ?? {
      totalGrowth: null,
      followers: null,
      following: null,
      posts: null,
    },
    statsUpdatedAt: growth?.lastUpdated ?? null,
    trackingSince: growth?.trackingSince ?? null,
    todayGain: summary?.todayGain ?? null,
    daily: growth?.daily ?? [],
    today: startOfUtcDay(Date.now()),
    growthManager: {
      ...DEFAULT_MANAGER,
      // When this account's onboarding was finished.
      managingSince:
        onboarding?.completedAt ??
        (isPrimary
          ? (user.app_metadata?.onboarding_completed_at as string | undefined)
          : undefined) ??
        null,
    },
    managerRating: (rating?.rating as number | undefined) ?? null,
    targeting: targetingFrom(answers),
    editableAnswers: pickEditable(answers),
  };
}
