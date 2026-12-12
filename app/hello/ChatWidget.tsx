"use client";

import Script from "next/script";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Tidio's public key (it is part of the script address, so it isn't a
// secret). The team replies from the Tidio inbox.
const TIDIO_KEY =
  process.env.NEXT_PUBLIC_TIDIO_KEY ?? "ylsrgzhudne0uzfvxollqhoxm0v8nivm";

/**
 * Put `data-chat-prompt` on an element to have the chat speak up when the
 * visitor scrolls to it (the end of the Brand Manager section on the home
 * page). It happens once per visit, so it never nags.
 *
 * Two things happen there. The message below is posted in the chat, so it
 * shows whatever state Tidio's Flows are in. Then the event is sent: a Flow
 * in the Tidio panel with the "New event" trigger set to this exact name
 * follows up by asking for the email. That Flow should not repeat the
 * message.
 */
const PROMPT_SELECTOR = "[data-chat-prompt]";
const PROMPT_MESSAGE = [
  "We're online ✅",
  "Want a Free Instagram Growth consultation with our team?",
  "Just reply with your Instagram @name",
].join("\n\n");
const PROMPT_EVENT = "reached_brand_manager";
const PROMPT_SHOWN_KEY = "chat-prompt-shown";

/** The parts of Tidio's widget API this page uses. */
interface TidioChatApi {
  show: () => void;
  hide: () => void;
  /** Shows a message in the chat as if the team had sent it. */
  messageFromOperator: (message: string) => void;
  /** Reports a custom event; a Flow with the "New event" trigger picks it up. */
  track: (eventName: string) => void;
}

declare global {
  interface Window {
    tidioChatApi?: TidioChatApi;
  }
}

const promptAlreadyShown = () => {
  try {
    return sessionStorage.getItem(PROMPT_SHOWN_KEY) === "1";
  } catch {
    return false; // storage blocked: fall back to showing it
  }
};

const rememberPromptShown = () => {
  try {
    sessionStorage.setItem(PROMPT_SHOWN_KEY, "1");
  } catch {
    // storage blocked: nothing to remember with
  }
};

/**
 * Tidio's standard chat: its own bubble in the bottom-right corner and its
 * own chat window. How it looks (colour, greeting, avatar) is set in the
 * Tidio panel, not here.
 *
 * Tidio's script stays on the page once loaded, so this shows the bubble
 * while it is mounted and hides it again when the visitor moves to a page
 * without chat (signup, payment…).
 */
export default function ChatWidget() {
  const pathname = usePathname();

  useEffect(() => {
    const show = () => window.tidioChatApi?.show();
    // Coming back from a page without chat: the bubble was hidden there.
    show();
    document.addEventListener("tidioChat-ready", show);
    return () => {
      document.removeEventListener("tidioChat-ready", show);
      window.tidioChatApi?.hide();
    };
  }, []);

  // The scroll prompt. Re-armed on every page change, because the marked
  // element only exists on some pages.
  useEffect(() => {
    if (promptAlreadyShown()) return;

    let observer: IntersectionObserver | null = null;
    let waitingForTidio = false;

    const sendPrompt = () => {
      const tidio = window.tidioChatApi;
      if (!tidio || promptAlreadyShown()) return;
      rememberPromptShown();
      tidio.messageFromOperator(PROMPT_MESSAGE);
      tidio.track(PROMPT_EVENT);
      // The chat window is never opened for the visitor: the message waits
      // on the bubble until they choose to open it.
    };

    const onReached = () => {
      observer?.disconnect();
      if (window.tidioChatApi) return sendPrompt();
      // Tidio hasn't loaded yet: send as soon as it has.
      waitingForTidio = true;
      document.addEventListener("tidioChat-ready", sendPrompt, { once: true });
    };

    const watch = () => {
      const target = document.querySelector(PROMPT_SELECTOR);
      if (!target || observer) return;
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReached();
      });
      observer.observe(target);
    };

    watch();
    // The page's content can arrive a moment after this runs.
    const retry = window.setTimeout(watch, 1500);

    return () => {
      window.clearTimeout(retry);
      observer?.disconnect();
      if (waitingForTidio) {
        document.removeEventListener("tidioChat-ready", sendPrompt);
      }
    };
  }, [pathname]);

  return (
    <Script
      src={`https://code.tidio.co/${TIDIO_KEY}.js`}
      strategy="afterInteractive"
    />
  );
}
