"use client";

import { useEffect, useState } from "react";
import { useStepper } from "../components/stepper/StepperContext";

/** Saved as `priorityGoal` when the customer says no goal comes first. */
export const GOALS_MATTER_EQUALLY = "equal";

/**
 * Follows the goals step: of the goals just picked, which one matters most.
 * Only shown when two or more goals were picked (see `skip` in page.tsx).
 */
export default function PriorityGoalStep() {
  const { formData, updateFormData, setStepValid } = useStepper();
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

  // "They matter equally" sits in the list as the last option.
  const options = [
    ...goals.map((goal) => ({ value: goal, label: goal })),
    { value: GOALS_MATTER_EQUALLY, label: "They matter equally" },
  ];

  return (
    <div>
      <h1 className="text-center text-4xl font-[700] tracking-tighter text-ink">
        Which goal matters most to you right now?
      </h1>
      <p className="text-md mt-3 text-center text-secondary">
        Pick one if you have a clear priority, or tell us they matter equally.
      </p>

      <p className="mt-6 text-xs text-secondary">Choose one to continue.</p>
      <div className="mt-2 space-y-2.5">
        {options.map(({ value, label }) => {
          const isSelected = priority === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setPriority(value)}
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
              {label}
            </button>
          );
        })}
      </div>

    </div>
  );
}
