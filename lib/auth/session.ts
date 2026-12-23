import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Who's logged in, asked fresh from Supabase rather than read from the session
 * cookie. For routes that change something: a removed role or a deleted user
 * stops working at once. Null if nobody is.
 */
export async function getSessionUser() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } },
  );
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/**
 * The signup a login belongs to, which decides whose billing it sees. Only ever
 * from app_metadata: users can edit their own user_metadata.
 */
export const signupIdOf = (user: {
  app_metadata?: Record<string, unknown>;
}): string | null => (user.app_metadata?.signup_id as string) ?? null;

/**
 * The logged-in admin, or null. The role is in app_metadata, which only the
 * server and the Supabase dashboard can change; users can edit user_metadata.
 */
export async function getAdmin() {
  const user = await getSessionUser();
  return user?.app_metadata?.role === "admin" ? user : null;
}
