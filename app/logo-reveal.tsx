"use client";

import { useEffect, useRef, useState } from "react";

const idleTime = 15 * 60_000;

export default function LogoReveal() {
  const [stage, setStage] = useState<"intro" | "landing" | "app">("intro");
  const player = useRef<HTMLVideoElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const lastUse = useRef(0);
  const inApp = stage === "app";

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function activity(event: Event) {
      if (document.hidden) return;
      const now = Date.now();
      if (inApp && lastUse.current && now - lastUse.current >= idleTime) {
        if (event.cancelable) event.preventDefault();
        event.stopPropagation();
        setStage(motion.matches ? "landing" : "intro");
      }
      lastUse.current = now;
    }
    function preference() {
      if (motion.matches)
        setStage((previous) => (previous === "intro" ? "landing" : previous));
    }
    preference();
    lastUse.current = Date.now();
    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "wheel",
      "input",
      "focus",
      "pageshow",
      "visibilitychange",
    ];
    for (const name of events) window.addEventListener(name, activity, true);
    motion.addEventListener("change", preference);
    return () => {
      for (const name of events)
        window.removeEventListener(name, activity, true);
      motion.removeEventListener("change", preference);
    };
  }, [inApp]);

  // Keep the closet mounted, but unavailable until the user explicitly enters.
  useEffect(() => {
    if (inApp) return;
    const previous = document.activeElement;
    const app = document.getElementById("clad-content")!;
    app.inert = true;
    return () => {
      app.inert = false;
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [inApp]);

  useEffect(() => {
    if (stage === "landing") enter.current?.focus({ preventScroll: true });
    const video = player.current;
    if (stage !== "intro" || !video) return;
    skip.current?.focus({ preventScroll: true });
    let active = true;
    const play = () => {
      if (document.hidden) {
        video.pause();
        return;
      }
      video.muted = true;
      video.play().catch(() => {
        if (active && !document.hidden) setStage("landing");
      });
    };
    play();
    document.addEventListener("visibilitychange", play);
    const timeout = window.setTimeout(() => setStage("landing"), 8500);
    return () => {
      active = false;
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", play);
    };
  }, [stage]);

  if (inApp) return null;
  return (
    <div
      className="logo-reveal"
      role="dialog"
      aria-label="Welcome to Clad"
      aria-modal="true"
    >
      <img
        className="reveal-frame"
        src="/clad-reveal.webp"
        alt="Clad"
        fetchPriority="high"
      />
      {stage === "intro" ? (
        <button
          ref={skip}
          className="skip-intro"
          aria-label="Skip Clad intro"
          onClick={() => setStage("landing")}
          onKeyDown={(e) => {
            if (e.key === "Escape") setStage("landing");
          }}
        >
          <video
            ref={player}
            className="reveal-frame"
            muted
            playsInline
            aria-hidden="true"
            disablePictureInPicture
            onEnded={() => setStage("landing")}
            onError={() => setStage("landing")}
          >
            <source
              src="/clad-reveal.mp4"
              type="video/mp4"
              media="(prefers-reduced-motion: no-preference)"
            />
          </video>
          <span>Skip ›</span>
        </button>
      ) : (
        <>
          <p className="reveal-credit">Your closet, styled by Cher</p>
          <button
            ref={enter}
            className="enter-clad"
            onClick={() => setStage("app")}
          >
            <span>
              Enter <em>Clad</em>
            </span>
            <svg
              viewBox="0 0 32 18"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 9h27M21 2c2 3.6 4.7 5.7 8 7-3.3 1.3-6 3.4-8 7" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
