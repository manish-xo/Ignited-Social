/** Same shape as BillingView, so nothing jumps when the details arrive. */
export default function BillingLoading() {
  const block = "dash-card animate-pulse motion-reduce:animate-none";
  return (
    <div
      role="status"
      aria-label="Loading your billing"
      className="grid grid-cols-1 items-start gap-4 xl:contents"
    >
      <div className="space-y-4 xl:col-start-1 xl:row-start-2">
        <div className={`${block} h-[560px]`} />
        <div className={`${block} h-[280px]`} />
        <div className={`${block} h-[240px]`} />
      </div>
      <div
        data-aside
        className="max-xl:hidden xl:col-start-2 xl:row-span-2 xl:row-start-1"
      >
        <div className={`${block} h-[400px]`} />
      </div>
    </div>
  );
}
