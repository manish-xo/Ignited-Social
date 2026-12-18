import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { supportMailto } from "../../lib/support";
import type { TargetingStrategy } from "../../lib/types";
import EditAnswers from "./EditAnswers";
import TagList from "./TagList";

/** One grey tile. Takes the full row unless `half`. */
function Item({
  label,
  half,
  children,
}: {
  label: string;
  half?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg bg-subtle-bg px-3.5 py-3",
        !half && "col-span-2",
      )}
    >
      <dt className="mb-1.5 text-sm font-semibold tracking-[-0.028em] text-ink">
        {label}
      </dt>
      <dd className="text-[15px] leading-[1.45] text-secondary [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}

const tags = (items: string[]) =>
  items.length ? <TagList items={items} /> : "Not set";

export default function TargetingCard({
  targeting: t,
  answers,
  manager,
  username,
}: {
  targeting: TargetingStrategy;
  /** Saved onboarding answers, for the Edit dialog */
  answers: Record<string, unknown>;
  manager: string;
  username: string | null;
}) {
  return (
    <section data-reveal className="dash-card p-4 sm:p-[18px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight tracking-[-0.028em] text-ink">
            Targeting &amp; strategy
          </h2>
          <p className="mt-0.5 text-[13.5px] text-secondary">
            From your onboarding. {manager} works from this.
          </p>
        </div>
        <EditAnswers answers={answers} manager={manager} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-1.5">
        <Item label="Goals">
          {t.goals.length ? (
            <ul className="space-y-1">
              {t.goals.map((goal) => (
                <li key={goal}>{goal}</li>
              ))}
            </ul>
          ) : (
            "Not set"
          )}
        </Item>
        <Item label="Audience">{t.targetAudience ?? "Not set"}</Item>
        <Item label="Niche">{t.niche ?? "Not set"}</Item>
        <Item label="Target gender" half>
          {t.targetGender ?? "Not set"}
        </Item>
        <Item label="Max following" half>
          {t.maxFollowing ?? "Not set"}
        </Item>
        <Item label="Locations">
          {tags(t.locations)}
          {t.locationAccuracy && (
            <p className="mt-2 text-[13.5px]">Reach: {t.locationAccuracy}</p>
          )}
        </Item>
        {t.languages.length > 0 && (
          <Item label="Languages">{tags(t.languages)}</Item>
        )}
        <Item label="Similar accounts">{tags(t.inspirationalProfiles)}</Item>
        <Item label="Hashtags">{tags(t.hashtags)}</Item>
        {t.additionalInfo && (
          <Item label="Notes for your manager">
            <p className="whitespace-pre-line rounded-lg rounded-bl bg-ink px-3.5 py-3 text-sm leading-[1.55] text-canvas">
              &ldquo;{t.additionalInfo}&rdquo;
            </p>
          </Item>
        )}
      </dl>

      <a
        href={supportMailto(
          "Change my targeting",
          username
            ? `Instagram: @${username}\n\nWhat I'd like to change:\n`
            : undefined,
        )}
        className="mt-3.5 flex min-h-11 items-center justify-center rounded-full bg-subtle-bg px-4 text-[13.5px] font-semibold tracking-[-0.018em] text-ink outline-none transition-colors duration-150 hover:bg-action-tint-bg hover:text-action-active focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
      >
        Ask {manager} to change something
      </a>
    </section>
  );
}
