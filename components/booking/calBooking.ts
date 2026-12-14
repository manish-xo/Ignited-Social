// Cal.com booking popup for the onboarding launch call.
//
// Uses Cal.com's own embed script (the "pop-up via element click" embed):
// any element with data-cal-link / data-cal-namespace opens the booking
// popup when clicked. This file loads the script and listens for bookings.

/** The Cal.com event customers book. Change it here to switch events. */
export const LAUNCH_CALL_LINK = "manish-arya-thcwfl/launch-call";
export const LAUNCH_CALL_NAMESPACE = "launch-call";

const EMBED_SCRIPT = "https://app.cal.com/embed/embed.js";
const CAL_ORIGIN = "https://app.cal.com";

// Cal.com's colour variables, set to the site's palette.
const SITE_COLORS = {
  "cal-brand": "#5a4ce0", // action
  "cal-brand-emphasis": "#5145c0", // action-hover
  "cal-brand-text": "#ffffff",
  "cal-brand-subtle": "#edebf4", // action-tint-bg
  "cal-bg": "#ffffff",
  "cal-bg-muted": "#faf9f6", // canvas
  "cal-bg-subtle": "#f6f4ee",
  "cal-bg-emphasis": "#edebf4", // action-tint-bg (open days)
  "cal-text": "#221f1b", // ink
  "cal-text-emphasis": "#221f1b", // ink
  "cal-text-subtle": "#5e5c58", // secondary
  "cal-text-muted": "#858380", // muted
  "cal-border": "#e0dfdc", // border
  "cal-border-subtle": "#e0dfdc", // border
  "cal-border-emphasis": "#cfcdca", // border-strong
  "cal-border-booker": "#e0dfdc", // border
};

/** What Cal.com reports when a booking is made (bookingSuccessfulV2). */
export interface CalBooking {
  uid?: string;
  title?: string;
  startTime: string;
  endTime: string;
}

type CalFn = ((...args: unknown[]) => void) & {
  loaded?: boolean;
  ns: Record<string, (...args: unknown[]) => void>;
  q: unknown[];
};

declare global {
  interface Window {
    Cal?: CalFn;
  }
}

/** Cal.com's standard loader: queues calls until embed.js has loaded. */
function getCal(): CalFn {
  if (window.Cal) return window.Cal;
  const push = (target: { q: unknown[] }, args: unknown) => target.q.push(args);
  const cal = function (...args: unknown[]) {
    const self = window.Cal!;
    if (!self.loaded) {
      self.ns = {};
      self.q = self.q || [];
      const script = document.createElement("script");
      script.src = EMBED_SCRIPT;
      script.async = true;
      document.head.appendChild(script);
      self.loaded = true;
    }
    if (args[0] === "init") {
      const namespace = args[1];
      if (typeof namespace === "string") {
        const api = Object.assign(
          (...a: unknown[]) => push(api as unknown as { q: unknown[] }, a),
          { q: [] as unknown[] },
        );
        self.ns[namespace] = self.ns[namespace] || api;
        push(self.ns[namespace] as unknown as { q: unknown[] }, args);
        push(self, ["initNamespace", namespace]);
      } else push(self, args);
      return;
    }
    push(self, args);
  } as CalFn;
  cal.q = [];
  cal.ns = {};
  window.Cal = cal;
  return cal;
}

/**
 * Loads the embed for the launch call (once) and reports each booking.
 * Returns a function that stops reporting.
 */
export function setUpLaunchCallBooking(
  onBooked: (booking: CalBooking) => void,
) {
  const cal = getCal();
  const firstTime = !cal.ns[LAUNCH_CALL_NAMESPACE];
  if (firstTime) cal("init", LAUNCH_CALL_NAMESPACE, { origin: CAL_ORIGIN });
  const ns = cal.ns[LAUNCH_CALL_NAMESPACE];
  if (firstTime) {
    // Light, in the site's own colours (the Cal.com account default is
    // dark). Values are the tokens from app/globals.css.
    ns("ui", {
      theme: "light",
      hideEventTypeDetails: false,
      layout: "month_view",
      cssVarsPerTheme: { light: SITE_COLORS },
    });
    ns("preload", { calLink: LAUNCH_CALL_LINK });
  }

  let active = true;
  ns("on", {
    action: "bookingSuccessfulV2",
    callback: (e: CustomEvent<{ data: CalBooking }>) => {
      const data = e.detail?.data;
      if (active && data?.startTime) onBooked(data);
    },
  });
  return () => {
    active = false;
  };
}
