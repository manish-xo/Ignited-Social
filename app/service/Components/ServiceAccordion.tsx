"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import DotPattern from "@/components/ui/DotPattern";

// Bullet points inside an open panel: small white tiles with a check.
function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 grid gap-2 sm:grid-cols-2">
      {items.map((point) => (
        <li
          key={point}
          className="flex items-start gap-2.5 rounded-xl border border-action/15 bg-white px-3 py-2.5 text-[13px] font-medium leading-snug text-ink"
        >
          <span className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-action text-white">
            <Check size={10} strokeWidth={3.5} aria-hidden />
          </span>
          {point}
        </li>
      ))}
    </ul>
  );
}

// Closing "who does what" line, set apart from the paragraphs above it.
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-5 border-t border-dashed border-action/25 pt-4 text-[13px] font-medium text-ink">
      {children}
    </p>
  );
}

// The title with one phrase marked like a highlighter: a soft action-tint
// band (no animation) behind black text while the point is in view.
function TitleWithHighlight({
  title,
  highlight,
  active,
}: {
  title: string;
  highlight: string;
  active: boolean;
}) {
  const at = title.indexOf(highlight);
  if (at === -1) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <span
        className={`rounded-[4px] px-0.5 [box-decoration-break:clone] ${
          active ? "bg-action/20 text-ink" : ""
        }`}
      >
        {highlight}
      </span>
      {title.slice(at + highlight.length)}
    </>
  );
}

interface ServiceItem {
  eyebrow: string;
  title: string;
  /** The part of the title that gets marked while this point is in view. */
  highlight: string;
  description: string;
  toggleLabel: string;
  answer: ReactNode;
}

const ITEMS: ServiceItem[] = [
  {
    eyebrow: "1. Audience growth • Done for you",
    title: "We help the right people discover you.",
    highlight: "discover you.",
    description:
      "We find people who are most likely to care about your work. Handle the daily outreach. And this directly brings new interested people to your profile.",
    toggleLabel: "How we find your audience",
    answer: (
      <>
        <p>
          Your niche, location, language and the accounts your ideal audience
          already follows give us a starting point. We continuously refine as we
          learn what works for your account.
        </p>
        <Points
          items={[
            "Target by location, language, gender and relevant accounts.",
            "Set exclusions for people you don't want us to approach.",
            // "Improve your profile so more visitors have a reason to follow.",
          ]}
        />
      </>
    ),
  },
  {
    eyebrow: "2. Content • Done with you",
    title: "We help you create content that earns their trust.",
    highlight: "create content",
    description:
      "Every niche, every audience is different. We study & share practical suggestions for what to say, how to present it and what to try next. Our advice fits the time and resources you have.",
    toggleLabel: "See what the content help includes",
    answer: (
      <>
        <p>
          <strong>Grow</strong> gives you a tailored DIY content plan.{" "}
          <strong>Scale</strong> adds weekly reviews and deeper strategy on top.
        </p>
        <p className="mt-3">
          We study your niche and what your audience watches. Then look at your
          posts and what the analytics tell us. Only after that we go to the
          drawing board to brainstorm topics, hooks, formats and a mix of posts
          that will help you:
        </p>
        <Points
          items={[
            "Attract the right people.",
            "Earn their trust.",
            "Build your authority",
            "And make your offer clear.",
          ]}
        />

        <Note>
          You stay in charge, of course. And you continue to create and publish.
          {/* its own line, under the sentence above */}
          <span className="block">
            (Scriptwriting & Editing services – Coming Soon.)
          </span>
        </Note>
      </>
    ),
  },
  {
    eyebrow: "3. Business · With you on Scale",
    title: "We help enhance your follower→customer journey.",
    highlight: "follower→customer journey.",
    description:
      "To make it easier for interested followers to enquire, book or buy. We review your offer, landing page & conversion sequence. All the steps someone takes from visiting your profile to becoming your customer. And help you decide what to change.",
    toggleLabel: "What we look at",
    answer: (
      <>
        <p>
          Does your bio make it clear what you offer and who it’s for? Do your
          posts help someone understand why they might want it? Is the next step
          easy to find?
        </p>
        <p className="mt-3">
          Your manager looks for places where interested people could get stuck,
          then recommends changes such as explaining your offer more clearly or
          making your booking link easier to find.
        </p>
        <Note>
          We recommend improvements; you put them into practice and handle the
          enquiries.
        </Note>
      </>
    ),
  },
];

/**
 * Three service blocks; each has a small toggle revealing more detail. One
 * open at a time, and all start closed. Opens/closes smoothly by animating
 * grid-template-rows (0fr → 1fr), which tracks the content's real height — no
 * measuring.
 */
export default function ServiceAccordion() {
  const [open, setOpen] = useState<number | null>(null);
  // The point the reader is on: the last one whose top has passed the middle
  // of the screen. Nothing pins; its eyebrow and title turn the action colour and a key
  // phrase in the title gets a highlighter mark.
  const [active, setActive] = useState(0);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const baseId = useId();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.5;
      let next = 0;
      itemRefs.current.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top < line) next = i;
      });
      setActive(next);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className="">
      {ITEMS.map((item, i) => {
        const isOpen = open === i;
        const isActive = active === i;
        const panelId = `${baseId}-panel-${i}`;
        const buttonId = `${baseId}-button-${i}`;

        return (
          <div
            key={item.title}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="border-b border-border py-7 first:pt-0 last:border-b-0"
          >
            <p
              className={`text-[11px] uppercase tracking-[0.12em] transition-colors duration-500 ${
                isActive ? "text-action" : "text-muted"
              }`}
            >
              {item.eyebrow}
            </p>
            <h3
              className={`mt-2 text-2xl font-bold leading-[1.95rem] -tracking-[0.05em] transition-colors duration-500 sm:text-[1.7rem] ${
                isActive ? "text-action" : "text-ink"
              }`}
            >
              <TitleWithHighlight
                title={item.title}
                highlight={item.highlight}
                active={isActive}
              />
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-secondary sm:text-base">
              {item.description}
            </p>

            <button
              id={buttonId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : i)}
              className={`mt-4 inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold transition-colors duration-300 hover:text-action focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-action ${
                isOpen ? "text-action" : "text-ink"
              }`}
            >
              <span className="underline decoration-1 underline-offset-4">
                {item.toggleLabel}
              </span>
              {/* points down while the panel is open */}
              <ChevronRight
                aria-hidden
                size={16}
                strokeWidth={2.25}
                className={`transition-transform duration-300 ${isOpen ? "rotate-90" : ""}`}
              />
            </button>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <div
                  className={`pt-4 text-sm leading-relaxed text-ink/75 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isOpen
                      ? "translate-y-0 opacity-100"
                      : "-translate-y-2 opacity-0"
                  }`}
                >
                  {/* dashed action border + the dot grid from the pricing
                      cards, fading out from the top-right corner */}
                  <div className="relative overflow-hidden rounded-2xl border border-dashed border-action/40 bg-action-tint-bg/60 p-5 sm:p-6 [&_strong]:font-semibold [&_strong]:text-ink">
                    <DotPattern className="fill-action/15" />
                    <div className="relative">{item.answer}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
