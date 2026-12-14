import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Unfinished onboarding, so a customer who closes the window carries on
// from the same step next time they log in.
//   GET  → { answers, stepId } saved so far (empty when there's nothing)
//   POST → { answers, stepId } saves them, overwriting the last save
// POST (not PUT) so the page can also save with a keepalive request while
// the tab is closing.

const MAX_BODY_BYTES = 50_000;

// Never kept in progress. If they leave after the Instagram login step,
// they're sent back to it to enter the password again.
const SECRET_KEYS = ["instagramPassword", "backupCodes"];

const getUser = async (req: NextRequest) => {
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
  return user;
};

const noStore = { "Cache-Control": "no-store" };

export const GET = async (req: NextRequest) => {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
    .from("onboarding_progress")
    .select("answers, step_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    // e.g. the table hasn't been created yet: start from the beginning.
    console.error("onboarding_progress read error:", error);
  }

  return NextResponse.json(
    { answers: data?.answers ?? {}, stepId: data?.step_id ?? null },
    { headers: noStore },
  );
};

export const POST = async (req: NextRequest) => {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ message: "Please log in." }, { status: 401 });
  }

  // Finished already (a late save from the last steps): nothing to resume.
  if (user.app_metadata?.onboarding_completed === true) {
    return NextResponse.json({ saved: false });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ message: "Too much data." }, { status: 413 });
  }

  let answers: Record<string, unknown>;
  let stepId: string | null;
  try {
    const body = JSON.parse(raw || "{}");
    answers = body?.answers;
    stepId = typeof body?.stepId === "string" ? body.stepId : null;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      throw 0;
    }
  } catch {
    return NextResponse.json({ message: "Invalid data." }, { status: 400 });
  }

  const safe = { ...answers };
  for (const key of SECRET_KEYS) delete safe[key];

  const { error } = await supabaseAdmin.from("onboarding_progress").upsert(
    {
      user_id: user.id,
      answers: safe,
      step_id: stepId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("onboarding_progress save error:", error);
    return NextResponse.json(
      { message: "Couldn't save your progress." },
      { status: 500 },
    );
  }

  return NextResponse.json({ saved: true });
};
