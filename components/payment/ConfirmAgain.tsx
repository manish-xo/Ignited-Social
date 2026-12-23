/** Shown instead of the PayPal button when an approved payment isn't confirmed yet. */
export default function ConfirmAgain({
  onRetry,
  disabled,
}: {
  onRetry: () => void;
  disabled: boolean;
}) {
  return (
    <div className="text-center">
      <button
        type="button"
        onClick={onRetry}
        disabled={disabled}
        className="flex h-12 w-full items-center justify-center rounded-full bg-action text-sm font-semibold text-white transition-colors hover:bg-action-hover disabled:opacity-60"
      >
        Check my subscription again
      </button>
      <p className="mt-2 text-xs text-muted">
        You&apos;ve already approved this with PayPal, so there&apos;s no need
        to subscribe again.
      </p>
    </div>
  );
}
