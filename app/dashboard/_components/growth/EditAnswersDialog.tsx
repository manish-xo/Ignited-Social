"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type RefObject,
} from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Dialog } from "radix-ui";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { cn } from "@/lib/utils";
import {
  StepperContext,
  type BeforeNextHook,
  type StepperContextValue,
} from "../../../onboarding/components/stepper/StepperContext";
import AudienceStep from "../../../onboarding/steps/AudienceStep";
import FinalDetailsStep from "../../../onboarding/steps/FinalDetailsStep";
import FollowingLimitStep from "../../../onboarding/steps/FollowingLimitStep";
import GrowthActivityStep from "../../../onboarding/steps/GrowthActivityStep";
import InstagramGoalsStep from "../../../onboarding/steps/InstagramGoalsStep";
import LanguageStep from "../../../onboarding/steps/LanguageStep";
import LocationTargetingStep from "../../../onboarding/steps/LocationTargetingStep";
import PriorityGoalStep, {
  GOALS_MATTER_EQUALLY,
} from "../../../onboarding/steps/PriorityGoalStep";
import SimilarAccountsStep from "../../../onboarding/steps/SimilarAccountsStep";
import TargetGenderStep from "../../../onboarding/steps/TargetGenderStep";
import TargetHashtagsStep from "../../../onboarding/steps/TargetHashtagsStep";
import { updateAnswers } from "../../(app)/actions";

type Answers = Record<string, unknown>;

interface Section {
  id: string;
  label: string;
  /** The same component the onboarding wizard shows. */
  Component: ComponentType;
  /** The answers it sets; the first few decide whether it has changed. */
  keys: string[];
  /** Saved along with `keys`, but not a change on its own. */
  extraKeys?: string[];
  /** Shown when they try to leave it half-filled. */
  missing: string;
}

const SECTIONS: Section[] = [
  {
    id: "goals",
    label: "Goals",
    Component: InstagramGoalsStep,
    keys: ["goals"],
    missing: "Pick at least one goal.",
  },
  {
    id: "priority",
    label: "Top priority",
    Component: PriorityGoalStep,
    keys: ["priorityGoal"],
    missing: "Pick the goal that matters most.",
  },
  {
    id: "audience",
    label: "Audience & niche",
    Component: AudienceStep,
    keys: ["niche", "targetAudience", "audienceNeedsHelp"],
    missing: "Pick a niche and describe your audience, or ask for help.",
  },
  {
    id: "accounts",
    label: "Similar accounts",
    Component: SimilarAccountsStep,
    keys: ["similarAccounts", "accountsNeedHelp"],
    missing: "Add at least one account, or ask for help.",
  },
  {
    id: "hashtags",
    label: "Hashtags",
    Component: TargetHashtagsStep,
    keys: ["targetHashtags", "hashtagsNeedHelp"],
    missing: "Add at least one hashtag, or ask for help.",
  },
  {
    id: "locations",
    label: "Locations",
    Component: LocationTargetingStep,
    keys: ["locations", "locationScope"],
    missing: "Add at least one location.",
  },
  {
    id: "gender",
    label: "Target gender",
    Component: TargetGenderStep,
    keys: ["targetGender"],
    missing: "Pick a target gender.",
  },
  {
    id: "languages",
    label: "Languages",
    Component: LanguageStep,
    keys: ["targetLanguages"],
    missing: "",
  },
  {
    id: "limit",
    label: "Following limit",
    Component: FollowingLimitStep,
    keys: ["followingLimit"],
    missing: "Pick a following limit.",
  },
  {
    id: "activity",
    label: "Past growth",
    Component: GrowthActivityStep,
    keys: ["previousGrowthActivity"],
    missing: "Pick the answer that fits best.",
  },
  {
    id: "details",
    label: "Phone & notes",
    Component: FinalDetailsStep,
    keys: ["phoneNumber", "phone", "additionalDetails"],
    extraKeys: ["phoneCountry"],
    missing: "Enter a valid phone number.",
  },
];

// The wizard fills these in by itself when there's no answer yet. Starting
// from the same values means just opening a section isn't counted as a change.
const DEFAULTS: Answers = {
  locationScope: "local-plus-national",
  followingLimit: "6000",
};

/** Empty text, empty lists, unticked boxes and "never answered" all match. */
const normal = (v: unknown) =>
  v === undefined ||
  v === null ||
  v === "" ||
  v === false ||
  (Array.isArray(v) && v.length === 0)
    ? ""
    : JSON.stringify(v);

const hasChanged = (section: Section, from: Answers, to: Answers) =>
  section.keys.some((key) => normal(from[key]) !== normal(to[key]));

const goalsIn = (answers: Answers) => (answers.goals as string[]) ?? [];

/** Two or more goals, and the saved priority isn't one of them any more. */
const needsPriority = (answers: Answers) =>
  goalsIn(answers).length > 1 &&
  answers.priorityGoal !== GOALS_MATTER_EQUALLY &&
  !goalsIn(answers).includes(answers.priorityGoal as string);

const button =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60";

/**
 * Change the onboarding answers from the dashboard. Every section can be
 * opened directly and reuses its onboarding step, so the options and checks
 * are always the same in both places.
 */
export default function EditAnswersDialog({
  answers,
  manager,
  returnFocusTo,
  onClose,
}: {
  answers: Answers;
  manager: string;
  /** Gets keyboard focus back when the dialog closes */
  returnFocusTo: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const [initial] = useState<Answers>(() => ({ ...DEFAULTS, ...answers }));
  const [draft, setDraft] = useState(initial);
  // The newest answers, readable right after a step has changed them.
  const draftRef = useRef(initial);

  const [sectionId, setSectionId] = useState(SECTIONS[0].id);
  // Bumped to start the open step afresh after a failed save.
  const [attempt, setAttempt] = useState(0);
  const validRef = useRef(false);
  const hookRef = useRef<BeforeNextHook | null>(null);
  // Whether they've seen the priority question since last changing goals. The
  // goals step fills in a priority by itself when only one goal is ticked.
  const prioritySeenRef = useRef(false);

  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const visible = SECTIONS.filter(
    (s) => s.id !== "priority" || goalsIn(draft).length > 1,
  );
  const section = SECTIONS.find((s) => s.id === sectionId) ?? SECTIONS[0];
  const dirty = SECTIONS.some((s) => hasChanged(s, initial, draft));

  // The niche, language and location lists open outside the dialog's own
  // element, where its scroll lock blocks the wheel and touch. Let those through.
  useEffect(() => {
    const letListsScroll = (e: Event) => {
      const target = e.target as Element | null;
      if (target?.closest?.("[data-radix-popper-content-wrapper]")) {
        e.stopPropagation();
      }
    };
    const { body } = document;
    body.addEventListener("wheel", letListsScroll, { passive: true });
    body.addEventListener("touchmove", letListsScroll, { passive: true });
    return () => {
      body.removeEventListener("wheel", letListsScroll);
      body.removeEventListener("touchmove", letListsScroll);
    };
  }, []);

  const updateFormData = useCallback((patch: Answers) => {
    const before = draftRef.current;
    const differs = (key: string) => normal(patch[key]) !== normal(before[key]);
    // Steps also report their answers when they open; that isn't an edit, so
    // a message on screen stays.
    if (Object.keys(patch).some(differs)) setMessage(null);
    if ("goals" in patch && differs("goals")) prioritySeenRef.current = false;
    draftRef.current = { ...before, ...patch };
    setDraft(draftRef.current);
  }, []);
  const setStepValid = useCallback((valid: boolean) => {
    validRef.current = valid;
  }, []);
  const registerBeforeNext = useCallback((hook: BeforeNextHook | null) => {
    hookRef.current = hook;
  }, []);

  const show = (id: string) => {
    validRef.current = false;
    hookRef.current = null;
    if (id === "priority") prioritySeenRef.current = true;
    setSectionId(id);
    setAttempt((n) => n + 1);
    bodyRef.current?.scrollTo({ top: 0 });
  };

  /** Whether the open section can be left. Says why when it can't. */
  const sectionReady = async () => {
    if (!validRef.current) {
      // Something that was never answered doesn't have to be answered now.
      if (!hasChanged(section, initial, draftRef.current)) return true;
      setMessage(section.missing);
      return false;
    }
    // Adds a handle or hashtag still in the box, or shows what's wrong with it.
    return hookRef.current ? await hookRef.current() : true;
  };

  const goTo = async (id: string) => {
    if (id === sectionId || saving) return;
    if (!(await sectionReady())) return;
    setMessage(null);
    show(id);
  };

  const save = async () => {
    if (saving || !(await sectionReady())) return;
    const latest = draftRef.current;
    const changed = SECTIONS.filter((s) => hasChanged(s, initial, latest));
    if (changed.length === 0) return onClose();

    const priorityMoved =
      goalsIn(latest).length > 1 &&
      !prioritySeenRef.current &&
      latest.priorityGoal !== initial.priorityGoal;
    if (
      changed.some((s) => s.id === "goals") &&
      (needsPriority(latest) || priorityMoved)
    ) {
      show("priority");
      setMessage("Your goals changed. Pick the one that matters most.");
      return;
    }

    const patch: Answers = {};
    for (const s of changed) {
      for (const key of [...s.keys, ...(s.extraKeys ?? [])]) {
        // An empty phone number is never sent: it would wipe the saved one.
        if (key === "phone" && !latest.phone) continue;
        if (latest[key] !== undefined) patch[key] = latest[key];
      }
    }

    setSaving(true);
    setMessage(null);
    const result = await updateAnswers(patch).catch(() => ({ ok: false }));
    setSaving(false);
    if (!result.ok) {
      show(sectionId);
      setMessage("Your changes weren't saved. Please try again.");
      return;
    }
    showSuccessToast({
      title: "Changes saved",
      description: "Your targeting is up to date.",
    });
    onClose();
  };

  // "Next" walks through the sections; the last one saves.
  const at = visible.findIndex((s) => s.id === sectionId);
  const next = at >= 0 ? visible[at + 1] : undefined;
  const goNext = async () => {
    if (!next) return save();
    await goTo(next.id);
    requestAnimationFrame(() =>
      document
        .querySelector('nav[aria-label="Your answers"] [aria-current="step"]')
        ?.scrollIntoView({ block: "nearest", inline: "center" }),
    );
  };

  const requestClose = () => {
    if (saving) return;
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  // What the onboarding steps expect from the wizard around them.
  const stepper = useMemo<StepperContextValue>(
    () => ({
      currentStep: 0,
      totalSteps: 1,
      direction: "forward",
      isFirstStep: true,
      isLastStep: true,
      isCurrentStepValid: true,
      formData: draft,
      updateFormData,
      setStepValid,
      registerBeforeNext,
      goNext: () => {},
      goBack: () => {},
      setNextLabel: () => {},
      setHideNav: () => {},
      nextLabel: null,
      hideNav: true,
      isAdvancing: false,
    }),
    [draft, updateFormData, setStepValid, registerBeforeNext],
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && requestClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 motion-safe:animate-in motion-safe:fade-in" />
        <Dialog.Content
          data-lenis-prevent
          // Start on the section list, not on Save in the corner.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement)
              .querySelector<HTMLElement>('nav [aria-current="step"]')
              ?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocusTo.current?.focus();
          }}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white text-ink outline-none motion-safe:animate-in motion-safe:fade-in sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(720px,calc(100dvh-48px))] sm:w-[min(860px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:shadow-[0_30px_80px_-20px_rgb(34_31_27/0.45)]"
        >
          <header className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
            <div>
              <Dialog.Title className="text-xl font-bold leading-tight tracking-[-0.03em]">
                Edit your answers
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-secondary">
                {manager} works from these. Change any you like, then save.
              </Dialog.Description>
            </div>
            {/* Save from any section, without stepping through the rest. */}
            <button
              type="button"
              onClick={save}
              disabled={saving || confirmClose}
              className={cn(
                button,
                "shrink-0 bg-action-tint-bg text-action-active hover:bg-action-tint",
              )}
            >
              {saving && (
                <Loader2 size={16} className="animate-spin" aria-hidden />
              )}
              {saving ? "Saving…" : "Save"}
            </button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <nav
              aria-label="Your answers"
              className="flex shrink-0 gap-1 overflow-x-auto border-b border-hairline px-4 py-2.5 [scrollbar-width:none] md:w-[208px] md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:py-4 [&::-webkit-scrollbar]:hidden"
            >
              {visible.map((s) => {
                const current = s.id === sectionId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-current={current ? "step" : undefined}
                    onClick={(e) => {
                      e.currentTarget.scrollIntoView({
                        block: "nearest",
                        inline: "center",
                      });
                      void goTo(s.id);
                    }}
                    className={cn(
                      "flex min-h-10 shrink-0 cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 text-left text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action",
                      current
                        ? "bg-action-tint-bg font-semibold text-action-active"
                        : "text-secondary hover:bg-subtle-bg hover:text-ink",
                    )}
                  >
                    {s.label}
                    {hasChanged(s, initial, draft) && (
                      <span className="size-1.5 rounded-full bg-action">
                        <span className="sr-only">Changed</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* The steps have big centred titles for a full page; calmer here. */}
            <div
              ref={bodyRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8 [&_h1+p]:mx-0! [&_h1+p]:mt-1.5! [&_h1+p]:max-w-none! [&_h1+p]:text-left! [&_h1+p]:text-sm! [&_h1]:text-left! [&_h1]:text-[22px]! [&_h1]:leading-tight! [&_h1]:tracking-[-0.03em]!"
            >
              <StepperContext.Provider value={stepper}>
                <section.Component key={`${section.id}-${attempt}`} />
              </StepperContext.Provider>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 border-t border-hairline px-5 py-3.5 sm:px-6">
            <p
              role="status"
              className={cn(
                "min-w-0 text-sm font-medium sm:mr-auto",
                confirmClose ? "text-ink" : "text-danger-ink",
                !confirmClose && !message && "sr-only",
                "max-sm:basis-full",
              )}
            >
              {confirmClose ? "Close without saving your changes?" : message}
            </p>
            {confirmClose ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    button,
                    "border border-border-strong hover:bg-subtle-bg",
                  )}
                >
                  Discard changes
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirmClose(false)}
                  className={cn(
                    button,
                    "bg-action text-white hover:bg-action-hover",
                  )}
                >
                  Keep editing
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={saving}
                  className={cn(
                    button,
                    "border border-border-strong hover:bg-subtle-bg",
                  )}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void goNext()}
                  disabled={saving}
                  className={cn(
                    button,
                    "bg-action text-white hover:bg-action-hover",
                  )}
                >
                  {next ? (
                    <>
                      Next
                      <ArrowRight size={16} aria-hidden />
                    </>
                  ) : (
                    "Save changes"
                  )}
                </button>
              </div>
            )}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
