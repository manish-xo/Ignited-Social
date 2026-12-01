"use client";

/* eslint-disable @next/next/no-img-element -- small screenshots shown at their natural size */
import { useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import CornerFrame from "@/components/ui/CornerFrame";
import Heading from "@/components/ui/Heading";
import { NICHES } from "../data";
import {
  CASE_STUDIES_BY_HANDLE,
  growth,
  RESULTS,
  resultImage,
} from "../results";

/** Every account from every niche, in niche order (about 20). */
const ACCOUNTS = NICHES.flatMap((niche) =>
  RESULTS[niche.id].map((customer) => ({ niche, customer })),
);

function Snapshot({
  label,
  count,
  src,
  handle,
}: {
  label: string;
  count: string;
  src: string;
  handle: string;
}) {
  return (
    <figure>
      <figcaption className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-secondary">
        {label}
      </figcaption>
      <div className="overflow-hidden rounded-2xl border border-border bg-white p-2 shadow-[0_18px_36px_-28px_rgba(34,31,27,0.5)]">
        <img
          src={src}
          alt={`@${handle} Instagram profile ${label.toLowerCase()}: ${count} followers`}
          className="block h-auto w-full rounded-lg"
          decoding="async"
        />
      </div>
    </figure>
  );
}

const stepButton =
  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-ink outline-none transition-colors duration-200 hover:border-action/40 hover:bg-action-tint-bg hover:text-action focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/** Previous · "16 / 20" · next. */
function Stepper({
  index,
  total,
  onPrev,
  onNext,
}: {
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-14 flex items-center justify-center gap-6">
      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous account"
        className={stepButton}
      >
        <ChevronLeft size={18} aria-hidden />
      </button>

      <p
        aria-live="polite"
        className="min-w-18 text-center font-mono text-sm tabular-nums text-secondary"
      >
        {index + 1} / {total}
      </p>

      <button
        type="button"
        onClick={onNext}
        aria-label="Next account"
        className={stepButton}
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </div>
  );
}

/**
 * Real before and after snapshots, one account at a time. Next and previous
 * step through every account from every niche, wrapping round at the ends.
 * It stands on its own (not tied to "Who you want to reach"), so the section
 * can go anywhere on the page.
 */
export default function GrowthResults() {
  const [selected, setSelected] = useState(0);
  const { niche, customer } = ACCOUNTS[selected];
  const { label } = growth(customer);
  const story = CASE_STUDIES_BY_HANDLE[customer.handle];

  const total = ACCOUNTS.length;
  const onNext = () => setSelected((i) => (i + 1) % total);
  const onPrev = () => setSelected((i) => (i - 1 + total) % total);

  return (
    <div id="results">
      <header className="mx-auto max-w-2xl text-center">
        <div className="flex justify-center">
          <CornerFrame className="bg-action-tint-bg">
            <p className="font-mono text-[0.6em] uppercase sm:text-xs">
              Before &amp; After
            </p>
          </CornerFrame>
        </div>
        <Heading
          as="h2"
          gradient={false}
          className="mt-5 pb-1 text-center font-heading-condensed text-3xl font-[600] leading-[0.95] -tracking-[0.04em] text-ink md:text-4xl"
        >
          See how their audience grew.
        </Heading>
        <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-relaxed text-secondary">
          Explore {total} accounts the team behind Ignited has helped grow.
        </p>
      </header>

      <div className="mx-auto mt-12 grid max-w-5xl items-center gap-10 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-20">
        <div className="mx-auto w-full max-w-[420px]">
          <Snapshot
            label="Before"
            count={customer.before}
            handle={customer.handle}
            src={resultImage(niche.id, customer.handle, "before")}
          />
          <div className="my-3 flex justify-center text-action" aria-hidden>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-action-tint-bg">
              <ArrowDown size={15} strokeWidth={2.2} />
            </span>
          </div>
          <Snapshot
            label="After"
            count={customer.after}
            handle={customer.handle}
            src={resultImage(niche.id, customer.handle, "after")}
          />
        </div>

        <div className="text-center lg:text-left">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-action">
            {niche.label}
          </p>
          <p className="mt-4 font-body text-6xl font-semibold leading-none -tracking-[0.04em] text-action tabular-nums md:text-7xl">
            {label}
          </p>
          <p className="mt-3 text-lg font-bold text-ink">followers gained</p>

          <figure className="mt-8 border-t border-border pt-7">
            <blockquote className="text-pretty text-lg leading-relaxed -tracking-[0.01em] text-ink md:text-xl">
              “{customer.quote}”
            </blockquote>
            {/* one row: who said it (links to Instagram) on the left, their
                story on the right */}
            <figcaption className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 lg:justify-between">
              <a
                href={`https://www.instagram.com/${customer.handle}/`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`@${customer.handle} on Instagram (opens in a new tab)`}
                className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-ink"
              >
                @{customer.handle}
                <ArrowUpRight size={14} aria-hidden />
              </a>
              {story && (
                <>
                  <Link
                    href={`/case-studies?story=${story.slug}`}
                    className="group/story inline-flex items-center gap-1.5 text-sm font-semibold text-action underline-offset-4 hover:underline"
                  >
                    Read {story.name}’s story
                    <ArrowRight
                      size={15}
                      aria-hidden
                      className="transition-transform group-hover/story:translate-x-0.5"
                    />
                  </Link>
                </>
              )}
            </figcaption>
          </figure>
        </div>
      </div>

      {/* previous · count · next, then the way into every story */}
      <Stepper
        index={selected}
        total={total}
        onPrev={onPrev}
        onNext={onNext}
      />
      <div className="mt-8 text-center">
        <Link
          href="/case-studies"
          className="group/all inline-flex items-center gap-1.5 text-sm font-medium text-ink underline decoration-1 underline-offset-4 transition-colors hover:text-action"
        >
          Explore all case studies
          <ArrowRight
            size={15}
            aria-hidden
            className="transition-transform group-hover/all:translate-x-0.5"
          />
        </Link>
      </div>
    </div>
  );
}
