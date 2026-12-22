"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, Loader2, MessageCircle } from "lucide-react";
import { openChat, preloadChat } from "@/components/chat/openChat";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import { formatDate } from "../../lib/format";
import type { DashboardShellData } from "../../lib/types";
import { StatusChip } from "../ui";
import { activeNav } from "./nav";
import AccountMenu from "./AccountMenu";

/** One labelled fact. The divider on the first of each row is clipped away. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 sm:border-l sm:border-border-strong sm:px-5">
      <dt className="whitespace-nowrap text-[11px] font-bold uppercase leading-tight tracking-[0.06em] text-secondary">
        {label}
      </dt>
      <dd className="flex min-h-[26px] items-center whitespace-nowrap text-sm font-medium text-ink">
        {children}
      </dd>
    </div>
  );
}

/** The customer's profile card at the top of every dashboard page. */
export default function DashboardHeader({
  shell,
}: {
  shell: DashboardShellData;
}) {
  const pathname = usePathname();
  const page = activeNav(pathname);
  const username = shell.instagramUsername?.replace(/^@/, "") ?? "";
  const [opening, setOpening] = useState(false);

  // Load the chat once the page has settled, so "Chat with us" opens at once
  // instead of downloading the whole widget on the first click.
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preloadChat, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preloadChat, 2000);
    return () => window.clearTimeout(id);
  }, []);

  const startChat = () => {
    if (opening) return;
    setOpening(true);
    // Never leave the button stuck if Tidio is blocked or down.
    const giveUp = window.setTimeout(() => setOpening(false), 12_000);
    void openChat().then(() => {
      window.clearTimeout(giveUp);
      setOpening(false);
    });
  };

  // Billing has its own plan panel at the top, so the profile header is Growth only.
  if (pathname.startsWith("/dashboard/billing")) return null;

  return (
    <header
      data-topbar
      className="dash-card flex flex-wrap items-start gap-4 p-4 sm:gap-[18px] sm:px-[22px] sm:py-5 md:flex-nowrap md:items-center"
    >
      <InstagramAvatar
        src={shell.profilePicUrl}
        username={username || "?"}
        size={72}
        className="size-14! sm:size-18!"
        fallbackClassName="bg-action text-2xl font-bold text-white"
      />

      {/* Below md this takes the rest of the row, so the chat button drops under. */}
      <div className="min-w-0 grow basis-[calc(100%-72px)] sm:basis-[calc(100%-90px)] md:basis-0">
        <h1 className="text-2xl font-bold leading-[1.1] tracking-[-0.035em] text-ink sm:text-[28px]">
          {/* The handle opens the account switcher (and "Add Instagram account"). */}
          <AccountMenu
            shell={shell}
            label={
              username
                ? `@${username}. Switch or add an Instagram account`
                : "Switch or add an Instagram account"
            }
            className="group -mx-1.5 inline-flex max-w-full items-center gap-1.5 rounded-lg px-1.5 text-left transition-colors duration-150 hover:bg-subtle-bg"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {username ? `@${username}` : page.title}
            </span>
            <ChevronDown
              size={20}
              aria-hidden
              className="mt-0.5 shrink-0 text-secondary transition-transform duration-200 group-data-[state=open]:rotate-180"
            />
          </AccountMenu>
          {username && <span className="sr-only">, {page.title}</span>}
        </h1>

        <div className="mt-3 overflow-hidden">
          <dl className="grid grid-cols-[repeat(auto-fit,minmax(112px,1fr))] gap-x-4 gap-y-3.5 sm:-ml-[21px] sm:flex sm:flex-wrap sm:gap-x-0">
            <Fact label="Campaign">
              <StatusChip
                status={shell.subscriptionStatus}
                className="h-[26px] px-3 py-0 text-[13px]"
              />
            </Fact>
            {shell.planName && (
              <Fact label="Plan">
                <span className="inline-flex h-[26px] items-center rounded-full border border-border-strong px-3 text-[13px] font-semibold">
                  {shell.planName}
                </span>
              </Fact>
            )}
            {shell.trackingSince && (
              <Fact label="Tracked since">
                {formatDate(shell.trackingSince)}
              </Fact>
            )}
          </dl>
        </div>
      </div>

      <button
        type="button"
        onClick={startChat}
        // Start loading as soon as they head for the button.
        onPointerEnter={preloadChat}
        onFocus={preloadChat}
        aria-busy={opening}
        className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-border bg-subtle-bg py-1.5 pl-1.5 pr-3.5 text-left outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:border-border-strong hover:bg-white hover:shadow-[0_2px_8px_rgb(34_31_27/0.08)] focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 md:self-start"
      >
        <span className="grid size-8 place-items-center rounded-full bg-action-tint text-action-active">
          {opening ? (
            <Loader2 size={16} className="animate-spin" aria-hidden />
          ) : (
            <MessageCircle size={16} aria-hidden />
          )}
        </span>
        <span className="leading-tight">
          <span className="block text-xs text-secondary">Questions?</span>
          <span className="block text-[13px] font-semibold text-ink">
            {opening ? "Opening chat…" : "Chat with us"}
          </span>
        </span>
      </button>
    </header>
  );
}
