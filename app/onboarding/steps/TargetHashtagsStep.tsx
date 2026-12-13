"use client";

import { useEffect, useRef, useState } from "react";
import { useStepper } from "../components/stepper/StepperContext";
import Accordion from "../components/ui/Accordion";
import HashtagInput, { addHashtag } from "../components/ui/HashtagInput";

const MAX_HASHTAGS = 50;

export default function TargetHashtagsStep() {
  const { formData, updateFormData, setStepValid, registerBeforeNext } =
    useStepper();
  const hashtags = (formData.targetHashtags as string[]) ?? [];
  const wantsManagerHelp = (formData.hashtagsNeedHelp as boolean) ?? false;
  // A hashtag typed in the box but not added yet.
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Set once Next has been accepted, so the check below isn't registered
  // again while this step slides out.
  const leaving = useRef(false);

  useEffect(() => {
    // Asking the manager for help stands in for picking hashtags. Next is
    // also available with a hashtag still in the box: pressing it checks
    // that hashtag first (see below).
    setStepValid(
      hashtags.length > 0 || draft.trim().length > 0 || wantsManagerHelp,
    );
    if (leaving.current) return;

    // Checked again before moving on: a hashtag left in the box is added if
    // it is valid, and blocks Next with a message if it isn't.
    registerBeforeNext(() => {
      if (!draft.trim()) return hashtags.length > 0 || wantsManagerHelp;
      const result = addHashtag(hashtags, draft, MAX_HASHTAGS);
      if (result.error !== null) {
        setError(result.error);
        return false;
      }
      leaving.current = true;
      updateFormData({ targetHashtags: result.values });
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hashtags, draft, wantsManagerHelp]);

  return (
    // pb-3: a little extra room above the Back / Next buttons, as on Step 3.
    <div className="pb-3">
      <h1 className="text-center text-4xl font-[700] tracking-tighter text-ink">
        Target Hashtags
      </h1>
      <p className="text-md mt-3 text-center text-secondary">
        Add hashtags connected to your niche and ideal audience.
      </p>

      <div className="mt-6">
        <HashtagInput
          values={hashtags}
          onChange={(v) => updateFormData({ targetHashtags: v })}
          draft={draft}
          onDraftChange={setDraft}
          error={error}
          onErrorChange={setError}
          max={MAX_HASHTAGS}
          placeholder="Type a hashtag, e.g. fitnessmotivation"
        />
      </div>

      <div className="mt-5">
        <Accordion label="How hashtags help our search">
          <p>
            Hashtags give us a place to start. We can find accounts and topics
            your audience is interested in.
          </p>
        </Accordion>
      </div>

      {/* Same look as the manager-help checkbox on the audience step. */}
      <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-snug text-ink">
        <input
          type="checkbox"
          checked={wantsManagerHelp}
          onChange={(e) =>
            updateFormData({ hashtagsNeedHelp: e.target.checked })
          }
          className="mt-px h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-border accent-action"
        />
        I&apos;d like my manager&apos;s help to choose these.
      </label>
    </div>
  );
}
