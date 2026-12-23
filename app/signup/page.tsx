import React from "react";
import {
  Check,
  ShieldCheck,
  ArrowRight,
  Lock,
  FileX,
  RotateCcw,
  Clock,
  Star,
} from "lucide-react";
import { getPlan, savingsPercent } from "@/lib/plans";
import Image from "next/image";
import Link from "next/link";
import { instagramService } from "@/service/instagram.service";
import InstagramUsernameInput from "@/components/signup/InstagramUsernameInput";
import Signupform from "./signupform";
import Logo from "@/components/Logo/Logo";

interface SignupPageProps {
  searchParams: Promise<{ plan?: string }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const plan = getPlan(params.plan);
  const savingsPct = plan.originalPrice
    ? Math.round(((plan.originalPrice - plan.price) / plan.originalPrice) * 100)
    : null;

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* ===== LEFT — dark plan summary panel ===== */}
      <div className="bg-ink px-6 text-white sm:px-10 lg:px-14 lg:py-6">
        <div className="mx-auto max-w-xl sm:mt-0">
          <Logo outerTxt="#faf9f6" mainLogoTxt="#faf9f6" circleStroke="none" />
          <p className="mt-5 font-mono text-xs uppercase tracking-[0.14em] text-white/50">
            Your Plan
          </p>

          {/* plan switcher pills */}
          <div className="mt-3 grid grid-cols-2 gap-3">
            {(["grow", "scale"] as const).map((slug) => {
              const p = getPlan(slug);
              const isActive = plan.slug === slug;
              console.log(isActive);
              return (
                <Link
                  key={slug}
                  href={`/signup?plan=${slug}`}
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
              per month · cancel anytime
            </p>

            <ul className="mt-5 space-y-3">
              {plan.features.map((f) => (
                <li key={f.text} className="flex items-start gap-2.5">
                  <Check size={15} className="mt-0.5 shrink-0 text-success" />
                  <div>
                    <p className="text-sm text-white/90">{f.text}</p>
                    {f.note && (
                      <p className="text-xs text-white/40">{f.note}</p>
                    )}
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
            <p className="mt-3 text-sm leading-5 text-white/90">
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

          {/* trust stats */}
          {/* <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/40">
                Trustpilot
              </p>
              <p className="mt-1 font-heading text-xl font-bold">4.6 / 5</p>
              <p className="mt-1 text-[11px] text-white/40">328 reviews</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-white/40">
                Active Clients
              </p>
              <p className="mt-1 font-heading text-xl font-bold">1,600+</p>
              <p className="mt-1 text-[11px] text-white/40">
                Brands, Creators &amp; Agencies
              </p>
            </div>
          </div> */}

          {/* guarantee */}
          <div className="mt-5 flex items-center gap-3 rounded-2xl border-2 border-dashed border-success/30 bg-success/10 p-5">
            <div
              aria-hidden
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-success text-white"
            >
              <RotateCcw size={30} strokeWidth={1.75} />
              <span className="absolute text-[13px] font-bold leading-none">
                $
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">
                Our money-back promise
              </p>
              <p className="mt-0.5 text-xs text-white/50">
                Cancel anytime and ask for your most recent payment back,
                whether it&apos;s your first paid month or any month after. Our
                team reviews every request.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ===== RIGHT — form ===== */}
      <div className="bg-canvas relative px-6 py-10 sm:px-10 lg:px-14 lg:py-6">
        <div className="mx-auto sticky top-32 max-w-md">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted">
            Your Details
          </p>
          <h1 className="mt-3 text-4xl font-[700] tracking-tighter text-ink sm:text-4xl">
            Let&apos;s start growing
          </h1>
          <p className="mt-2 text-md mt-3 text-secondary">
            Tell us which account you&apos;d like to grow, and how our team
            should contact you.
          </p>

          <Signupform plan={plan.slug as "grow" | "scale"} />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-muted">
            <span className="flex items-center gap-1">
              <Lock size={12} /> SSL secured
            </span>
            <span className="flex items-center gap-1">
              <FileX size={12} /> No contracts
            </span>
          </div>

          {/* what happens after checkout */}
          <div className="mt-6 flex items-center gap-3 border-t border-border pt-6">
            <div
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action-tint-bg text-action"
            >
              <Clock size={17} />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">
                About 10 minutes to get started.
              </p>
              <p className="mt-0.5 text-xs text-secondary">
                After checkout, brief your manager on your account.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
