import { redirect } from "next/navigation";
import { getDashboardUser } from "../lib/session";
import { getGrowthData } from "../lib/get-growth-data";
import GrowthView from "../_components/growth/GrowthView";

export default async function GrowthPage() {
  const { instagramUsername, hasAccess } = await getDashboardUser();
  // Billing says why, and how to get back in.
  if (!hasAccess) redirect("/dashboard/billing");
  const data = await getGrowthData();

  return <GrowthView data={data} username={instagramUsername} />;
}
