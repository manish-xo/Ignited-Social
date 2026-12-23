const PAYPAL_API_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

/** PayPal normally answers within a second or two; don't hang on a stuck call. */
const TIMEOUT_MS = 10_000;

/** PayPal answered, but with an error. */
export class PayPalApiError extends Error {
  readonly status: number;
  /** PayPal's specific reason, e.g. SUBSCRIPTION_STATUS_INVALID. */
  readonly issue: string | null;

  constructor(status: number, body: string) {
    // The body includes the debug_id PayPal support asks for.
    super(`PayPal API error (${status}): ${body}`);
    this.name = "PayPalApiError";
    this.status = status;
    this.issue = readIssue(body);
  }
}

function readIssue(body: string): string | null {
  try {
    const error = JSON.parse(body);
    return error.details?.[0]?.issue ?? error.name ?? null;
  } catch {
    return null; // not JSON, e.g. an HTML error page
  }
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }

  // The client ID is public (the browser SDK needs it too), so fall back to
  // the NEXT_PUBLIC_ one if a server-only copy isn't set.
  const clientId =
    process.env.PAYPAL_CLIENT_ID ?? process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing PayPal credentials — set NEXT_PUBLIC_PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET",
    );
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const res = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`PayPal auth failed (${res.status}): ${await res.text()}`);
  }

  const data = await res.json();
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000, // refresh a minute early
  };
  return cachedToken.value;
}

/**
 * Gets an access token ahead of time (it takes over a second), so the first
 * PayPal call on the Billing page doesn't wait for one. Never throws.
 */
export function warmPayPal() {
  return getAccessToken().then(
    () => undefined,
    (err) => console.error("Warming the PayPal token failed:", err),
  );
}

export async function paypalFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${PAYPAL_API_BASE}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    throw new PayPalApiError(res.status, await res.text());
  }

  // Some PayPal endpoints (e.g. cancel) answer without a body.
  const body = await res.text();
  return body ? JSON.parse(body) : null;
}
