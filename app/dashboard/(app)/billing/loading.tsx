/** Same shape as BillingView, so nothing jumps when the details arrive. */
export default function BillingLoading() {
  const pulse = "animate-pulse motion-reduce:animate-none";
  return (
    <div
      role="status"
      aria-label="Loading your billing"
      className="flex w-full max-w-[960px] flex-col gap-4"
    >
      <div className="px-1">
        <div className={`h-9 w-32 rounded-lg bg-white/70 ${pulse}`} />
        <div className={`mt-2 h-8 w-36 rounded-full bg-white/70 ${pulse}`} />
      </div>
      <div
        className={`h-[46px] w-full max-w-[440px] rounded-full bg-white/70 ${pulse}`}
      />
      <div className={`dash-card h-[380px] ${pulse}`} />
    </div>
  );
}
