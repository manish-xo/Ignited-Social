"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useStepper } from "../components/stepper/StepperContext";

/** Saved as `priorityGoal` when the customer says no goal comes first. */
export const GOALS_MATTER_EQUALLY = "equal";

/**
 * Follows the goals step: of the goals just picked, which one matters most.
 * Only shown when two or more goals were picked (see `skip` in page.tsx).
 */
export default function PriorityGoalStep() {
  const { formData, updateFormData, setStepValid, goNext } = useStepper();
  const goals = (formData.goals as string[]) ?? [];

  const [priority, setPriority] = useState<string>(() => {
    const saved = (formData.priorityGoal as string) ?? "";
    // A goal that was un-ticked on the previous step can't stay the priority.
    return saved === GOALS_MATTER_EQUALLY || goals.includes(saved) ? saved : "";
  });

  useEffect(() => {
    setStepValid(priority.length > 0);
    updateFormData({ priorityGoal: priority });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priority]);

  const isEqual = priority === GOALS_MATTER_EQUALLY;

  // "They matter equally" is the skip: record it and move straight on.
  const skipAsEqual = () => {
    setPriority(GOALS_MATTER_EQUALLY);
    updateFormData({ priorityGoal: GOALS_MATTER_EQUALLY });
    goNext();
  };

  return (
    <div>
      <h1 className="text-center text-4xl font-[700] tracking-tighter text-ink">
        Which goal matters most to you right now?
      </h1>
      <p className="text-md mt-3 text-center text-secondary">
        Pick one if you have a clear priority. You can skip this if they matter
        equally.
      </p>

      <p className="mt-6 text-xs text-secondary">Choose one to continue.</p>
      <div className="mt-2 space-y-2.5">
        {goals.map((goal) => {
          const isSelected = priority === goal;
          return (
            <button
              key={goal}
              type="button"
              onClick={() => setPriority(goal)}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-[500] transition-colors ${
                isSelected
                  ? "border-action bg-action-tint-bg text-ink"
                  : "border-border bg-white text-ink hover:border-action/40"
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                  isSelected ? "border-action" : "border-border"
                }`}
              >
                {isSelected && (
                  <span className="h-2 w-2 rounded-full bg-action" />
                )}
              </span>
              {goal}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={skipAsEqual}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-action hover:underline"
        >
          {isEqual && <Check size={12} />}
          They matter equally
        </button>
      </div>
    </div>
  );
}
