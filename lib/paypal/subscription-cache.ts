import "server-only";

// PayPal's answers for each subscription, kept for a minute so moving
// between dashboard pages doesn't wait on PayPal (about half a second a call)
// every time. In memory, so each server instance has its own copy.
//
// Anything that changes a subscription must call forgetSubscription, so the
// next page load reads the new state from PayPal.

const TTL_MS = 60_000;

const entries = new Map<string, { at: number; value: unknown }>();

export function cachedSubscription<T>(id: string): T | undefined {
  const hit = entries.get(id);
  if (!hit) return undefined;
  if (Date.now() - hit.at > TTL_MS) {
    entries.delete(id);
    return undefined;
  }
  return hit.value as T;
}

export function rememberSubscription(id: string, value: unknown) {
  entries.set(id, { at: Date.now(), value });
}

export function forgetSubscription(id: string) {
  entries.delete(id);
}
