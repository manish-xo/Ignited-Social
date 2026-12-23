"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import LogoMark from "@/components/Logo/LogoMark";
import { cn } from "@/lib/utils";
import type { DashboardShellData } from "../../lib/types";
import { NAV_ITEMS, activeNav } from "./nav";
import { useSignOut } from "./useSignOut";
import AccountMenu from "./AccountMenu";

const itemClass =
  "group relative z-10 grid size-11 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";

/** Hover / focus label. Only on the upright rail, where there's room beside it. */
function Tooltip({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-canvas opacity-0 shadow-[0_6px_16px_rgb(34_31_27/0.2)] transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block"
    >
      {children}
    </span>
  );
}

/**
 * The dashboard's main menu: a floating white pill. Upright on the left on
 * desktop, lying flat along the top on tablets and phones.
 */
export default function Sidebar({ shell }: { shell: DashboardShellData }) {
  const active = activeNav(usePathname());
  const { signOut, signingOut } = useSignOut();
  const username = shell.instagramUsername?.replace(/^@/, "") ?? "";

  return (
    <nav
      aria-label="Main menu"
      className="sticky top-2 z-30 flex shrink-0 items-center gap-3 rounded-full bg-white py-1.5 pl-3.5 pr-2 shadow-[0_0_0_1px_rgb(34_31_27/0.07),0_1px_2px_rgb(34_31_27/0.05),0_6px_20px_rgb(34_31_27/0.06)] lg:top-4 lg:h-[calc(100dvh-2rem)] lg:w-[60px] lg:flex-col lg:px-0 lg:py-4"
    >
      <Link
        href="/dashboard"
        aria-label="Ignited Social dashboard"
        className="grid size-10 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 lg:mb-2"
      >
        <LogoMark size={40} />
      </Link>

      <div
        className="relative flex gap-2 lg:flex-col"
        // Each item is 44px plus an 8px gap, so the highlight moves 52px a step.
        style={
          { "--shift": `${NAV_ITEMS.indexOf(active) * 52}px` } as CSSProperties
        }
      >
        <span
          aria-hidden
          className="absolute left-0 top-0 size-11 translate-x-(--shift) rounded-full bg-action-tint transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none lg:translate-x-0 lg:translate-y-(--shift)"
        />
        {NAV_ITEMS.map((item) => {
          const { href, label, icon: Icon } = item;
          const isActive = item === active;
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                itemClass,
                isActive
                  ? "text-action-active"
                  : "text-secondary hover:bg-subtle-bg hover:text-ink",
              )}
            >
              <Icon size={18} aria-hidden />
              <Tooltip>{label}</Tooltip>
            </Link>
          );
        })}
      </div>

      <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:mt-auto lg:flex-col">
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          aria-label="Log out"
          className={cn(
            itemClass,
            "cursor-pointer text-secondary hover:bg-subtle-bg hover:text-ink disabled:cursor-default disabled:opacity-60",
          )}
        >
          {signingOut ? (
            <Loader2 size={18} className="animate-spin" aria-hidden />
          ) : (
            <LogOut size={18} aria-hidden />
          )}
          <Tooltip>Log out</Tooltip>
        </button>
        {/* Opens the account switcher, on every page (Billing has no header). */}
        <AccountMenu
          shell={shell}
          side="right-when-wide"
          align="end"
          // Clear the sidebar pill, not just the avatar.
          sideOffset={18}
          label={
            username
              ? `Instagram account @${username}. Switch or add an account`
              : "Switch or add an Instagram account"
          }
          className="group relative rounded-full"
        >
          <InstagramAvatar
            src={shell.profilePicUrl}
            username={username || "?"}
            size={44}
            fallbackClassName="bg-action text-sm font-bold text-white"
          />
          <Tooltip>Your accounts</Tooltip>
        </AccountMenu>
      </div>
    </nav>
  );
}
