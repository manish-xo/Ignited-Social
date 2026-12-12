"use client";

import { Hash } from "lucide-react";
import { cleanInstagramHashtag, getInstagramHashtagError } from "@/lib/instagramHashtag";
import TypedListInput, {
  type AddResult,
  type TypedListInputProps,
} from "./TypedListInput";

/**
 * Checks the typed hashtag and returns the updated list, or the reason it
 * can't be added. No Instagram lookup: the customer types it exactly.
 */
export function addHashtag(
  values: string[],
  draft: string,
  max: number,
): AddResult {
  const formatError = getInstagramHashtagError(draft);
  if (formatError) return { values: null, error: formatError };

  const value = `#${cleanInstagramHashtag(draft).toLowerCase()}`;
  if (values.some((v) => v.toLowerCase() === value)) {
    return { values: null, error: `${value} is already on your list.` };
  }
  if (values.length >= max) {
    return { values: null, error: `You can add up to ${max} hashtags.` };
  }
  return { values: [...values, value], error: null };
}

/** Saved as "#tag". */
export default function HashtagInput(
  props: Omit<TypedListInputProps, "icon" | "getError" | "addValue">,
) {
  return (
    <TypedListInput
      {...props}
      icon={<Hash size={16} />}
      getError={getInstagramHashtagError}
      addValue={addHashtag}
    />
  );
}
