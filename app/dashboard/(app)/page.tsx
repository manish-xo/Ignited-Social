import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getDashboardUser, getShellData } from "../lib/session";
import DashboardHeader from "../_components/shell/DashboardHeader";
import { getGrowthData } from "../lib/get-growth-data";
import GrowthView from "../_components/growth/GrowthView";

export default async function GrowthPage() {
  const [user, shell] = await Promise.all([getDashboardUser(), getShellData()]);
  // Billing says why, and how to get back in.
  if (!user.hasAccess) redirect("/dashboard/billing");

  // An account added from the dashboard whose onboarding isn't done yet:
  // there's no targeting or growth to show until it is.
  if (user.signupId && user.pendingOnboarding.includes(user.signupId)) {
    return (
      <>
        <DashboardHeader shell={shell} />
        <FinishSetup username={user.instagramUsername} />
      </>
    );
  }

  const data = await getGrowthData();
  return (
    <GrowthView
      data={data}
      username={user.instagramUsername}
      header={<DashboardHeader shell={shell} />}
    />
  );
}

function FinishSetup({ username }: { username: string | null }) {
  const handle = username?.replace(/^@/, "");
  return (
    <section className="dash-card px-5 py-8 sm:px-8 sm:py-10">
      <h2 className="text-2xl font-bold leading-tight tracking-[-0.035em] text-ink">
        Finish setting up {handle ? `@${handle}` : "this account"}
      </h2>
      <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-secondary">
        Your plan is active. Before growth starts, your Brand Manager needs to
        know who this account should reach. Answer the setup questions and
        we&apos;ll take it from there.
      </p>
      <Link
        href="/onboarding"
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
      >
        Continue setup
        <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
