import { ADDRESS_DATA } from "./address-data";

/**
 * Which address fields a country uses, from Google's address data
 * (lib/address-data.ts). The state value saved is `code`: a short code
 * where one exists (US "CA"), otherwise the full name (India).
 */
export interface Region {
  code: string;
  name: string;
  /** Local spelling ("東京都"), for matching lookups that return it. */
  local?: string;
}

export interface AddressFormat {
  /** null: addresses in this country have no state or province. */
  state: {
    label: string;
    required: boolean;
    /** null: no list to pick from, so it's typed. */
    options: Region[] | null;
  } | null;
  /** null: this country has no postcodes. */
  zip: { label: string; required: boolean } | null;
}

// Friendlier names for the labels the data uses.
const ZIP_LABEL: Record<string, string> = {
  GB: "Postcode",
  AU: "Postcode",
  NZ: "Postcode",
};

// Unknown country: ask for both, require neither.
const FALLBACK: AddressFormat = {
  state: { label: "State", required: false, options: null },
  zip: { label: "Postal code", required: false },
};

export function addressFormat(country: string): AddressFormat {
  const raw = ADDRESS_DATA[country];
  if (!raw) return FALLBACK;
  return {
    state: raw.s
      ? {
          label: raw.s[0],
          required: raw.s[1] === 1,
          options:
            raw.s[2]?.map(([code, name, local]) => ({ code, name, local })) ??
            null,
        }
      : null,
    zip: raw.z
      ? { label: ZIP_LABEL[country] ?? raw.z[0], required: raw.z[1] === 1 }
      : null,
  };
}

/**
 * Matches a looked-up state to the saved value: "California" or "CA" gives
 * "CA", "東京都" gives "Tokyo", "Anhui" gives "Anhui Sheng". Anything that
 * doesn't match is kept as it is.
 */
export function regionCode(country: string, value: string): string {
  const v = value.trim().toLowerCase();
  if (!v) return "";
  const options = addressFormat(country).state?.options ?? [];
  const match =
    options.find(
      (r) =>
        r.code.toLowerCase() === v ||
        r.name.toLowerCase() === v ||
        r.local?.toLowerCase() === v,
    ) ??
    // "Anhui" for "Anhui Sheng", "Tokyo Prefecture" for "Tokyo".
    options.find((r) => r.name.toLowerCase().startsWith(`${v} `)) ??
    options.find((r) => v.startsWith(`${r.name.toLowerCase()} `));
  return match?.code ?? value.trim();
}
