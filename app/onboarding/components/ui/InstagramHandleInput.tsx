"use client";

import { AtSign } from "lucide-react";
import { cleanInstagramUsername, getInstagramUsernameError } from "@/lib/instagramUsername";
import TypedListInput, {
  type AddResult,
  type TypedListInputProps,
} from "./TypedListInput";

/**
 * Checks the typed handle and returns the updated list, or the reason it
 * can't be added. No Instagram lookup: the customer types it exactly.
 */
export function addInstagramHandle(
  values: string[],
  draft: string,
  max: number,
): AddResult {
  const formatError = getInstagramUsernameError(draft);
  if (formatError) return { values: null, error: formatError };

  const value = `@${cleanInstagramUsername(draft).toLowerCase()}`;
  if (values.some((v) => v.toLowerCase() === value)) {
    return { values: null, error: `${value} is already on your list.` };
  }
  if (values.length >= max) {
    return { values: null, error: `You can add up to ${max} accounts.` };
  }
  return { values: [...values, value], error: null };
}

/** Saved as "@username". */
export default function InstagramHandleInput(
  props: Omit<TypedListInputProps, "icon" | "getError" | "addValue">,
) {
  return (
    <TypedListInput
      {...props}
      icon={<AtSign size={16} />}
      getError={getInstagramUsernameError}
      addValue={addInstagramHandle}
    />
  );
}
