import { getDashboardUser } from "../lib/session";
import { getGrowthData } from "../lib/get-growth-data";
import GrowthView from "../_components/growth/GrowthView";

export default async function GrowthPage() {
  const [data, { instagramUsername }] = await Promise.all([
    getGrowthData(),
    getDashboardUser(),
  ]);

  return <GrowthView data={data} username={instagramUsername} />;
}
