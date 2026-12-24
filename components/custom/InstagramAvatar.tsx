"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";

interface InstagramAvatarProps {
  src?: string | null;
  username: string;
  size?: number;
  className?: string;
  /** Classes for the letter shown when there's no picture. */
  fallbackClassName?: string;
}

// Instagram's links go through our proxy route; our own stored copies
// (Supabase Storage) load directly.
function getProxiedImageUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.includes("/storage/v1/object/public/")) return rawUrl;
  return `/api/instagram/image?url=${encodeURIComponent(rawUrl)}`;
}

// Fresh links found this visit, so a page change doesn't look them up again.
const found = new Map<string, string>();

// Instagram CDN links expire after a few days, so a picture saved at signup
// can 404 later. Look the account up again for a fresh link.
// Two avatars of the same account on one page share a single lookup.
const lookups = new Map<string, Promise<string | null>>();

function fetchFreshPicture(username: string): Promise<string | null> {
  const key = username.toLowerCase();
  const known = found.get(key);
  if (known) return Promise.resolve(known);
  const pending = lookups.get(key);
  if (pending) return pending;
  const lookup = lookUpPicture(username)
    .then((url) => {
      if (url) found.set(key, url);
      return url;
    })
    .finally(() => lookups.delete(key));
  lookups.set(key, lookup);
  return lookup;
}

async function lookUpPicture(username: string): Promise<string | null> {
  try {
    const { data } = await axios.get("/api/instagram/search", {
      params: { type: "account", q: username },
    });
    const match = (
      data.data as { username: string; profilePicUrl: string }[]
    )?.find((a) => a.username.toLowerCase() === username.toLowerCase());
    return match?.profilePicUrl ?? null;
  } catch {
    return null;
  }
}

export default function InstagramAvatar({
  src,
  username,
  size = 36,
  className = "",
  fallbackClassName = "bg-subtle-bg text-xs font-semibold text-muted",
}: InstagramAvatarProps) {
  const handle = username.replace(/^@/, "");
  const [current, setCurrent] = useState(src ?? null);
  const [refreshed, setRefreshed] = useState(false);
  const [failed, setFailed] = useState(false);

  // A new src (e.g. once the profile finishes loading) gets a fresh attempt.
  useEffect(() => {
    setCurrent(src ?? null);
    setRefreshed(false);
    setFailed(false);
  }, [src]);

  // No saved picture at all: signup only stores one when the handle was
  // picked from the suggestions, not when it was typed in full. Look the
  // account up once so the real picture still shows instead of a letter.
  useEffect(() => {
    if (src || !handle || handle === "?") return;
    let cancelled = false;
    fetchFreshPicture(handle).then((fresh) => {
      if (cancelled || !fresh) return;
      setRefreshed(true); // this lookup counts as the one retry
      setCurrent(fresh);
    });
    return () => {
      cancelled = true;
    };
  }, [src, handle]);

  const handleError = async () => {
    if (!refreshed && handle) {
      setRefreshed(true);
      const fresh = await fetchFreshPicture(handle);
      if (fresh && fresh !== current) return setCurrent(fresh);
    }
    setFailed(true);
  };

  const proxiedSrc = getProxiedImageUrl(current);
  const showImage = proxiedSrc && !failed;

  return showImage ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={proxiedSrc}
      alt={handle}
      onError={handleError}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  ) : (
    <div
      style={{ width: size, height: size }}
      className={`flex shrink-0 items-center justify-center rounded-full ${fallbackClassName} ${className}`}
    >
      {handle[0]?.toUpperCase() ?? "?"}
    </div>
  );
}
