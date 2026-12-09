"use client";

import { useEffect } from "react";
import { useStepper } from "../components/stepper/StepperContext";
import Accordion from "../components/ui/Accordion";
import InstagramSearchInput from "../components/ui/InstagramSearchInput";

export default function TargetHashtagsStep() {
  const { formData, updateFormData, setStepValid } = useStepper();
  const hashtags = (formData.targetHashtags as string[]) ?? [];
  const wantsManagerHelp = (formData.hashtagsNeedHelp as boolean) ?? false;

  useEffect(() => {
    // Asking the manager for help stands in for picking hashtags.
    setStepValid(hashtags.length > 0 || wantsManagerHelp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hashtags, wantsManagerHelp]);

  return (
    <div>
      <h1 className="text-center text-4xl font-[700] tracking-tighter text-ink">
        Target Hashtags
      </h1>
      <p className="text-md mt-3 text-center text-secondary">
        Add hashtags connected to your niche and ideal audience.
      </p>

      <div className="mt-6">
        <InstagramSearchInput
          type="hashtag"
          values={hashtags}
          onChange={(v) => updateFormData({ targetHashtags: v })}
          max={50}
          placeholder="Search hashtags, e.g. fitnessmotivation"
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

      <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-xs text-secondary">
        <input
          type="checkbox"
          checked={wantsManagerHelp}
          onChange={(e) =>
            updateFormData({ hashtagsNeedHelp: e.target.checked })
          }
          className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-action"
        />
        I&apos;d like my manager&apos;s help to choose these.
      </label>
    </div>
  );
}
