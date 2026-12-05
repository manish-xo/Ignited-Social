"use client";

import { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

// Hosted on ImageKit. `tr=w-720` serves a 720px-wide, compressed copy.
const VIDEO = "https://ik.imagekit.io/ww0s0yh2v/ignited%20final%20boss.mp4";
const SRC = `${VIDEO}?tr=w-720`;
const POSTER = `${VIDEO}/ik-thumbnail.jpg?tr=w-720`;

/** The hero video: plays silently on loop, with a button to turn sound on. */
export default function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

  const toggleSound = () => {
    const video = ref.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    // Turning sound on starts the video again, so it's heard from the start.
    if (!next) {
      video.currentTime = 0;
      void video.play();
    }
    setMuted(next);
  };

  return (
    <>
      <video
        ref={ref}
        src={SRC}
        poster={POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="How Ignited Social grows your Instagram"
        className="h-full w-full object-cover"
      />
      <button
        type="button"
        onClick={toggleSound}
        aria-label={muted ? "Turn sound on" : "Turn sound off"}
        aria-pressed={!muted}
        className="absolute bottom-3 right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-ink/70 text-white backdrop-blur-sm transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
    </>
  );
}
