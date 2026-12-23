import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/crypto/credentials";
import {
  ACTIVE_ACCOUNT_COOKIE,
  accountContext,
  activeAccountCookie,
  pendingOnboarding,
  primarySignupId,
} from "@/lib/accounts";
import { saveAnswers, saveCredentials } from "@/lib/onboarding/store";

// Saves every onboarding answer for the Instagram account being onboarded
// (the first one, or one added from the dashboard), then marks it finished
// so proxy.ts stops letting them back into /onboarding.
//
// Called from step 13 (Launch call, shows a spinner while it saves) and again
// when the wizard finishes — it's an upsert, so repeating it is harmless.

// Answers are plain JSON from the wizard; cap the size so nobody can stuff the
// table with megabytes of junk.
const MAX_BODY_BYTES = 50_000;

// Kept out of `answers` (which the dashboard reads) and stored encrypted in
// their own table instead.
const SECRET_KEYS = ["instagramPassword", "backupCodes"] as const;

export const POST = async (req: NextRequest) => {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: () => {},
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ message: "Too much data." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw || "{}");
    if (!body || typeof body !== "object" || Array.isArray(body)) throw 0;
  } catch {
    return NextResponse.json({ message: "Invalid data." }, { status: 400 });
  }

  const password =
    typeof body.instagramPassword === "string" ? body.instagramPassword : "";
  const backupCodes =
    typeof body.backupCodes === "string" ? body.backupCodes.trim() : "";

  const answers = { ...body };
  for (const key of SECRET_KEYS) delete answers[key];

  const { accounts, active, onboarding } = await accountContext(
    user,
    req.cookies.get(ACTIVE_ACCOUNT_COOKIE)?.value,
  );
  // A repeat call (step 13 saves, then the wizard's end) finds nothing left
  // to onboard: it's for the account the first call switched to.
  const signupId = onboarding ?? active;
  if (!signupId) {
    console.error("onboarding/complete: no account for user", user.id);
    return NextResponse.json(
      { message: "We couldn't find your account. Please contact support." },
      { status: 409 },
    );
  }
  const owner = {
    userId: user.id,
    signupId,
    isPrimary: signupId === primarySignupId(user),
  };
  const now = new Date().toISOString();

  const answersError = await saveAnswers(owner, answers, { completed: true });

  if (answersError) {
    console.error("onboarding_responses upsert error:", answersError);
    return NextResponse.json(
      { message: "Couldn't save your answers. Please try again." },
      { status: 500 },
    );
  }

  if (password) {
    const credentialsError = await saveCredentials(owner, {
      instagram_username:
        accounts.find((a) => a.id === signupId)?.instagram_username ??
        (user.user_metadata?.instagram_username as string) ??
        null,
      password_encrypted: encryptSecret(password),
      uses_two_factor: body.useTwoFactor === true,
      backup_codes_encrypted: backupCodes ? encryptSecret(backupCodes) : null,
      updated_at: now,
    });

    if (credentialsError) {
      console.error("instagram_credentials upsert error:", credentialsError);
      return NextResponse.json(
        { message: "Couldn't save your Instagram login. Please try again." },
        { status: 500 },
      );
    }
  }

  // Only lock onboarding once everything above is safely stored.
  const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
    app_metadata: {
      ...user.app_metadata,
      onboarding_completed: true,
      // When the first account was onboarded; added accounts keep theirs
      // in onboarding_responses.completed_at.
      onboarding_completed_at:
        user.app_metadata?.onboarding_completed === true
          ? (user.app_metadata?.onboarding_completed_at ?? now)
          : now,
      pending_onboarding: pendingOnboarding(user).filter(
        (id) => id !== signupId,
      ),
    },
  });

  if (error) {
    console.error("onboarding/complete update error:", error);
    return NextResponse.json(
      { message: "Couldn't save your progress. Please try again." },
      { status: 500 },
    );
  }

  // Finished: the saved half-way progress isn't needed any more.
  const { error: progressError } = await supabaseAdmin
    .from("onboarding_progress")
    .delete()
    .eq("user_id", user.id);
  if (progressError) {
    console.error("onboarding_progress delete error:", progressError);
  }

  // Open the dashboard on the account they've just set up.
  const response = NextResponse.json({ next: "/dashboard" });
  response.cookies.set(activeAccountCookie(signupId));
  return response;
};
