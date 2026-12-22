import type { ReactNode } from "react";
import type { GrowthPageData } from "../../lib/types";
import GrowthChart from "./GrowthChart";
import ManagerCard from "./ManagerCard";
import TargetingCard from "./TargetingCard";

/** Numbers on the left; the Brand Manager and what they work from on the right. */
export default function GrowthView({
  data,
  username,
  header,
}: {
  data: GrowthPageData;
  username: string | null;
  /** The profile header */
  header: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:contents">
      {header}
      <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-2">
        <GrowthChart
          daily={data.daily}
          today={data.today}
          updatedAt={data.statsUpdatedAt}
        />
      </div>
      <div
        data-aside
        className="grid min-w-0 grid-cols-1 content-start items-start gap-3 md:grid-cols-[320px_minmax(0,1fr)] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:grid-cols-1"
      >
        <ManagerCard
          manager={data.growthManager}
          comment={data.managerComment}
          username={username}
        />
        <TargetingCard
          targeting={data.targeting}
          answers={data.editableAnswers}
          manager={data.growthManager.name}
        />
      </div>
    </div>
  );
}
