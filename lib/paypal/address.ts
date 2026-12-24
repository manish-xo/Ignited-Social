/** The address part of a PayPal subscription's `subscriber`. */
export interface PayPalSubscriber {
  email_address?: string;
  name?: { given_name?: string; surname?: string };
  shipping_address?: {
    name?: { full_name?: string };
    address?: {
      address_line_1?: string;
      address_line_2?: string;
      admin_area_2?: string; // city
      admin_area_1?: string; // state / province
      postal_code?: string;
      country_code?: string;
    };
  };
}

/**
 * The address the customer gave in the PayPal checkout, as columns for
 * `paypal_subscriptions`. Empty fields come back as null.
 */
export function paypalAddress(subscriber?: PayPalSubscriber) {
  const a = subscriber?.shipping_address?.address;
  const clean = (v?: string) => v?.trim() || null;
  return {
    address_line1: clean(a?.address_line_1),
    address_line2: clean(a?.address_line_2),
    city: clean(a?.admin_area_2),
    state: clean(a?.admin_area_1),
    postal_code: clean(a?.postal_code)?.toUpperCase() ?? null,
    country: clean(a?.country_code)?.toUpperCase() ?? null,
  };
}

/** The name on the PayPal account or card. */
export function paypalName(subscriber?: PayPalSubscriber) {
  const n = subscriber?.name;
  return (
    [n?.given_name, n?.surname].filter(Boolean).join(" ").trim() ||
    subscriber?.shipping_address?.name?.full_name?.trim() ||
    null
  );
}
