/** Same shape as GrowthView, so nothing jumps when the numbers arrive. */
export default function GrowthLoading() {
  const block = "dash-card animate-pulse motion-reduce:animate-none";
  return (
    <div
      role="status"
      aria-label="Loading your growth"
      className="grid grid-cols-1 items-start gap-4 xl:contents"
    >
      <div className="space-y-4 xl:col-start-1 xl:row-start-2">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`${block} h-[114px] rounded-[18px] sm:h-[150px]`}
            />
          ))}
        </div>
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
