import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { readFlow } from "@/lib/flow/session";
import { ACTIVE_ACCOUNT_COOKIE, accountContext } from "@/lib/accounts";

// The Instagram handle + profile picture the visitor signed up with. Used
// when Redux is empty (new browser, cleared storage). Works for logged-in
// customers (onboarding, dashboard) and mid-funnel visitors (flow pass).
export async function GET(req: NextRequest) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } },
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Someone in the middle of checkout is asking about the account they are
  // signing up now, even if an older account is still logged in on this
  // browser. So the checkout pass comes first until the account is created.
  const flow = await readFlow(req);
  const midCheckout = !!flow && flow.stage !== "account_created";
  // A logged-in customer: the account being onboarded, else the one shown.
  let userSignupId: string | undefined;
  if (user && !midCheckout) {
    const ctx = await accountContext(
      user,
      req.cookies.get(ACTIVE_ACCOUNT_COOKIE)?.value,
    );
    userSignupId = ctx.onboarding ?? ctx.active ?? undefined;
  }
  const signupId = midCheckout
    ? flow.signupId
    : (userSignupId ?? flow?.signupId);

  if (!user && !signupId) {
    return NextResponse.json({ message: "Not signed in." }, { status: 401 });
  }

  let signupQuery = supabaseAdmin
    .from("Signup")
    .select("instagram_username, instagram_profile_pic");
  signupQuery = signupId
    ? signupQuery.eq("id", signupId)
    : signupQuery.eq("email", user!.email!.toLowerCase());

  const { data: signup, error } = await signupQuery
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) console.error("me/profile signup lookup error:", error);

  return NextResponse.json(
    {
      username:
        signup?.instagram_username ??
        (midCheckout
          ? flow.username
          : (user?.user_metadata?.instagram_username as string | undefined)) ??
        null,
      profilePicUrl: signup?.instagram_profile_pic || null,
    },
    // Not kept by the browser: the answer changes when the account does.
    { headers: { "Cache-Control": "no-store" } },
  );
}
