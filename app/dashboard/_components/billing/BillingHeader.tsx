"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Loader2, MessageCircle } from "lucide-react";
import { openChat } from "@/components/chat/openChat";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import { showErrorToast } from "@/components/custom/Toaster/ErrorToast";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { BothPlan } from "@/lib/plans";
import AccountMenu from "../shell/AccountMenu";
import type { DashboardShellData } from "../../lib/types";

/** What PayPal's plan-change round trip came back with (?plan_change=…). */
function usePlanChangeNotice() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const result = params.get("plan_change");
  const to = params.get("to");

  useEffect(() => {
    if (!result) return;
    const name =
      to === "grow" || to === "scale" ? BothPlan[to].name : "the new plan";
    if (result === "done") {
      showSuccessToast({
        title: `You're moving to ${name}`,
        description: "The new price starts on your next billing date.",
      });
    } else if (result === "pending") {
      showSuccessToast({
        title: "Plan change approved",
        description: `PayPal is confirming the move to ${name}. It shows here shortly.`,
      });
    } else if (result === "failed") {
      showErrorToast({
        title: "Couldn't change the plan",
        description: "Please chat with us and we'll sort it out.",
      });
    }
    // "cancelled": they backed out on PayPal; nothing to say.
    router.replace(pathname, { scroll: false });
  }, [result, to, router, pathname]);
}

export default function BillingHeader({
  shell,
}: {
  shell: DashboardShellData;
}) {
  usePlanChangeNotice();
  const [opening, setOpening] = useState(false);
  const username = shell.instagramUsername?.replace(/^@/, "") ?? "";

  const help = () => {
    if (opening) return;
    setOpening(true);
    const giveUp = window.setTimeout(() => setOpening(false), 12_000);
    void openChat().then(() => {
      window.clearTimeout(giveUp);
      setOpening(false);
    });
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-1">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.04em] text-ink sm:text-[32px]">
          Billing
        </h1>
        <AccountMenu
          shell={shell}
          label={
            username
              ? `Showing billing for @${username}. Switch or add an Instagram account`
              : "Switch or add an Instagram account"
          }
          className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm font-semibold text-ink shadow-[0_0_0_1px_rgb(34_31_27/0.08),0_1px_2px_rgb(34_31_27/0.05)] transition-shadow duration-150 hover:shadow-[0_0_0_1px_rgb(34_31_27/0.14),0_2px_6px_rgb(34_31_27/0.08)]"
        >
          <InstagramAvatar
            src={shell.profilePicUrl}
            username={username || "?"}
            size={26}
            className="shrink-0"
            fallbackClassName="bg-action-tint text-[11px] font-bold text-action-active"
          />
          <span className="min-w-0 truncate">@{username}</span>
          <ChevronDown
            size={15}
            aria-hidden
            className="shrink-0 text-secondary"
          />
        </AccountMenu>
      </div>

      <button
        type="button"
        onClick={help}
        aria-busy={opening}
        className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13.5px] font-semibold text-ink shadow-[0_0_0_1px_rgb(34_31_27/0.08),0_1px_2px_rgb(34_31_27/0.05)] outline-none transition-shadow duration-150 hover:shadow-[0_0_0_1px_rgb(34_31_27/0.14),0_2px_6px_rgb(34_31_27/0.08)] focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
      >
        {opening ? (
          <Loader2 size={15} className="animate-spin" aria-hidden />
        ) : (
          <MessageCircle size={15} aria-hidden />
        )}
        {opening ? "Opening chat…" : "Billing help"}
      </button>
    </div>
  );
}
