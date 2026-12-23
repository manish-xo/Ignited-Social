"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { type StepDefinition } from "./components/stepper/StepperShell";
import StepperShell from "./components/stepper/StepperShell";
import { PlaceholderStep } from "./steps/PlaceholderStep";
import InstagramGoalsStep from "./steps/InstagramGoalsStep";
import PriorityGoalStep from "./steps/PriorityGoalStep";
import AudienceStep from "./steps/AudienceStep";
import LocationTargetingStep from "./steps/LocationTargetingStep";
import SimilarAccountsStep from "./steps/SimilarAccountsStep";
import TargetHashtagsStep from "./steps/TargetHashtagsStep";
import TargetGenderStep from "./steps/TargetGenderStep";
import LanguageStep from "./steps/LanguageStep";
import FollowingLimitStep from "./steps/FollowingLimitStep";
import GrowthActivityStep from "./steps/GrowthActivityStep";
import FinalDetailsStep from "./steps/FinalDetailsStep";
import ConnectInstagramStep from "./steps/ConnectInstagramStep";
import HowHeardStep from "./steps/HowHeardStep";
import GrowthNoteStep from "./steps/GrowthNoteStep";
import LaunchCallStep from "./steps/LaunchCallStep";
import RedirectStep from "./steps/RedirectStep";
import Logo from "@/components/Logo/Logo";
import { showErrorToast } from "@/components/custom/Toaster/ErrorToast";
import { createClient } from "@/lib/supabaseClient";

// ── Add your steps here, in order. ──────────────────────────────────────
// Each entry needs a unique `id` (used as the React key) and a
// `Component` — any component that calls useStepper() to read/write
// formData and report its own validity. See InstagramGoalsStep.tsx and
// AudienceStep.tsx for the pattern to copy.
const STEPS: StepDefinition[] = [
  { id: "goals", Component: InstagramGoalsStep },
  // Part of the goals question: which of the picked goals comes first.
  // With a single goal there is nothing to choose between, so it's skipped.
  {
    id: "priority-goal",
    Component: PriorityGoalStep,
    skip: (formData) => ((formData.goals as string[]) ?? []).length < 2,
  },
  { id: "audience", Component: AudienceStep },
  // Steps 3–14: replace these placeholders one at a time as you build
  // each real step component.
  { id: "step-3", Component: SimilarAccountsStep },
  { id: "step-4", Component: TargetHashtagsStep },
  { id: "step-5", Component: LocationTargetingStep },
  { id: "step-6", Component: TargetGenderStep },
  // Optional: the button reads "Skip" until they type a language.
  { id: "language", Component: LanguageStep },
  { id: "step-7", Component: FollowingLimitStep },
  { id: "step-8", Component: GrowthActivityStep },
  { id: "step-9", Component: FinalDetailsStep },
  { id: "step-10", Component: ConnectInstagramStep },
  { id: "step-11", Component: HowHeardStep },
  { id: "step-12", Component: GrowthNoteStep },
  { id: "step-13", Component: LaunchCallStep },
  { id: "step-14", Component: RedirectStep },
];
// ─────────────────────────────────────────────────────────────────────────

const PROGRESS_ENDPOINT = "/api/onboarding/progress";
// Answers typed within a step are saved once typing pauses this long.
const SAVE_DELAY_MS = 1500;
// The Instagram password is never saved, so anyone who left after this
// step is sent back to it.
const CONNECT_STEP_ID = "step-10";

interface SavedProgress {
  step: number;
  formData: Record<string, unknown>;
}

/** Turns what was saved into where to start. */
function resumeFrom(
  answers: Record<string, unknown>,
  stepId: string | null,
): SavedProgress {
  let step = Math.max(
    STEPS.findIndex((s) => s.id === stepId),
    0,
  );
  const connectStep = STEPS.findIndex((s) => s.id === CONNECT_STEP_ID);
  if (step > connectStep && !answers.instagramPassword) step = connectStep;
  return { step, formData: answers };
}

const saveProgress = (
  step: number,
  formData: Record<string, unknown>,
  keepalive = false,
) =>
  fetch(PROGRESS_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers: formData, stepId: STEPS[step]?.id }),
    keepalive,
  }).catch(() => {
    // Offline for a moment: the next change saves again.
  });

export default function OnboardingPage() {
  // Where this customer left off last time (null while loading).
  const [saved, setSaved] = useState<SavedProgress | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(PROGRESS_ENDPOINT, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        if (cancelled) return;
        setSaved(resumeFrom(data?.answers ?? {}, data?.stepId ?? null));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Saving: straight away when the step changes, otherwise once typing
  // pauses, and one last time if the tab is closed in between.
  const latest = useRef<SavedProgress | null>(null);
  const lastSavedStep = useRef<number | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const handleProgress = useCallback(
    (step: number, formData: Record<string, unknown>) => {
      latest.current = { step, formData };
      window.clearTimeout(timer.current);
      const save = () => {
        timer.current = undefined;
        lastSavedStep.current = step;
        void saveProgress(step, formData);
      };
      if (step !== lastSavedStep.current) save();
      else timer.current = window.setTimeout(save, SAVE_DELAY_MS);
    },
    [],
  );

  useEffect(() => {
    const flush = () => {
      if (timer.current === undefined || !latest.current) return;
      window.clearTimeout(timer.current);
      timer.current = undefined;
      void saveProgress(latest.current.step, latest.current.formData, true);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const handleComplete = async (formData: Record<string, unknown>) => {
    // Marks onboarding finished on the account — proxy.ts then keeps
    // /onboarding closed and opens the dashboard.
    try {
      const { data } = await axios.post("/api/onboarding/complete", formData);
      // The login session still says this account needs setting up: renew it
      // so the dashboard sees it's done (best effort; it renews on its own).
      await createClient()
        .auth.refreshSession()
        .catch(() => {});
      // A full page load, not router.replace: logging in tried /dashboard first
      // and was sent here, and the router remembers that and stays put.
      // replace: Back from the dashboard shouldn't reopen the finished wizard.
      window.location.replace(data.next ?? "/dashboard");
    } catch (err) {
      console.error("Failed to complete onboarding:", err);
      // The dashboard stays locked until this succeeds, so let them retry.
      showErrorToast({
        title: "Couldn't finish onboarding",
        description: "Please check your connection and try again.",
      });
    }
  };

  if (!saved) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <span
          aria-label="Loading"
          className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-action"
        />
      </div>
    );
  }

  return (
    <StepperShell
      steps={STEPS}
      onComplete={handleComplete}
      initialStep={saved.step}
      initialFormData={saved.formData}
      onProgress={handleProgress}
      logo={
        <div className="flex items-center gap-2 font-heading text-lg font-bold text-ink">
          <Logo
            className=""
            mainLogoTxt="#faf9f6"
            outerTxt="#221f1b"
            circleStroke="#faf9f6"
          />
        </div>
      }
    />
  );
}
