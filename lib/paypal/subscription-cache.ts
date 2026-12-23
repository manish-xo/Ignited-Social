import "server-only";

// PayPal's answers for each subscription, kept for a minute so moving
// between dashboard pages doesn't wait on PayPal (about half a second a call)
// every time. In memory, so each server instance has its own copy.
//
// An answer only counts for the version of our row it was read for. Webhooks,
// cancelling, paying and refunding all change the row, so the next page load
// reads PayPal again, whichever instance it lands on.

const TTL_MS = 60_000;

const entries = new Map<
  string,
  { at: number; version: string; value: unknown }
>();

export function cachedSubscription<T>(
  id: string,
  version: string,
): T | undefined {
  const hit = entries.get(id);
  if (!hit) return undefined;
  if (hit.version !== version || Date.now() - hit.at > TTL_MS) {
    entries.delete(id);
    return undefined;
  }
  return hit.value as T;
}

export function rememberSubscription(
  id: string,
  version: string,
  value: unknown,
) {
  entries.set(id, { at: Date.now(), version, value });
}
