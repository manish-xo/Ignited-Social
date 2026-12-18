import { z } from "zod";

// The onboarding answers a customer can change from the dashboard. The
// Instagram login, launch call and "how did you hear" answers aren't here on
// purpose: those belong to onboarding only.

const text = (max: number) => z.string().trim().max(max);
const tags = (count: number, length = 120) =>
  z.array(text(length).min(1)).max(count);

const schema = z.object({
  goals: z.array(text(120).min(1)).min(1).max(3),
  priorityGoal: text(120),
  niche: text(120).min(1),
  targetAudience: text(3000),
  audienceNeedsHelp: z.boolean(),
  similarAccounts: tags(50),
  accountsNeedHelp: z.boolean(),
  targetHashtags: tags(50),
  hashtagsNeedHelp: z.boolean(),
  locations: tags(20, 200),
  locationScope: z.enum(["local", "local-plus-national"]),
  targetGender: z.enum(["All", "Male", "Female"]),
  targetLanguages: tags(10),
  followingLimit: z.string().regex(/^(\d{1,5}|No limit)$/),
  previousGrowthActivity: text(200).min(1),
  phoneCountry: z.string().regex(/^[A-Z]{2}$/),
  phoneNumber: text(40),
  phone: z.string().regex(/^\+\d{5,15}$/),
  additionalDetails: text(5000),
});

/** What the dashboard sends back: only the answers that changed. */
export const answersPatchSchema = schema.partial().strict();

/** Keeps just the editable answers, so nothing else reaches the browser. */
export function pickEditable(
  answers: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.keys(schema.shape)
      .filter((key) => answers[key] !== undefined && answers[key] !== null)
      .map((key) => [key, answers[key]]),
  );
}
