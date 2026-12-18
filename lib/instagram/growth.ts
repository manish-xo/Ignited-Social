import "server-only";
import { cache } from "react";
import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { instagramService } from "@/service/instagram.service";
import { normalizeUsername } from "@/service/utils";
import type { DailyPoint, GrowthStats } from "@/app/dashboard/lib/types";

// How old the latest snapshot may get before a dashboard visit refreshes it.
// The daily cron (app/api/cron/instagram-snapshots) keeps most accounts fresh.
const STALE_AFTER_MS = 12 * 60 * 60 * 1000;
// A first-ever fetch blocks the page, so don't let it hang for long.
const PAGE_FETCH_TIMEOUT_MS = 8_000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Snapshot {
  followers: number;
  following: number;
  posts: number;
  captured_at: string;
}

export interface InstagramGrowth {
  growthStats: GrowthStats;
  /** One point per UTC day that has a snapshot, oldest first */
  daily: DailyPoint[];
  lastUpdated: string;
  trackingSince: string;
}

/**
 * Reads the account's counts from Instagram and stores them as a new
 * snapshot. Throws when Instagram (or scrape.do) can't be reached.
 */
export async function captureSnapshot(
  userId: string,
  username: string,
  timeoutMs?: number,
): Promise<Snapshot> {
  const profile = await instagramService.getProfile(username, { timeoutMs });

  if (profile.followerCount === undefined) {
    throw new Error(`No follower count in the profile for @${username}.`);
  }

  const { data, error } = await supabaseAdmin
    .from("instagram_snapshots")
    .insert({
      user_id: userId,
      username: normalizeUsername(username),
      followers: profile.followerCount,
      following: profile.followingCount ?? 0,
      posts: profile.postsCount ?? 0,
    })
    .select("followers, following, posts, captured_at")
    .single();

  if (error) throw error;
  return data as Snapshot;
}

/**
 * Followers, following and posts for the dashboard, plus the history behind
 * total growth and the growth chart. Returns null when there's no snapshot
 * yet and a fresh one can't be fetched.
 */
export async function getInstagramGrowth(
  userId: string,
  username: string,
): Promise<InstagramGrowth | null> {
  const handle = normalizeUsername(username);

  // Only this username's rows, so a changed handle starts a fresh history.
  const { data, error } = await supabaseAdmin
    .from("instagram_snapshots")
    .select("followers, following, posts, captured_at")
    .eq("user_id", userId)
    .eq("username", handle)
    .gte("captured_at", new Date(Date.now() - 366 * DAY_MS).toISOString())
    .order("captured_at", { ascending: true });

  if (error) {
    // Usually the table hasn't been created yet (supabase/migrations).
    // Still show today's numbers, just without history.
    console.error(
      `Reading Instagram snapshots failed: ${error.code} ${error.message}`,
    );
    try {
      const p = await instagramService.getProfile(handle, {
        timeoutMs: PAGE_FETCH_TIMEOUT_MS,
      });
      if (p.followerCount === undefined) return null;
      return summarize([
        {
          followers: p.followerCount,
          following: p.followingCount ?? 0,
          posts: p.postsCount ?? 0,
          captured_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      console.error(`Instagram stats fetch for @${handle} failed:`, err);
      return null;
    }
  }

  const rows = (data ?? []) as Snapshot[];
  const latest = rows.at(-1);

  if (!latest) {
    // First visit: nothing to show, so wait for one fetch.
    try {
      rows.push(await captureSnapshot(userId, handle, PAGE_FETCH_TIMEOUT_MS));
    } catch (err) {
      console.error(`Instagram stats fetch for @${handle} failed:`, err);
      return null;
    }
  } else if (Date.now() - Date.parse(latest.captured_at) > STALE_AFTER_MS) {
    // Show what we have now; refresh after the response so the next visit
    // has newer numbers.
    after(() =>
      captureSnapshot(userId, handle).catch((err) =>
        console.error(`Instagram stats refresh for @${handle} failed:`, err),
      ),
    );
  }

  return summarize(rows);
}

/**
 * The two figures in the dashboard header: when tracking began and the
 * latest day's change. Only reads saved snapshots, never Instagram, so it's
 * quick enough for every dashboard page. Cached per request: the header and
 * the stat cards both use it.
 */
export const getSnapshotSummary = cache(
  async (
    userId: string,
    username: string,
  ): Promise<{ trackingSince: string | null; todayGain: number | null }> => {
    const now = Date.now();
    const snapshots = (since: number) =>
      supabaseAdmin
        .from("instagram_snapshots")
        .select("followers, captured_at")
        .eq("user_id", userId)
        .eq("username", normalizeUsername(username))
        .gte("captured_at", new Date(since).toISOString())
        .order("captured_at", { ascending: true });

    const [first, recent] = await Promise.all([
      // Same one-year window as getInstagramGrowth, so the dates agree.
      snapshots(now - 366 * DAY_MS).limit(1),
      snapshots(now - 3 * DAY_MS),
    ]);
    if (first.error || recent.error) {
      console.error(
        "Reading the snapshot summary failed:",
        first.error ?? recent.error,
      );
      return { trackingSince: null, todayGain: null };
    }

    // Compare the latest snapshot with the last one from the day before. If
    // it's over a day old, or that day was missed, there's no "today" to show.
    const rows = recent.data ?? [];
    const latest = rows.at(-1);
    let todayGain: number | null = null;
    if (latest && now - Date.parse(latest.captured_at) < DAY_MS) {
      const today = startOfUtcDay(Date.parse(latest.captured_at));
      const before = rows.findLast((r) => Date.parse(r.captured_at) < today);
      if (before && Date.parse(before.captured_at) >= today - DAY_MS) {
        todayGain = latest.followers - before.followers;
      }
    }

    return { trackingSince: first.data?.[0]?.captured_at ?? null, todayGain };
  },
);

function summarize(rows: Snapshot[]): InstagramGrowth {
  const first = rows[0];
  const latest = rows[rows.length - 1];

  return {
    growthStats: {
      totalGrowth: rows.length >= 2 ? latest.followers - first.followers : null,
      followers: latest.followers,
      following: latest.following,
      posts: latest.posts,
    },
    daily: dailyPoints(rows),
    lastUpdated: latest.captured_at,
    trackingSince: first.captured_at,
  };
}

export function startOfUtcDay(t: number) {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// The last snapshot of each UTC day. Days without one are left out, so the
// chart can show the gap instead of inventing a number.
function dailyPoints(rows: Snapshot[]): DailyPoint[] {
  const byDay = new Map<number, number>();
  for (const r of rows) {
    byDay.set(startOfUtcDay(Date.parse(r.captured_at)), r.followers);
  }
  return Array.from(byDay, ([day, followers]) => ({ day, followers }));
}
