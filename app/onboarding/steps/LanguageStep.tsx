"use client";

import { useEffect, useState } from "react";
import { useStepper } from "../components/stepper/StepperContext";
import LanguageSelectInput from "../components/ui/LanguageSelectInput";

const MAX_LANGUAGES = 10;

// Optional step: they can leave it empty and carry on. The right-hand button
// reads "Skip" while nothing is picked and "Next" once a language is, so it
// always says what pressing it will do.
export default function LanguageStep() {
  const { formData, updateFormData, setStepValid, setNextLabel } =
    useStepper();
  const [languages, setLanguages] = useState<string[]>(() => {
    const saved = formData.targetLanguages;
    return Array.isArray(saved) ? (saved as string[]) : [];
  });
  const hasAnswer = languages.length > 0;

  useEffect(() => {
    // Always passable: this step is optional.
    setStepValid(true);
    updateFormData({ targetLanguages: languages });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [languages]);

  useEffect(() => {
    setNextLabel(hasAnswer ? null : "Skip");
    return () => setNextLabel(null);
  }, [hasAnswer, setNextLabel]);

  return (
    // pb-3: a little extra room above the Back / Next buttons, as on Step 3.
    <div className="pb-3">
      <h1 className="text-balance text-center text-3xl font-[700] leading-[1.05] tracking-tighter text-ink sm:text-4xl">
        Which language should we focus on?
      </h1>
      <p className="mx-auto mt-3 max-w-md text-balance text-center text-sm leading-relaxed text-secondary sm:text-base">
        Tell us the languages your ideal followers speak and we&apos;ll
        focus on accounts that use them.
      </p>

      <div className="mt-8">
        {/* "Optional" sits with the field it applies to. */}
        <div className="mb-2 flex items-center justify-between gap-3">
          <label
            htmlFor="target-languages"
            className="text-sm font-semibold text-ink"
          >
            Languages
          </label>
          <span className="rounded-full bg-[#f6f4ee] px-2.5 py-0.5 text-xs font-medium text-secondary">
            Optional
          </span>
        </div>
        <LanguageSelectInput
          values={languages}
          onChange={setLanguages}
          max={MAX_LANGUAGES}
          placeholder="Search languages, e.g. English, Spanish"
        />
        <p className="mt-2 text-xs text-muted">
          Pick as many as you like, or skip if language doesn&apos;t matter.
        </p>
      </div>
    </div>
  );
}
