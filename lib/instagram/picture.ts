import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { instagramService } from "@/service/instagram.service";

// Instagram's picture links expire after a few days, so we keep our own copy
// in Supabase Storage and save that link on the Signup row instead.
const BUCKET = "avatars";

/** True when the link is our own stored copy, not Instagram's. */
export const isStoredPicture = (url?: string | null) =>
  !!url?.includes(`/storage/v1/object/public/${BUCKET}/`);

// One save per account at a time, however many pages ask.
const saving = new Set<string>();

/**
 * Downloads the account's current Instagram picture, stores it, and points
 * the Signup row at the stored copy. Returns the new link, or null if it
 * couldn't (it's tried again on a later visit).
 */
export async function savePicture(
  signupId: string,
  username: string,
): Promise<string | null> {
  if (saving.has(signupId)) return null;
  saving.add(signupId);
  try {
    const profile = await instagramService.getProfile(username);
    const source = profile.profilePicUrlHd ?? profile.profilePicUrl;
    if (!source) return null;

    const image = await fetch(source);
    if (!image.ok) return null;
    const bytes = await image.arrayBuffer();
    const contentType = image.headers.get("content-type") || "image/jpeg";

    const path = `${signupId}.jpg`;
    const upload = () =>
      supabaseAdmin.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType, upsert: true });
    let { error } = await upload();
    // First save ever: make the public bucket, then try again.
    if (error && /not found/i.test(error.message)) {
      await supabaseAdmin.storage.createBucket(BUCKET, { public: true });
      ({ error } = await upload());
    }
    if (error) throw error;

    const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);
    // The version makes browsers fetch a changed picture instead of a cached one.
    const url = `${data.publicUrl}?v=${Date.now()}`;
    await supabaseAdmin
      .from("Signup")
      .update({ instagram_profile_pic: url })
      .eq("id", signupId);
    return url;
  } catch (err) {
    console.error(`Saving the picture for @${username} failed:`, err);
    return null;
  } finally {
    saving.delete(signupId);
  }
}
