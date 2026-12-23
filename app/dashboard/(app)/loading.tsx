/** Same shape as GrowthView, so nothing jumps when the numbers arrive. */
export default function GrowthLoading() {
  const block = "dash-card animate-pulse motion-reduce:animate-none";
  return (
    <div
      role="status"
      aria-label="Loading your growth"
      className="grid grid-cols-1 items-start gap-4 xl:contents"
    >
      {/* The profile header. */}
      <div
        data-topbar
        className={`${block} h-[250px] md:h-[112px] xl:col-start-1 xl:row-start-1`}
      />
      <div className="space-y-4 xl:col-start-1 xl:row-start-2">
        <div className={`${block} h-[560px]`} />
      </div>
      <div
        data-aside
        className="space-y-3 xl:col-start-2 xl:row-span-2 xl:row-start-1"
      >
        <div className={`${block} h-[300px]`} />
        <div className={`${block} h-[420px]`} />
      </div>
    </div>
  );
}
