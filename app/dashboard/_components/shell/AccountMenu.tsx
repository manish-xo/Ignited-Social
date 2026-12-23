"use client";

import {
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import { showErrorToast } from "@/components/custom/Toaster/ErrorToast";
import { cn } from "@/lib/utils";
import { switchAccount } from "../../(app)/account-actions";
import type { DashboardShellData } from "../../lib/types";

// PayPal and the form load only when someone actually adds an account.
const AddAccountDialog = dynamic(() => import("./AddAccountDialog"), {
  ssr: false,
});

// The sidebar stands upright from lg; below that it runs along the top.
const WIDE = "(min-width: 1024px)";
const subscribeWide = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useWide = () =>
  useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

const rowClass =
  "flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-colors duration-150 hover:bg-subtle-bg focus-visible:bg-subtle-bg disabled:cursor-default";

/**
 * The customer's Instagram accounts: switch between them, finish setting one
 * up, or add another. Opened from the page header and the sidebar avatar.
 */
export default function AccountMenu({
  shell,
  side = "bottom",
  align = "start",
  sideOffset = 8,
  className,
  label,
  children,
}: {
  shell: DashboardShellData;
  /** "right-when-wide": beside the upright sidebar, below it otherwise. */
  side?: "bottom" | "right-when-wide";
  align?: "start" | "end";
  sideOffset?: number;
  className?: string;
  /** Accessible name for the trigger. */
  label: string;
  /** What the trigger shows. */
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const wide = useWide();
  const placement = side === "right-when-wide" && wide ? "right" : "bottom";

  const choose = (id: string, needsSetup: boolean) => {
    if (id === shell.activeAccountId && !needsSetup) {
      setOpen(false);
      return;
    }
    setSwitchingTo(id);
    startTransition(async () => {
      const result = await switchAccount(id);
      if (!result.ok) {
        setSwitchingTo(null);
        showErrorToast({
          title: "Couldn't switch account",
          description: result.message,
        });
        return;
      }
      if (needsSetup) {
        router.push("/onboarding");
        return;
      }
      setSwitchingTo(null);
      setOpen(false);
    });
  };

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label={label}
          className={cn(
            "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2",
            className,
          )}
        >
          {children}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            side={placement}
            align={align}
            sideOffset={sideOffset}
            collisionPadding={12}
            className="z-40 w-[min(320px,calc(100vw-24px))] rounded-2xl bg-white p-2 text-ink shadow-[0_0_0_1px_rgb(34_31_27/0.07),0_12px_32px_-8px_rgb(34_31_27/0.22)] outline-none motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95"
          >
            <p
              id="account-menu-title"
              className="px-2.5 pb-1.5 pt-2 text-xs font-semibold text-secondary"
            >
              Your Instagram accounts
            </p>
            <ul aria-labelledby="account-menu-title" className="space-y-0.5">
              {shell.accounts.map((account) => {
                const isActive = account.id === shell.activeAccountId;
                const busy = switchingTo === account.id;
                return (
                  <li key={account.id}>
                    <button
                      type="button"
                      onClick={() => choose(account.id, account.needsSetup)}
                      disabled={!!switchingTo}
                      aria-current={isActive ? "true" : undefined}
                      className={rowClass}
                    >
                      <InstagramAvatar
                        src={account.profilePicUrl}
                        username={account.username || "?"}
                        size={36}
                        className="shrink-0"
                        fallbackClassName="bg-action-tint text-sm font-bold text-action-active"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          @{account.username}
                        </span>
                        <span
                          className={cn(
                            "block truncate text-xs",
                            account.needsSetup
                              ? "font-medium text-action-active"
                              : "text-secondary",
                          )}
                        >
                          {account.needsSetup
                            ? "Finish setting up"
                            : (account.planName ?? "No plan")}
                        </span>
                      </span>
                      {busy ? (
                        <Loader2
                          size={16}
                          className="shrink-0 animate-spin text-secondary"
                          aria-label="Switching"
                        />
                      ) : (
                        isActive && (
                          <Check
                            size={16}
                            className="shrink-0 text-action-active"
                            aria-label="Showing now"
                          />
                        )
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-1.5 border-t border-hairline pt-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setAdding(true);
                }}
                className={rowClass}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-action text-white">
                  <Plus size={18} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-action-active">
                    Add Instagram account
                  </span>
                  <span className="block text-xs text-secondary">
                    Each account has its own plan
                  </span>
                </span>
              </button>
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {adding && (
        <AddAccountDialog
          defaultPlan={
            shell.planName?.toLowerCase() === "grow" ? "grow" : "scale"
          }
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
