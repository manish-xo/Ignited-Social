"use client";

import { useEffect } from "react";
import StepperShell from "@/app/onboarding/components/stepper/StepperShell";
import { useStepper } from "@/app/onboarding/components/stepper/StepperContext";
import { LaunchCallBooking } from "@/app/onboarding/steps/LaunchCallStep";
import Logo from "@/components/Logo/Logo";

// Preview of onboarding's "Book your launch call" step, so it can be checked
// without going through every step. Nothing here saves to the account:
// "Continue" and "I'll do it later" just stay on this page. Bookings made
// here are real Cal.com bookings, so cancel test ones in Cal.com.

function PreviewStep() {
  const { setHideNav } = useStepper();
  useEffect(() => {
    setHideNav(true);
  }, [setHideNav]);
  return <LaunchCallBooking />;
}

const STEPS = [{ id: "launch-call", Component: PreviewStep }];

export default function LaunchCallPreviewPage() {
  return (
    <StepperShell
      steps={STEPS}
      onComplete={() => {}}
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
