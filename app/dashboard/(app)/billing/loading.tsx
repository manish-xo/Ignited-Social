/** Same shape as BillingView, so nothing jumps when the details arrive. */
export default function BillingLoading() {
  const block = "dash-card animate-pulse motion-reduce:animate-none";
  return (
    <div role="status" aria-label="Loading your billing" className="grid gap-4">
      <div className="px-1">
        <div className="h-9 w-32 animate-pulse rounded-lg bg-white/70 motion-reduce:animate-none" />
        <div className="mt-2 h-8 w-36 animate-pulse rounded-full bg-white/70 motion-reduce:animate-none" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${block} h-[420px]`} />
        <div className={`${block} h-[420px]`} />
      </div>
      <div className={`${block} h-[540px]`} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className={`${block} h-[280px]`} />
        <div className={`${block} h-[280px]`} />
      </div>
    </div>
  );
}
