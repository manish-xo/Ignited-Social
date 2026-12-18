"use client";

import { useRef, useState, useTransition } from "react";
import { Mail, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { rateManager } from "../../(app)/actions";
import { formatDate } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { GrowthManager } from "../../lib/types";

const WORDS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

export default function ManagerCard({
  manager,
  rating: savedRating,
  username,
}: {
  manager: GrowthManager;
  rating: number | null;
  username: string | null;
}) {
  const [rating, setRating] = useState(savedRating ?? 0);
  const [hover, setHover] = useState(0);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const starsRef = useRef<HTMLDivElement>(null);
  const shown = hover || rating;
  const since = formatDate(manager.managingSince);

  const rate = (value: number) => {
    const previous = rating;
    setRating(value);
    setHover(0);
    setFailed(false);

    // Little pop on the stars up to the one clicked.
    const stars = starsRef.current?.querySelectorAll("[data-star]");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (stars && !still) {
      Array.from(stars)
        .slice(0, value)
        .forEach((star, i) =>
          star.animate(
            [{ transform: "scale(0.7)" }, { transform: "scale(1)" }],
            {
              duration: 350,
              delay: i * 45,
              easing: "cubic-bezier(0.215, 0.61, 0.355, 1)",
            },
          ),
        );
    }

    startTransition(async () => {
      const res = await rateManager(value).catch(() => ({ ok: false }));
      if (res.ok) return;
      setRating(previous);
      setFailed(true);
    });
  };

  const message = hover
    ? WORDS[hover]
    : failed
      ? "Your rating wasn't saved. Please try again."
      : rating
        ? `You rated ${manager.name} ${rating}/5 · ${WORDS[rating]}`
        : `Tap a star to rate ${manager.name}`;

  return (
    <section
      aria-label="Your Brand Manager"
      className="overflow-hidden rounded-xl border border-action-on-dark bg-white shadow-[0_10px_28px_rgb(90_76_224/0.14),0_1px_2px_rgb(34_31_27/0.05)]"
    >
      <div className="flex items-center gap-4 border-b border-action-tint bg-linear-155 from-action-tint to-action-tint-bg px-[18px] py-5">
        <span
          aria-hidden
          className="grid size-[68px] shrink-0 place-items-center rounded-full bg-action text-2xl font-bold text-white ring-2 ring-action-on-dark-border ring-offset-3 ring-offset-white"
        >
          {manager.avatarInitial}
        </span>
        <div>
          <h2 className="text-2xl font-bold leading-tight tracking-[-0.035em] text-ink">
            {manager.name}
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-action-active">
            Your Brand Manager
          </p>
        </div>
      </div>

      <div className="px-[18px] pb-4 pt-3.5">
        {since && (
          <p className="mb-3.5 flex items-baseline justify-between gap-3 text-sm text-secondary">
            <span className="font-semibold tracking-[-0.028em] text-ink">
              Managing since
            </span>
            {since}
          </p>
        )}

        <a
          href={supportMailto(
            `Message for ${manager.name}`,
            username ? `Instagram: @${username}\n\n` : undefined,
          )}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-action text-[13px] font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
        >
          <Mail size={16} aria-hidden />
          Email {manager.name}
        </a>

        <div className="mt-3.5 flex items-center justify-between gap-1 rounded-full border border-border py-1 pl-3.5 pr-2">
          <span className="whitespace-nowrap text-[13px] font-bold tracking-[-0.028em] text-ink">
            How&rsquo;s {manager.name} doing?
          </span>
          <div
            ref={starsRef}
            className="flex"
            onMouseLeave={() => setHover(0)}
            role="radiogroup"
            aria-label={`Rate ${manager.name} from 1 to 5 stars`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}, ${WORDS[n]}`}
                disabled={pending}
                onMouseEnter={() => setHover(n)}
                onClick={() => rate(n)}
                className="grid h-8 w-[26px] cursor-pointer place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-action disabled:cursor-wait"
              >
                <Star
                  data-star
                  size={18}
                  strokeWidth={1.5}
                  className={cn(
                    "transition-colors duration-150",
                    n <= shown
                      ? "fill-action text-action"
                      : "fill-border text-muted",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "min-h-[18px] px-1 pt-1.5 text-xs",
            failed && !hover ? "text-danger-ink" : "text-secondary",
          )}
        >
          {message}
        </p>
      </div>
    </section>
  );
}
