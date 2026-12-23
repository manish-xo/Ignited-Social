import { Check, RotateCcw, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getPlan, savingsPercent, TRIAL_DAYS } from "@/lib/plans";

interface PlanSummaryPanelProps {
  plan: ReturnType<typeof getPlan>;
  /** Base path so the plan-switcher pills link correctly from /signup or /payment */
  switchBasePath: "/signup" | "/payment";
  /** Carried through the plan-switcher links so /payment keeps the handle */
  username?: string;
  /** False for someone who's had a plan before. */
  freeTrial?: boolean;
}

export default function PlanSummaryPanel({
  plan,
  switchBasePath,
  username,
  freeTrial = true,
}: PlanSummaryPanelProps) {
  return (
    <div className="mx-auto mt-8 max-w-xl sm:mt-4">
      <p className="mt-10 font-mono text-xs uppercase tracking-[0.14em] text-white/50">
        Your Plan
      </p>

      {/* plan switcher pills */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(["grow", "scale"] as const).map((slug) => {
          const p = getPlan(slug);
          const isActive = plan.slug === slug;
          return (
            <Link
              key={slug}
              href={`${switchBasePath}?${new URLSearchParams(
                username ? { plan: slug, username } : { plan: slug },
              ).toString()}`}
              replace
              className={`relative rounded-xl border p-3.5 transition-colors ${
                isActive
                  ? "border-white bg-white text-ink"
                  : "border-white/15 bg-white/5 text-white hover:border-white/30"
              }`}
            >
              {/* Only the selected plan shows its saving. */}
              {isActive && savingsPercent(p) > 0 && (
                <span className="absolute -top-2 right-2 rounded-full bg-success px-2 py-0.5 text-[10px] font-bold text-white">
                  SAVE {savingsPercent(p)}%
                </span>
              )}
              <p className="text-sm font-semibold">{p.name}</p>
              <p
                className={`text-xs ${isActive ? "text-secondary" : "text-white/50"}`}
              >
                {p.originalPrice && (
                  <span className="mr-1 line-through opacity-70">
                    ${p.originalPrice}
                  </span>
                )}
                ${p.price}/mo
              </p>
            </Link>
          );
        })}
      </div>

      {/* plan detail card */}
      <div className="mt-5 rounded-2xl border-2 border-dashed border-white/15 bg-white/[0.03] p-6">
        <p className="font-mono text-xs uppercase tracking-[0.1em] text-white/50">
          {plan.name.toUpperCase()} PLAN
        </p>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-heading text-4xl font-extrabold">
            ${plan.price}
          </span>
          {plan.originalPrice && (
            <span className="text-base text-white/40 line-through">
              ${plan.originalPrice}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-white/50">
          per month{freeTrial && ` after a ${TRIAL_DAYS}-day free trial`} · cancel
          anytime
        </p>

        <ul className="mt-5 space-y-3">
          {plan.features.map((f) => (
            <li key={f.text} className="flex items-start gap-2.5">
              <Check size={15} className="mt-0.5 shrink-0 text-success" />
              <div>
                <p className="text-sm text-white/90">{f.text}</p>
                {f.note && <p className="text-xs text-white/40">{f.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* from the team (a team member, not a customer review) */}
      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              size={14}
              className="fill-yellow-400 text-yellow-400"
            />
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-white/90">
          {plan.teamMember.intro}
        </p>
        <div className="mt-4 flex items-center gap-2.5">
          <Image
            src={plan.teamMember.photo}
            alt=""
            width={64}
            height={64}
            className="h-8 w-8 rounded-full object-cover"
          />
          <div>
            <p className="text-xs font-semibold">{plan.teamMember.name}</p>
            <p className="text-[11px] text-white/40">
              {plan.teamMember.detail}
            </p>
          </div>
        </div>
      </div>

      {/* guarantee */}
      <div className="mt-5 flex items-center gap-3 rounded-2xl border-2 border-dashed border-success/30 bg-success/10 p-5">
        <div
          aria-hidden
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-success text-white"
        >
          <RotateCcw size={30} strokeWidth={1.75} />
          <span className="absolute text-[13px] font-bold leading-none">$</span>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">
            Our money-back promise
          </p>
          <p className="mt-0.5 text-xs text-white/50">
            Cancel anytime and ask for your most recent payment back, whether
            it&apos;s your first paid month or any month after. Our team reviews
            every request.
          </p>
        </div>
      </div>
    </div>
  );
}
