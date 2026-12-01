import type { ReactNode } from "react";
import {
  BatteryFull,
  CheckCheck,
  ChevronLeft,
  Heart,
  Mic,
  Plus,
  Signal,
  Smile,
  Wifi,
} from "lucide-react";

/**
 * Stand-in visuals for "The Record" until real screenshots are added. Each
 * one is drawn from the quote on its tab and carries an "Illustration" label,
 * so it isn't mistaken for a customer's actual screen. They're styled as a
 * phone, but deliberately not as Instagram or WhatsApp. Swap any of them for
 * a real screenshot with `proof.image` in RecordTabs.
 */
export type ProofVisualKind =
  | "business-chat"
  | "follower-growth"
  | "audience"
  | "post-insights"
  | "support-chat";

// ─── phone chrome ───────────────────────────────────────────────────────────

function StatusBar({ time }: { time: string }) {
  return (
    <div className="flex items-center justify-between px-4 pb-1 pt-2 text-[9px] font-semibold text-ink">
      <span className="tabular-nums">{time}</span>
      <span className="flex items-center gap-1" aria-hidden>
        <Signal size={9} strokeWidth={2.6} />
        <Wifi size={9} strokeWidth={2.6} />
        <BatteryFull size={11} strokeWidth={2.2} />
      </span>
    </div>
  );
}

function Screen({
  time,
  header,
  children,
  footer,
  tint = "bg-white",
}: {
  time: string;
  header: ReactNode;
  children: ReactNode;
  /** Pinned under the content, e.g. a chat's message box. */
  footer?: ReactNode;
  tint?: string;
}) {
  return (
    <div className={`flex h-full flex-col text-left font-body ${tint}`}>
      <StatusBar time={time} />
      <div className="flex items-center gap-2 border-b border-hairline bg-white/80 px-3 py-2">
        <ChevronLeft size={14} className="shrink-0 text-ink" aria-hidden />
        {header}
      </div>
      {/* chats (with a footer) carry the label in the header instead, where
          it can't cover the messages */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-2.5">
        {children}
        {!footer && (
          <IllustrationLabel className="absolute bottom-2 right-2.5" />
        )}
      </div>
      {footer}
    </div>
  );
}

function IllustrationLabel({ className = "" }: { className?: string }) {
  return (
    <p
      className={`rounded-full bg-ink/70 px-2 py-0.5 text-[8.5px] font-medium text-white backdrop-blur-sm ${className}`}
    >
      Illustration
    </p>
  );
}

/** The message box at the bottom of a chat. */
function MessageBox() {
  return (
    <div
      aria-hidden
      className="flex items-center gap-1.5 border-t border-hairline bg-white px-2.5 py-2"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-subtle-bg text-ink">
        <Plus size={11} strokeWidth={2.4} />
      </span>
      <span className="flex flex-1 items-center justify-between rounded-full border border-hairline bg-[#f7f6f3] px-2.5 py-1">
        <span className="text-[9.5px] text-placeholder">Message…</span>
        <Smile size={11} className="text-muted" />
      </span>
      <Mic size={12} className="shrink-0 text-ink" />
    </div>
  );
}

function Initials({
  text,
  tone,
  photo,
}: {
  text: string;
  tone: string;
  photo?: string;
}) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        aria-hidden
        className="h-6 w-6 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white ${tone}`}
    >
      {text}
    </span>
  );
}

// ─── chats ──────────────────────────────────────────────────────────────────

/** A file sent inside one of our (purple) bubbles. */
function FileCard({ name, meta }: { name: string; meta: string }) {
  return (
    <span className="mb-1 flex max-w-[150px] items-center gap-1.5 rounded-lg bg-white/15 px-1 py-0.5">
      <span className="flex h-5 w-4 shrink-0 items-end justify-center rounded-[3px] bg-white pb-px text-[4.5px] font-bold text-danger">
        PDF
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[8px] font-semibold">{name}</span>
        <span className="block text-[7px] text-white/75">{meta}</span>
      </span>
    </span>
  );
}

function Bubble({
  from,
  time,
  children,
  liked = false,
}: {
  from: "them" | "us";
  time: string;
  children: ReactNode;
  liked?: boolean;
}) {
  const us = from === "us";
  return (
    <div className={`flex flex-col ${us ? "items-end" : "items-start"}`}>
      <div
        className={`relative max-w-[90%] rounded-2xl px-2.5 py-1.5 text-[10px] leading-snug tracking-tight ${
          us
            ? "rounded-br-md bg-action text-white"
            : "rounded-bl-md bg-white text-ink shadow-[0_1px_1px_rgba(34,31,27,0.06)]"
        }`}
      >
        {children}
        {liked && (
          <span className="absolute -bottom-2 left-2 flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-sm">
            <Heart size={8} className="fill-danger text-danger" aria-hidden />
          </span>
        )}
      </div>
      <span
        className={`mt-1 flex items-center gap-0.5 text-[8px] text-muted ${liked ? "mt-2" : ""}`}
      >
        {time}
        {us && <CheckCheck size={9} className="text-action" aria-hidden />}
      </span>
    </div>
  );
}

const CHATS: Record<
  "business-chat" | "support-chat",
  {
    name: string;
    initials: string;
    tone: string;
    /** Profile photo; falls back to the initials on `tone` when missing. */
    photo?: string;
    /** Our message, and whether it comes before or after the client's. */
    ours: string;
    oursFirst: boolean;
    /** A file sent with our message, e.g. the review itself. */
    attachment?: { name: string; meta: string };
  }
> = {
  "business-chat": {
    name: "Sav Hill",
    initials: "SO",
    tone: "bg-[#c0805a]",
    photo: "/savhill.jpg",
    ours: "That’s brilliant to hear! Let’s keep the momentum going 🙌",
    oursFirst: false,
  },
  "support-chat": {
    name: "Sav Hill",
    initials: "SO",
    tone: "bg-[#c0805a]",
    photo: "/savhill.jpg",
    ours: "Your content review is ready 👀",
    oursFirst: true,
    attachment: {
      name: "Content review – September.pdf",
      meta: "6 pages · 1.4 MB",
    },
  },
};

function Chat({
  kind,
  message,
  date,
}: {
  kind: "business-chat" | "support-chat";
  message: string;
  date: string;
}) {
  const c = CHATS[kind];
  return (
    <Screen
      time="10:42"
      tint="bg-[#f4f2ee]"
      footer={<MessageBox />}
      header={
        <>
          <Initials text={c.initials} tone={c.tone} photo={c.photo} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[10.5px] font-semibold text-ink">
              {c.name}
            </span>
            <span className="block text-[8.5px] text-success">online</span>
          </span>
          <IllustrationLabel className="ml-auto shrink-0" />
        </>
      }
    >
      <p className="mx-auto rounded-full bg-white/80 px-2 py-0.5 text-[8px] text-muted">
        {date}
      </p>
      <div className="mt-1.5 flex flex-col gap-1">
        {c.oursFirst ? (
          <>
            <Bubble from="us" time="10:31">
              {c.attachment && <FileCard {...c.attachment} />}
              {c.ours}
            </Bubble>
            <Bubble from="them" time="10:38" liked>
              {message}
            </Bubble>
          </>
        ) : (
          <>
            <Bubble from="them" time="10:31">
              {message}
            </Bubble>
            <Bubble from="us" time="10:38">
              {c.ours}
            </Bubble>
          </>
        )}
      </div>
    </Screen>
  );
}

// ─── insights ───────────────────────────────────────────────────────────────

function InsightsHeader({ title, range }: { title: string; range: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
      <span className="truncate text-[11px] font-semibold text-ink">
        {title}
      </span>
      <span className="shrink-0 rounded-md border border-hairline px-1.5 py-0.5 text-[8.5px] text-secondary">
        {range}
      </span>
    </span>
  );
}

// Daily follower gains over 20 days, uneven like a real account (sums to 350).
const DAILY = [
  6, 9, 7, 12, 10, 8, 15, 13, 11, 18, 16, 21, 14, 19, 24, 22, 27, 25, 31, 42,
];
const W = 200;
const H = 70;
// Running total → chart points, worked out once.
const CUMULATIVE = DAILY.map((_, i) =>
  DAILY.slice(0, i + 1).reduce((a, b) => a + b, 0),
);
const GROWTH_POINTS = CUMULATIVE.map(
  (total, i) =>
    [(i / (DAILY.length - 1)) * W, H - (total / 350) * (H - 6) - 2] as const,
);
const GROWTH_LINE = GROWTH_POINTS.map(
  ([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`,
).join(" ");

function FollowerGrowth() {
  const points = GROWTH_POINTS;
  const line = GROWTH_LINE;
  return (
    <Screen
      time="9:12"
      header={<InsightsHeader title="Followers" range="1–20 Jun" />}
    >
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[24px] font-semibold leading-none tabular-nums tracking-tight text-ink">
            +350
          </p>
          <p className="mt-1 text-[9px] text-secondary">net new followers</p>
        </div>
        <p className="text-right text-[8.5px] leading-tight text-muted">
          avg <span className="font-semibold text-ink">17.5</span>
          <br />
          per day
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" aria-hidden>
        <defs>
          <linearGradient id="proof-growth" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#5a4ce0" stopOpacity="0.2" />
            <stop offset="1" stopColor="#5a4ce0" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1="0"
            x2={W}
            y1={H * t}
            y2={H * t}
            stroke="#ebeae7"
            strokeWidth="1"
          />
        ))}
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="url(#proof-growth)" />
        <path
          d={line}
          fill="none"
          stroke="#5a4ce0"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle
          cx={points.at(-1)![0] - 1}
          cy={points.at(-1)![1] + 1}
          r="2.6"
          fill="#5a4ce0"
          stroke="#fff"
          strokeWidth="1.2"
        />
      </svg>
      <div className="mt-1 flex justify-between text-[8px] text-muted">
        <span>1 Jun</span>
        <span>10 Jun</span>
        <span>20 Jun</span>
      </div>
    </Screen>
  );
}

const INTERESTS = [
  { label: "Hosting & entertaining", value: 41 },
  { label: "Home decor", value: 33 },
  { label: "Recipes", value: 14 },
  { label: "Other", value: 12 },
];

function Audience() {
  return (
    <Screen
      time="18:05"
      header={<InsightsHeader title="New followers" range="Last 30 days" />}
    >
      <p className="text-[9px] font-medium text-secondary">Top interests</p>
      <ul className="mt-2 space-y-2.5">
        {INTERESTS.map((i) => (
          <li key={i.label}>
            <p className="flex justify-between text-[10px] tracking-tight text-ink">
              <span>{i.label}</span>
              <span className="tabular-nums text-secondary">{i.value}%</span>
            </p>
            <span className="mt-1 block h-1.5 rounded-full bg-subtle-bg">
              <span
                className="block h-full rounded-full bg-action"
                style={{
                  width: `${(i.value / 41) * 100}%`,
                  opacity: 0.45 + i.value / 75,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}

// Views per 10 minutes in the first hour (sums to just over 1.2K).
const VIEWS = [96, 168, 212, 247, 260, 241];

function PostInsights() {
  const max = Math.max(...VIEWS);
  return (
    <Screen
      time="20:47"
      header={<InsightsHeader title="Post insights" range="First hour" />}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="h-12 w-9 shrink-0 rounded-md bg-[linear-gradient(160deg,#edebf4,#dad6f2_55%,#9f97ed)]"
        />
        <div>
          <p className="text-[9px] text-secondary">Views</p>
          <p className="text-[24px] font-semibold leading-none tabular-nums tracking-tight text-ink">
            1,224
          </p>
        </div>
      </div>
      <div aria-hidden className="mt-4 flex h-14 items-end gap-1.5">
        {VIEWS.map((v, i) => (
          <span
            key={i}
            className="flex-1 rounded-t-[3px] bg-action/80"
            style={{ height: `${(v / max) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[8px] text-muted">
        <span>0 min</span>
        <span>30</span>
        <span>60</span>
      </div>
    </Screen>
  );
}

export default function ProofVisual({
  kind,
  quote,
  date,
}: {
  kind: ProofVisualKind;
  quote: string;
  date: string;
}) {
  switch (kind) {
    case "business-chat":
    case "support-chat":
      return <Chat kind={kind} message={quote} date={date} />;
    case "follower-growth":
      return <FollowerGrowth />;
    case "audience":
      return <Audience />;
    case "post-insights":
      return <PostInsights />;
  }
}
