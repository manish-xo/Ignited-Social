"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, PenLine } from "lucide-react";
import { Popover } from "radix-ui";
import { useStepper } from "../components/stepper/StepperContext";

// The same niches as the case studies page (app/case-studies/data.ts), in
// the same A–Z order as its sidebar. Copied rather than imported: that data
// file is very large and would bloat this page. If a case study adds a new
// niche, add it here too.
const NICHE_OPTIONS = [
  "Art",
  "Authors",
  "Business",
  "Content creators",
  "Design",
  "Events",
  "Fashion",
  "Film & acting",
  "Fitness",
  "Food & drink",
  "Hair & beauty",
  "Healthcare",
  "Home & building",
  "Music & DJs",
  "Photography",
  "Products",
  "Real estate",
  "Skincare",
  "Spirituality & faith",
  "Sports coaching",
  "Tattoo",
  "Therapy",
  "Travel",
  "Wellness",
  "Yoga",
  "Other",
];

// The example under "Who would you like to reach?", matched to the niche
// they picked so it reads like their own answer. Every niche in
// NICHE_OPTIONS needs one; DEFAULT_EXAMPLE shows before a niche is picked.
const DEFAULT_EXAMPLE =
  "I photograph weddings in Denver and want to reach couples getting married here.";

const NICHE_EXAMPLES: Record<string, string> = {
  Art: "I paint abstract canvases and want to reach collectors and interior lovers in the US and UK.",
  Authors:
    "I write cosy mystery novels and want to reach readers who love the genre and book clubs.",
  Business:
    "I coach small business owners and want to reach founders in their first three years.",
  "Content creators":
    "I make travel and lifestyle videos and want to reach people planning their next trip.",
  Design:
    "I design brand identities and want to reach startup founders who need a logo and brand.",
  Events:
    "I plan corporate events in London and want to reach HR and office managers.",
  Fashion:
    "I run a sustainable clothing label and want to reach women aged 25–40 who shop consciously.",
  "Film & acting":
    "I'm an actor in Los Angeles and want to reach casting directors and indie filmmakers.",
  Fitness:
    "I'm a personal trainer in Miami and want to reach busy professionals who want to get fit.",
  "Food & drink":
    "I run a coffee shop in Austin and want to reach locals and students nearby.",
  "Hair & beauty":
    "I'm a hair stylist in Toronto and want to reach women looking for colour and balayage.",
  Healthcare:
    "I run a physiotherapy clinic in Sydney and want to reach people with sports injuries.",
  "Home & building":
    "I build custom kitchens and want to reach homeowners planning a renovation in my area.",
  "Music & DJs":
    "I'm a DJ in Berlin and want to reach club promoters and house music fans.",
  Photography: DEFAULT_EXAMPLE,
  Products:
    "I sell handmade candles online and want to reach people who love home decor and gifts.",
  "Real estate":
    "I'm a realtor in Dallas and want to reach first-time home buyers in the area.",
  Skincare:
    "I sell natural skincare products and want to reach women with sensitive skin.",
  "Spirituality & faith":
    "I teach meditation and want to reach people looking for more calm and purpose.",
  "Sports coaching":
    "I coach youth football and want to reach parents and local sports clubs.",
  Tattoo:
    "I'm a fine-line tattoo artist in New York and want to reach people planning their first tattoo.",
  Therapy:
    "I'm a licensed therapist and want to reach adults dealing with anxiety and burnout.",
  Travel:
    "I run small-group tours in Italy and want to reach couples planning a European trip.",
  Wellness:
    "I'm a nutrition coach and want to reach women who want healthier everyday habits.",
  Yoga: "I teach yoga in Bali and want to reach travellers looking for retreats.",
  Other:
    "I run a dog grooming salon in Chicago and want to reach local pet owners.",
};

export default function AudienceStep() {
  const { formData, updateFormData, setStepValid } = useStepper();
  const [niche, setNiche] = useState<string>((formData.niche as string) ?? "");
  const [targetAudience, setTargetAudience] = useState<string>(
    (formData.targetAudience as string) ?? "",
  );
  const [wantsManagerHelp, setWantsManagerHelp] = useState<boolean>(
    (formData.audienceNeedsHelp as boolean) ?? false,
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Asking the manager for help stands in for a description.
    const valid =
      niche.length > 0 &&
      (targetAudience.trim().length > 0 || wantsManagerHelp);
    setStepValid(valid);
    updateFormData({
      niche,
      targetAudience,
      audienceNeedsHelp: wantsManagerHelp,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [niche, targetAudience, wantsManagerHelp]);

  return (
    // pb-3: a little extra room above the Back / Next buttons on this step.
    <div className="pb-3">
      <h1 className="text-balance text-center text-3xl font-[700] leading-tight tracking-tighter text-ink sm:text-4xl">
        Tell us about your audience
      </h1>
      <p className="mx-auto mt-3 max-w-md text-balance text-center text-sm leading-relaxed text-secondary sm:text-base">
        Share your niche and the people you want to attract on Instagram.
      </p>

      <div className="mt-8 space-y-6">
        <div>
          <label
            id="niche-label"
            className="mb-2 block text-sm font-semibold text-ink"
          >
            Niche
          </label>
          {/* The list renders in a portal so the stepper card's
              overflow-hidden can't clip it; it flips above the button when
              there isn't room below. */}
          <Popover.Root open={dropdownOpen} onOpenChange={setDropdownOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-labelledby="niche-label"
                className={`flex h-12 w-full items-center justify-between rounded-xl border bg-white px-4 text-left text-sm text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-action/30 ${
                  dropdownOpen
                    ? "border-action"
                    : "border-border hover:border-action/40"
                }`}
              >
                <span className={niche ? "text-ink" : "text-placeholder"}>
                  {niche || "Select your niche"}
                </span>
                <ChevronDown
                  size={16}
                  className={`text-muted transition-transform ${
                    dropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                side="bottom"
                align="start"
                sideOffset={6}
                collisionPadding={12}
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="z-50 w-(--radix-popover-trigger-width) rounded-xl border border-border bg-white p-1.5 shadow-lg"
              >
                {/* Plain native scrolling with an always-visible scrollbar.
                    data-lenis-prevent stops the site-wide Lenis smooth
                    scroll from swallowing the wheel events meant for this
                    list. */}
                <div
                  data-lenis-prevent
                  role="listbox"
                  className="max-h-[min(15rem,calc(var(--radix-popover-content-available-height)-1rem))] overflow-y-scroll overscroll-contain pr-1 [scrollbar-color:#d6d0c4_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d6d0c4] [&::-webkit-scrollbar-track]:bg-transparent"
                >
                  {NICHE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      role="option"
                      aria-selected={opt === niche}
                      onClick={() => {
                        setNiche(opt);
                        setDropdownOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-border/20 focus:bg-border/20 focus:outline-none ${
                        opt === niche ? "font-semibold text-action" : "text-ink"
                      }`}
                    >
                      {opt}
                      {opt === niche && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>

        <div>
          <label
            htmlFor="target-audience"
            className="mb-2 block text-sm font-semibold text-ink"
          >
            Who would you like to reach?
          </label>
          <textarea
            ref={textareaRef}
            id="target-audience"
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            rows={4}
            aria-describedby="target-audience-example"
            placeholder="A sentence or two is plenty."
            className="block w-full resize-none rounded-xl border border-border bg-white px-4 py-3 text-sm leading-relaxed text-ink transition-colors placeholder:text-placeholder hover:border-action/40 focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30"
          />

          {/* The example follows the niche they picked. Clicking it copies
              it into the box above as a starting point to edit. */}
          <p className="mt-3 text-xs text-muted">
            Not sure what to write? Start from this:
          </p>
          <button
            type="button"
            id="target-audience-example"
            onClick={() => {
              setTargetAudience(NICHE_EXAMPLES[niche] ?? DEFAULT_EXAMPLE);
              textareaRef.current?.focus();
            }}
            className="mt-2 flex w-full items-start gap-3 rounded-xl border border-dashed border-action/30 bg-white px-4 py-3 text-left transition-colors hover:border-action/50 hover:bg-action-tint-bg/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-action/30"
          >
            <PenLine size={15} className="mt-0.5 shrink-0 text-action" />
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-action">
                {niche && niche !== "Other" ? `Example for ${niche}` : "Example"}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-ink">
                “{NICHE_EXAMPLES[niche] ?? DEFAULT_EXAMPLE}”
              </span>
            </span>
          </button>

          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-snug text-ink">
            <input
              type="checkbox"
              checked={wantsManagerHelp}
              onChange={(e) => setWantsManagerHelp(e.target.checked)}
              className="mt-px h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-border accent-action"
            />
            I&apos;d like my manager&apos;s help to narrow this down.
          </label>
        </div>
      </div>
    </div>
  );
}
