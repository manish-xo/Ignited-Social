"use client";

import { useEffect, useRef, useState } from "react";
import { useStepper } from "../components/stepper/StepperContext";
import Accordion from "../components/ui/Accordion";
import InstagramHandleInput, {
  addInstagramHandle,
} from "../components/ui/InstagramHandleInput";

const MAX_ACCOUNTS = 50;

export default function SimilarAccountsStep() {
  const { formData, updateFormData, setStepValid, registerBeforeNext } =
    useStepper();
  const accounts = (formData.similarAccounts as string[]) ?? [];
  const wantsManagerHelp = (formData.accountsNeedHelp as boolean) ?? false;
  // A handle typed in the box but not added yet.
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Set once Next has been accepted, so the check below isn't registered
  // again while this step slides out.
  const leaving = useRef(false);

  useEffect(() => {
    // Next is also available with a handle still in the box: pressing it
    // checks that handle first (see below).
    // Asking the manager for help stands in for adding accounts.
    setStepValid(
      accounts.length > 0 || draft.trim().length > 0 || wantsManagerHelp,
    );
    if (leaving.current) return;

    // Checked again before moving on: a handle left in the box is added if
    // it is valid, and blocks Next with a message if it isn't.
    registerBeforeNext(() => {
      if (!draft.trim()) return accounts.length > 0 || wantsManagerHelp;
      const result = addInstagramHandle(accounts, draft, MAX_ACCOUNTS);
      if (result.error !== null) {
        setError(result.error);
        return false;
      }
      leaving.current = true;
      updateFormData({ similarAccounts: result.values });
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accounts, draft, wantsManagerHelp]);

  return (
    // pb-3: a little extra room above the Back / Next buttons, as on Step 3.
    <div className="pb-3">
      <h1 className="text-center text-4xl font-[700] tracking-tighter text-ink">
        Similar Accounts
      </h1>
      <p className="text-md mt-3 text-center text-secondary">
        Add Instagram handles whose audiences reflect similar interests to your
        target market.
      </p>

      <div className="mt-6">
        <InstagramHandleInput
          values={accounts}
          onChange={(v) => updateFormData({ similarAccounts: v })}
          draft={draft}
          onDraftChange={setDraft}
          error={error}
          onErrorChange={setError}
          max={MAX_ACCOUNTS}
          placeholder="Type a username, e.g. fitnesscreator"
        />
      </div>

      <div className="mt-5">
        <Accordion label="Tips for choosing the best accounts">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              Pick accounts your ideal follower already follows — not just your
              competitors.
            </li>
            <li>
              Mix a couple of larger accounts with a few smaller, niche-specific
              ones.
            </li>
            <li>
              Skip accounts that look inactive or have a mostly bot-heavy
              following.
            </li>
          </ul>
        </Accordion>
      </div>

      {/* Same look as the manager-help checkbox on the audience step. */}
      <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-snug text-ink">
        <input
          type="checkbox"
          checked={wantsManagerHelp}
          onChange={(e) =>
            updateFormData({ accountsNeedHelp: e.target.checked })
          }
          className="mt-px h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-border accent-action"
        />
        I&apos;d like my manager&apos;s help to choose these.
      </label>
    </div>
  );
}
