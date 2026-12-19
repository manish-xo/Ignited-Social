import type { Metadata } from "next";
import { after } from "next/server";
import { warmPayPal } from "@/lib/paypal/client";
import { getShellData } from "../lib/session";
import Backdrop from "../_components/shell/Backdrop";
import Sidebar from "../_components/shell/Sidebar";
import DashboardHeader from "../_components/shell/DashboardHeader";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const shell = await getShellData();
  // Billing is a click away: have PayPal's token ready by then.
  after(warmPayPal);

  return (
    <div className="relative isolate min-h-dvh">
      <Backdrop />
      <div className="flex w-full flex-col gap-3 px-3 pb-4 pt-2 md:px-4 lg:flex-row lg:gap-4 lg:pt-4">
        <Sidebar shell={shell} />
        {/* A page with a [data-aside] column gets it as a right column from xl up,
            beside the header when there is one (Growth). */}
        <main className="grid min-w-0 flex-1 grid-cols-1 content-start gap-4 xl:has-data-aside:grid-cols-[minmax(0,1fr)_320px] xl:has-data-aside:has-data-topbar:grid-rows-[auto_1fr]">
          <DashboardHeader shell={shell} />
          {children}
        </main>
      </div>
    </div>
  );
}
