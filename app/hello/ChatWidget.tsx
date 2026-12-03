"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import gsap from "gsap";
import { Minus, SendHorizontal, X } from "lucide-react";

const MANAGER = {
  firstName: "Sushmita",
  role: "Brand Manager",
  photo: "/Brand Manager/Sushmita.png",
};

const GREETING = `Hi, I’m ${MANAGER.firstName}, your ${MANAGER.role}`;
// PLACEHOLDER COPY — the chat is not connected to anything yet, so these two
// lines are stand-ins until the real conversation is decided.
const FOLLOW_UP = "What would you like to know about growing your Instagram?";
const AUTO_REPLY = "Got it, thank you! 🙌";

/** How long she "types" before a message lands. */
const TYPING_MS = 1400;

interface Message {
  id: number;
  from: "her" | "you";
  text: string;
  wave?: boolean;
}

const prefersStill = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Her portrait is head-and-shoulders; this zooms in on the face. */
function Face({ className }: { className: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full ${className}`}>
      <Image
        src={MANAGER.photo}
        alt=""
        width={168}
        height={210}
        priority
        className="h-full w-full origin-[50%_36%] scale-[1.75] object-cover object-[50%_22%]"
      />
    </span>
  );
}

function TypingDots() {
  return (
    <span
      role="status"
      aria-label={`${MANAGER.firstName} is typing`}
      className="flex h-[1.375em] items-center gap-1"
    >
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink/40 motion-reduce:animate-none"
          style={{ animationDelay: `${dot * 0.15}s` }}
        />
      ))}
    </span>
  );
}

/**
 * A chat launcher in the bottom-right corner. Her photo pops in, a message
 * bubble follows ("Hi, I’m Sushmita…"), and clicking either one springs the
 * chat window open from that corner.
 */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [teaserTyping, setTeaserTyping] = useState(true);
  const [teaserClosed, setTeaserClosed] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [herTyping, setHerTyping] = useState(false);
  const [draft, setDraft] = useState("");

  const launcherRef = useRef<HTMLButtonElement>(null);
  const teaserRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // Arrival: her photo pops in, then the message bubble grows out beside it.
  useEffect(() => {
    const still = prefersStill();
    const timer = window.setTimeout(
      () => setTeaserTyping(false),
      still ? 0 : TYPING_MS + 500,
    );
    if (still) {
      gsap.set([launcherRef.current, teaserRef.current], { autoAlpha: 1 });
    } else {
      gsap.fromTo(
        launcherRef.current,
        { autoAlpha: 0, scale: 0 },
        { autoAlpha: 1, scale: 1, duration: 0.6, ease: "back.out(2.2)" },
      );
      gsap.fromTo(
        teaserRef.current,
        { autoAlpha: 0, scale: 0, transformOrigin: "100% 100%" },
        { autoAlpha: 1, scale: 1, duration: 0.45, delay: 0.5, ease: "back.out(1.8)" },
      );
    }
    const pending = timers.current;
    return () => {
      window.clearTimeout(timer);
      pending.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // The teaser message lands with a small bounce.
  useEffect(() => {
    if (teaserTyping || prefersStill()) return;
    gsap.fromTo(
      teaserRef.current,
      { scale: 0.88, transformOrigin: "100% 100%" },
      { scale: 1, duration: 0.7, ease: "elastic.out(1, 0.55)" },
    );
  }, [teaserTyping]);

  // The chat window springs open from the launcher's corner, and drops back.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const still = prefersStill();
    if (open) {
      gsap.killTweensOf(panel);
      if (still) {
        gsap.set(panel, { autoAlpha: 1, scale: 1, y: 0 });
      } else {
        gsap.fromTo(
          panel,
          { autoAlpha: 0, scale: 0.3, y: 30, transformOrigin: "100% 100%" },
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.9, ease: "elastic.out(1, 0.6)" },
        );
        gsap.fromTo(
          launcherRef.current,
          { scale: 0.8 },
          { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.45)" },
        );
      }
      inputRef.current?.focus({ preventScroll: true });
    } else {
      gsap.killTweensOf(panel);
      gsap.to(panel, {
        autoAlpha: 0,
        scale: still ? 1 : 0.6,
        y: still ? 0 : 20,
        duration: still ? 0 : 0.22,
        ease: "power2.in",
        transformOrigin: "100% 100%",
      });
    }
  }, [open]);

  // Each new message (or her typing bubble) pops in; keep the latest in view.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    const last = list.lastElementChild;
    if (!last || prefersStill()) return;
    const mine = last.getAttribute("data-from") === "you";
    gsap.fromTo(
      last,
      { autoAlpha: 0, scale: 0.6, y: 10, transformOrigin: mine ? "100% 100%" : "0% 100%" },
      { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: "back.out(2)" },
    );
  }, [messages.length, herTyping]);

  // Escape closes the chat.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const add = (from: Message["from"], text: string, wave = false) =>
    setMessages((list) => [...list, { id: nextId.current++, from, text, wave }]);

  /** She types for a moment, then the message lands. */
  const herSays = (text: string, delay = 0) => {
    later(() => setHerTyping(true), delay);
    later(() => {
      setHerTyping(false);
      add("her", text);
    }, delay + TYPING_MS);
  };

  const openChat = () => {
    setOpen(true);
    // once she's been opened, the teaser bubble doesn't come back
    setTeaserClosed(true);
    if (started.current) return;
    started.current = true;
    add("her", GREETING, true);
    herSays(FOLLOW_UP, 500);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    add("you", text);
    setDraft("");
    herSays(AUTO_REPLY, 400);
  };

  return (
    <>
      {/* ── chat window ───────────────────────────────────────────── */}
      <div
        ref={panelRef}
        role="dialog"
        aria-label={`Chat with ${MANAGER.firstName}`}
        aria-hidden={!open}
        className="invisible fixed bottom-24 right-4 z-50 flex h-[min(560px,calc(100dvh-7.5rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl bg-canvas shadow-[0_30px_70px_-20px_rgba(34,31,27,0.45)] ring-1 ring-ink/5 sm:right-6"
      >
        <header className="flex items-center gap-3 bg-action px-4 py-3 text-white">
          <span className="relative">
            <Face className="h-10 w-10 ring-2 ring-white/70" />
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-action" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block font-semibold">{MANAGER.firstName}</span>
            <span className="block text-xs text-white/80">{MANAGER.role}</span>
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Minimise chat"
            className="flex h-8 w-8 items-center justify-center rounded-full outline-none transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"
          >
            <Minus size={18} aria-hidden />
          </button>
        </header>

        <div
          ref={listRef}
          aria-live="polite"
          className="flex flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 py-4"
        >
          {messages.map((m) =>
            m.from === "her" ? (
              <div key={m.id} data-from="her" className="flex items-end gap-2">
                <Face className="h-7 w-7" />
                <p className="max-w-[78%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-[15px] leading-snug text-ink shadow-[0_1px_2px_rgba(34,31,27,0.08)]">
                  {m.text}
                  {m.wave && <span className="ml-1">👋</span>}
                </p>
              </div>
            ) : (
              <div key={m.id} data-from="you" className="flex justify-end">
                <p className="max-w-[78%] rounded-2xl rounded-br-md bg-action px-3.5 py-2 text-[15px] leading-snug text-white">
                  {m.text}
                </p>
              </div>
            ),
          )}
          {herTyping && (
            <div data-from="her" className="flex items-end gap-2">
              <Face className="h-7 w-7" />
              <div className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-[15px] shadow-[0_1px_2px_rgba(34,31,27,0.08)]">
                <TypingDots />
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={send}
          className="flex items-center gap-2 border-t border-border bg-white px-3 py-2.5"
        >
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type your message here…"
            aria-label="Your message"
            tabIndex={open ? 0 : -1}
            className="min-w-0 flex-1 bg-transparent px-1 text-[15px] text-ink outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={!draft.trim()}
            tabIndex={open ? 0 : -1}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-action text-white outline-none transition-[background-color,scale,opacity] hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 active:scale-90 disabled:opacity-40"
          >
            <SendHorizontal size={17} aria-hidden />
          </button>
        </form>
      </div>

      {/* ── launcher: message bubble + her photo ──────────────────── */}
      <div className="fixed bottom-5 right-4 z-50 flex items-end gap-3 sm:right-6">
        {!open && !teaserClosed && (
          <div ref={teaserRef} className="invisible relative mb-2">
            <button
              type="button"
              onClick={() => setTeaserClosed(true)}
              aria-label="Dismiss message"
              className="absolute -left-2 -top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-action"
            >
              <X size={11} strokeWidth={3} aria-hidden />
            </button>
            <button
              type="button"
              onClick={openChat}
              className="block max-w-[230px] cursor-pointer rounded-[20px] rounded-br-md bg-white px-4 py-2.5 text-left text-[15px] leading-snug text-ink shadow-[0_12px_30px_-12px_rgba(34,31,27,0.35)] outline-none focus-visible:ring-2 focus-visible:ring-action"
            >
              {teaserTyping ? (
                <TypingDots />
              ) : (
                <>
                  {GREETING}
                  <span className="ml-1">👋</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          ref={launcherRef}
          type="button"
          onClick={() => (open ? setOpen(false) : openChat())}
          aria-label={open ? "Close chat" : `Chat with ${MANAGER.firstName}`}
          aria-expanded={open}
          className="invisible relative cursor-pointer rounded-full outline-none transition-[scale] duration-200 hover:scale-105 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 active:scale-95"
        >
          <Face className="h-14 w-14 shadow-[0_12px_28px_-10px_rgba(34,31,27,0.5)] ring-[3px] ring-action" />
          <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-canvas" />
        </button>
      </div>
    </>
  );
}
