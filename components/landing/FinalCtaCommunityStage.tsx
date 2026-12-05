"use client";

import { useEffect, useRef, useState } from "react";

interface SpeechBubbleItem {
  id: string;
  tag: string;
  text: string;
  tagTone: "green" | "olive" | "terracotta";
  positionClass: string;
  enterDelayMs: number;
  floatDelaySec: number;
}

const SPEECH_BUBBLES: SpeechBubbleItem[] = [
  {
    id: "found-voice",
    tag: "Voice",
    text: "I found my voice.",
    tagTone: "terracotta",
    positionClass:
      "left-3 top-[41%] sm:left-[3%] sm:top-[36%] lg:left-[8%] lg:top-[26%]",
    enterDelayMs: 320,
    floatDelaySec: 0,
  },
  {
    id: "explain-ideas",
    tag: "Clarity",
    text: "I can explain my ideas.",
    tagTone: "olive",
    positionClass:
      "right-3 top-[58%] sm:right-[3%] sm:top-[35%] lg:right-[8%] lg:top-[24%]",
    enterDelayMs: 480,
    floatDelaySec: 1.1,
  },
  {
    id: "interview-ready",
    tag: "Interview",
    text: "Ready for my interview.",
    tagTone: "green",
    positionClass:
      "hidden sm:flex sm:left-[8%] sm:top-[58%] lg:left-[21%] lg:top-[44%]",
    enterDelayMs: 640,
    floatDelaySec: 2.0,
  },
  {
    id: "confidence-answer",
    tag: "Confidence",
    text: "Confidence, one answer at a time.",
    tagTone: "terracotta",
    positionClass:
      "left-1/2 -translate-x-1/2 top-[75%] flex sm:hidden lg:flex lg:left-auto lg:translate-x-0 lg:right-[18%] lg:top-[43%]",
    enterDelayMs: 780,
    floatDelaySec: 0.7,
  },
  {
    id: "speak-clarity",
    tag: "Presence",
    text: "Speak with clarity.",
    tagTone: "olive",
    positionClass:
      "hidden lg:flex lg:left-[3%] lg:top-[53%]",
    enterDelayMs: 920,
    floatDelaySec: 1.8,
  },
  {
    id: "thoughts-matter",
    tag: "Expression",
    text: "Your thoughts matter.",
    tagTone: "green",
    positionClass:
      "hidden sm:flex sm:right-[8%] sm:top-[58%] lg:right-[3%] lg:top-[54%]",
    enterDelayMs: 1050,
    floatDelaySec: 2.6,
  },
];

const TAG_TONE_CLASSES: Record<SpeechBubbleItem["tagTone"], string> = {
  green: "bg-deep-green/12 text-deep-green border-deep-green/20",
  olive: "bg-olive/15 text-olive border-olive/25",
  terracotta: "bg-terracotta/15 text-terracotta border-terracotta/25",
};

interface CheckNodeProps {
  cx: number;
  cy: number;
  delayMs: number;
  visible: boolean;
}

function CheckNode({ cx, cy, delayMs, visible }: CheckNodeProps) {
  return (
    <g
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "scale(1)" : "scale(0.6)",
        transformOrigin: `${cx}px ${cy}px`,
        transition: `opacity 500ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 500ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`,
      }}
    >
      <circle cx={cx} cy={cy} r={12} fill="var(--bg)" />
      <circle cx={cx} cy={cy} r={9.5} fill="var(--deep-green)" />
      <path
        d={`M${cx - 3.6} ${cy + 0.3} L${cx - 1.1} ${cy + 2.8} L${cx + 4} ${cy - 2.6}`}
        fill="none"
        stroke="var(--bg)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/**
 * Animated editorial community illustration for the Final CTA section.
 * Triggers entrance once on viewport entry via IntersectionObserver,
 * then transitions into a calm ambient float that respects reduced motion.
 */
export function FinalCtaCommunityStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setHasEntered(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setHasEntered(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={stageRef}
      className="relative mx-auto mt-10 w-full max-w-6xl select-none sm:mt-12"
      aria-hidden="true"
    >
      {/* Upper Stage: Central Anchor, Curved Paths & Floating Editorial Bubbles */}
      <div className="relative h-[280px] w-full sm:h-[265px] lg:h-[270px]">
        {/* Curved Connecting SVG Paths (Desktop & Tablet) */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1200 270"
          fill="none"
          preserveAspectRatio="none"
        >
          {/* Left outer curve */}
          <path
            d="M 565 44 C 415 44, 260 92, 165 162"
            pathLength={1}
            stroke="var(--olive)"
            strokeOpacity="0.45"
            strokeWidth="1.3"
            className={`cta-path-draw ${hasEntered ? "is-visible" : ""}`}
            style={{ transitionDelay: "220ms" }}
          />
          {/* Left inner curve */}
          <path
            d="M 572 52 C 470 95, 395 142, 345 215"
            pathLength={1}
            stroke="var(--deep-green)"
            strokeOpacity="0.42"
            strokeWidth="1.25"
            strokeDasharray="4 4"
            style={{
              opacity: hasEntered ? 1 : 0,
              transition: "opacity 900ms ease 420ms",
            }}
          />
          {/* Center drop line */}
          <path
            d="M 600 84 C 600 135, 600 175, 600 232"
            pathLength={1}
            stroke="var(--terracotta)"
            strokeOpacity="0.4"
            strokeWidth="1.25"
            className={`cta-path-draw ${hasEntered ? "is-visible" : ""}`}
            style={{ transitionDelay: "340ms" }}
          />
          {/* Right inner curve */}
          <path
            d="M 628 52 C 730 95, 810 142, 860 212"
            pathLength={1}
            stroke="var(--deep-green)"
            strokeOpacity="0.42"
            strokeWidth="1.25"
            className={`cta-path-draw ${hasEntered ? "is-visible" : ""}`}
            style={{ transitionDelay: "280ms" }}
          />
          {/* Right outer curve */}
          <path
            d="M 635 44 C 795 44, 945 92, 1035 162"
            pathLength={1}
            stroke="var(--olive)"
            strokeOpacity="0.45"
            strokeWidth="1.3"
            className={`cta-path-draw ${hasEntered ? "is-visible" : ""}`}
            style={{ transitionDelay: "380ms" }}
          />

          {/* Subtle Path Junction Nodes */}
          <circle
            cx="332"
            cy="90"
            r="3.5"
            fill="var(--terracotta)"
            style={{
              opacity: hasEntered ? 0.75 : 0,
              transition: "opacity 500ms ease 650ms",
            }}
          />
          <circle
            cx="872"
            cy="90"
            r="3.5"
            fill="var(--olive)"
            style={{
              opacity: hasEntered ? 0.75 : 0,
              transition: "opacity 500ms ease 750ms",
            }}
          />
          <circle
            cx="600"
            cy="168"
            r="3"
            fill="var(--deep-green)"
            style={{
              opacity: hasEntered ? 0.65 : 0,
              transition: "opacity 500ms ease 820ms",
            }}
          />
        </svg>

        {/* Central SpeakWellAI Anchor Badge */}
        <div
          className="absolute top-2 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2.5"
          style={{
            opacity: hasEntered ? 1 : 0,
            transform: hasEntered
              ? "translateY(0) scale(1)"
              : "translateY(12px) scale(0.92)",
            transition:
              "opacity 650ms cubic-bezier(0.22, 1, 0.36, 1) 80ms, transform 650ms cubic-bezier(0.22, 1, 0.36, 1) 80ms",
          }}
        >
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-deep-green/25 bg-deep-green text-[#F3EBDD] shadow-[0_8px_24px_var(--paper-shadow)] ring-4 ring-bg dark:text-[#292720] sm:h-14 sm:w-14">
            {/* Editorial Microphone + Voice Wave Motif */}
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="3" width="6" height="10" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <path d="M12 17v4" />
              <path d="M8.5 21h7" />
              <path d="M3 8v2" opacity="0.7" />
              <path d="M21 8v2" opacity="0.7" />
            </svg>
          </div>
          <div className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-border-paper bg-surface-elevated/95 px-3 py-1 font-mono text-[11px] tracking-wide text-ink-secondary shadow-xs backdrop-blur-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-deep-green animate-rec-dot" />
            <span>SpeakWellAI · Find your voice</span>
          </div>
        </div>

        {/* Floating Speech Bubbles */}
        {SPEECH_BUBBLES.map((bubble) => (
          <div
            key={bubble.id}
            className={`absolute z-20 ${bubble.positionClass}`}
            style={{
              opacity: hasEntered ? 1 : 0,
              transform: hasEntered ? "translateY(0)" : "translateY(14px)",
              transition: `opacity 650ms cubic-bezier(0.22, 1, 0.36, 1) ${bubble.enterDelayMs}ms, transform 650ms cubic-bezier(0.22, 1, 0.36, 1) ${bubble.enterDelayMs}ms`,
            }}
          >
            <div
              className="animate-bubble-float inline-flex items-center gap-2 rounded-full border border-border-paper bg-surface-elevated/95 px-3 py-1.5 shadow-[0_6px_20px_var(--paper-shadow)] backdrop-blur-xs sm:px-3.5 sm:py-2"
              style={{ animationDelay: `${bubble.floatDelaySec}s` }}
            >
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide uppercase ${TAG_TONE_CLASSES[bubble.tagTone]}`}
              >
                {bubble.tag}
              </span>
              <span className="font-sans text-xs font-medium whitespace-nowrap text-ink sm:text-[13px]">
                {bubble.text}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Stage: Layered Editorial Ink-Style Community Crowd */}
      <div
        className="relative -mt-6 h-[210px] w-full overflow-hidden sm:-mt-10 sm:h-[255px] lg:-mt-12 lg:h-[290px]"
        style={{
          maskImage:
            "linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 6%, black 94%, transparent 100%)",
        }}
      >

        <svg
          className="h-full w-full"
          viewBox="0 0 1200 290"
          preserveAspectRatio="xMidYMax slice"
          fill="none"
        >
          {/* =========================================================
              LAYER 1: BACK CROWD (Softer, smaller distant community)
             ========================================================= */}
          <g
            style={{
              opacity: hasEntered ? 0.42 : 0,
              transform: hasEntered ? "translateY(0)" : "translateY(26px)",
              transition:
                "opacity 800ms cubic-bezier(0.22, 1, 0.36, 1) 120ms, transform 900ms cubic-bezier(0.22, 1, 0.36, 1) 120ms",
            }}
          >
            <g className={hasEntered ? "animate-crowd-back" : ""}>
              {/* Back Figure 1 (Far Left) */}
              <g transform="translate(35, 86) scale(0.74)">
                <path
                  d="M 18 190 C 20 132, 34 114, 65 114 C 96 114, 110 132, 112 190 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="65"
                  cy="68"
                  r="28"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                />
                <path
                  d="M 36 66 C 34 38, 96 34, 94 66 C 85 48, 45 48, 36 66 Z"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 2 */}
              <g transform="translate(170, 74) scale(0.78)">
                <path
                  d="M 18 195 C 20 132, 36 112, 68 112 C 100 112, 116 132, 118 195 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="68"
                  cy="66"
                  r="26"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle cx="42" cy="54" r="12" fill="var(--ink)" />
                <path
                  d="M 42 58 C 46 34, 92 34, 94 62"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 3 */}
              <g transform="translate(310, 82) scale(0.75)">
                <path
                  d="M 20 190 C 22 132, 38 114, 70 114 C 102 114, 118 132, 120 190 Z"
                  fill="var(--olive)"
                  fillOpacity="0.28"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="70"
                  cy="68"
                  r="25"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <path
                  d="M 44 62 C 44 36, 96 36, 96 62 C 88 46, 52 46, 44 62 Z"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 4 */}
              <g transform="translate(465, 76) scale(0.76)">
                <path
                  d="M 20 195 C 22 134, 38 114, 70 114 C 102 114, 118 134, 120 195 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="70"
                  cy="66"
                  r="26"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <path
                  d="M 42 64 C 40 32, 100 32, 98 64"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 5 */}
              <g transform="translate(615, 78) scale(0.76)">
                <path
                  d="M 20 195 C 22 134, 38 114, 70 114 C 102 114, 118 134, 120 195 Z"
                  fill="var(--terracotta)"
                  fillOpacity="0.25"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="70"
                  cy="66"
                  r="25"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <path
                  d="M 45 58 C 46 36, 94 36, 95 58 Z"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 6 */}
              <g transform="translate(765, 72) scale(0.78)">
                <path
                  d="M 18 195 C 20 132, 36 112, 68 112 C 100 112, 116 132, 118 195 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="68"
                  cy="65"
                  r="26"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <path
                  d="M 40 66 C 36 30, 100 30, 96 66 C 84 48, 52 48, 40 66 Z"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 7 */}
              <g transform="translate(925, 82) scale(0.75)">
                <path
                  d="M 20 190 C 22 132, 38 114, 70 114 C 102 114, 118 132, 120 190 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle
                  cx="70"
                  cy="68"
                  r="25"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <circle cx="96" cy="54" r="10" fill="var(--ink)" />
                <path
                  d="M 45 60 C 48 36, 92 36, 95 60 Z"
                  fill="var(--ink)"
                />
              </g>

              {/* Back Figure 8 (Far Right) */}
              <g transform="translate(1060, 84) scale(0.74)">
                <path
                  d="M 18 190 C 20 132, 34 114, 65 114 C 96 114, 110 132, 112 190 Z"
                  fill="var(--olive)"
                  fillOpacity="0.24"
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="65"
                  cy="68"
                  r="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                />
                <path
                  d="M 38 62 C 40 34, 90 34, 92 62 Z"
                  fill="var(--ink)"
                />
              </g>
            </g>
          </g>

          {/* =========================================================
              LAYER 2: MID CROWD (Crisp editorial students & professionals)
             ========================================================= */}
          <g
            style={{
              opacity: hasEntered ? 1 : 0,
              transform: hasEntered ? "translateY(0)" : "translateY(32px)",
              transition:
                "opacity 850ms cubic-bezier(0.22, 1, 0.36, 1) 240ms, transform 900ms cubic-bezier(0.22, 1, 0.36, 1) 240ms",
            }}
          >
            <g className={hasEntered ? "animate-crowd-mid" : ""}>
              {/* Mid 1: Young woman with braided hair & notebook (x ~ 115) */}
              <g transform="translate(75, 92)">
                {/* Paper cutout halo */}
                <path
                  d="M 16 205 C 18 140, 38 118, 72 118 C 106 118, 126 140, 128 205 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                  strokeLinejoin="round"
                />
                <circle cx="72" cy="68" r="30" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                {/* Shoulders / Kurti */}
                <path
                  d="M 20 205 C 22 142, 40 120, 72 120 C 104 120, 122 142, 124 205 Z"
                  fill="var(--surface-elevated)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <path d="M 56 121 L 72 142 L 88 121" fill="none" stroke="var(--ink)" strokeWidth="2.2" />
                {/* Braid */}
                <path
                  d="M 96 78 C 106 96, 108 120, 102 144"
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                {/* Head & Hair */}
                <circle
                  cx="72"
                  cy="68"
                  r="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <path
                  d="M 44 68 C 42 36, 102 36, 100 68 C 88 49, 58 49, 44 68 Z"
                  fill="var(--ink)"
                />
                {/* Glasses & Expression */}
                <circle cx="62" cy="70" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.9" />
                <circle cx="81" cy="70" r="6" fill="none" stroke="var(--ink)" strokeWidth="1.9" />
                <path d="M 68 70 L 75 70" stroke="var(--ink)" strokeWidth="1.8" />
                <path d="M 66 83 Q 72 88 78 83" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Mid 2: Young man with dastar/turban & warm smile (x ~ 270) */}
              <g transform="translate(225, 76)">
                <path
                  d="M 16 220 C 18 148, 38 124, 74 124 C 110 124, 130 148, 132 220 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                />
                <circle cx="74" cy="68" r="34" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                {/* Shirt */}
                <path
                  d="M 20 220 C 22 150, 40 126, 74 126 C 108 126, 126 150, 128 220 Z"
                  fill="var(--olive)"
                  fillOpacity="0.22"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <path d="M 58 126 L 74 148 L 90 126" fill="none" stroke="var(--ink)" strokeWidth="2.2" />
                {/* Face */}
                <circle
                  cx="74"
                  cy="74"
                  r="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                {/* Turban */}
                <path
                  d="M 43 66 C 42 36, 106 36, 105 66 C 95 54, 53 54, 43 66 Z"
                  fill="var(--deep-green)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <path
                  d="M 47 54 Q 74 44 101 54"
                  fill="none"
                  stroke="var(--bg)"
                  strokeWidth="1.8"
                  opacity="0.7"
                />
                {/* Eyes, Moustache, Beard */}
                <circle cx="64" cy="74" r="2.3" fill="var(--ink)" />
                <circle cx="84" cy="74" r="2.3" fill="var(--ink)" />
                <path d="M 63 86 Q 74 82 85 86" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
                <path
                  d="M 52 84 C 54 102, 94 102, 96 84"
                  fill="var(--ink)"
                  fillOpacity="0.14"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </g>

              {/* Mid 3: Thoughtful student with round glasses & collared sweater (x ~ 440) */}
              <g transform="translate(390, 90)">
                <path
                  d="M 16 205 C 18 142, 36 120, 70 120 C 104 120, 122 142, 124 205 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                />
                <circle cx="70" cy="68" r="30" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                <path
                  d="M 20 205 C 22 144, 38 122, 70 122 C 102 122, 118 144, 120 205 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                {/* Sweater stripes */}
                <path d="M 32 152 H 108 M 28 170 H 112" stroke="var(--ink)" strokeWidth="1.8" opacity="0.45" />
                <circle cx="70" cy="68" r="26" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2.6" />
                <path
                  d="M 43 60 C 44 34, 98 34, 97 62 C 88 48, 52 48, 43 60 Z"
                  fill="var(--ink)"
                />
                <circle cx="60" cy="70" r="5.5" fill="none" stroke="var(--ink)" strokeWidth="1.9" />
                <circle cx="80" cy="70" r="5.5" fill="none" stroke="var(--ink)" strokeWidth="1.9" />
                <path d="M 65.5 70 H 74.5" stroke="var(--ink)" strokeWidth="1.8" />
                <path d="M 64 83 Q 70 86 76 82" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Mid 4: Young woman with high bun & attentive smile (x ~ 620) */}
              <g transform="translate(565, 84)">
                <path
                  d="M 16 210 C 18 144, 36 122, 70 122 C 104 122, 122 144, 124 210 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                />
                <circle cx="70" cy="40" r="14" fill="var(--bg)" stroke="var(--bg)" strokeWidth="8" />
                <circle cx="70" cy="72" r="29" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                <path
                  d="M 20 210 C 22 146, 38 124, 70 124 C 102 124, 118 146, 120 210 Z"
                  fill="var(--terracotta)"
                  fillOpacity="0.22"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <circle cx="70" cy="41" r="12" fill="var(--ink)" />
                <circle cx="70" cy="72" r="26" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2.6" />
                <path
                  d="M 44 68 C 46 42, 94 42, 96 68 C 84 54, 56 54, 44 68 Z"
                  fill="var(--ink)"
                />
                <circle cx="61" cy="73" r="2.2" fill="var(--ink)" />
                <circle cx="79" cy="73" r="2.2" fill="var(--ink)" />
                <path d="M 64 84 Q 70 89 76 84" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Mid 5: Young man with wavy hair & blazer (x ~ 780) */}
              <g transform="translate(730, 82)">
                <path
                  d="M 16 212 C 18 144, 38 122, 72 122 C 106 122, 126 144, 128 212 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                />
                <circle cx="72" cy="70" r="30" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                <path
                  d="M 20 212 C 22 146, 40 124, 72 124 C 104 124, 122 146, 124 212 Z"
                  fill="var(--ink)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <path d="M 56 124 L 72 162 L 88 124" fill="var(--bg)" />
                <circle cx="72" cy="70" r="26" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2.6" />
                <path
                  d="M 44 64 C 42 32, 102 32, 100 62 C 88 46, 56 48, 44 64 Z"
                  fill="var(--ink)"
                />
                <circle cx="63" cy="71" r="2.2" fill="var(--ink)" />
                <circle cx="81" cy="71" r="2.2" fill="var(--ink)" />
                <path d="M 65 84 Q 72 88 79 84" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Mid 6: Young woman with short bob & expressive hand (x ~ 960) */}
              <g transform="translate(905, 90)">
                <path
                  d="M 16 205 C 18 140, 38 118, 72 118 C 106 118, 126 140, 128 205 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="12"
                />
                <circle cx="72" cy="68" r="31" fill="var(--bg)" stroke="var(--bg)" strokeWidth="10" />
                <path
                  d="M 20 205 C 22 142, 40 120, 72 120 C 104 120, 122 142, 124 205 Z"
                  fill="var(--surface-elevated)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <path
                  d="M 40 78 C 40 32, 104 32, 104 78 L 96 92 L 48 92 Z"
                  fill="var(--ink)"
                />
                <circle cx="72" cy="70" r="25" fill="var(--bg)" stroke="var(--ink)" strokeWidth="2.6" />
                <path
                  d="M 46 66 C 50 42, 94 42, 98 66 C 84 52, 60 52, 46 66 Z"
                  fill="var(--ink)"
                />
                <circle cx="63" cy="71" r="2.2" fill="var(--ink)" />
                <circle cx="81" cy="71" r="2.2" fill="var(--ink)" />
                <path d="M 66 83 Q 72 87 78 83" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>
          </g>

          {/* =========================================================
              LAYER 3: FOREGROUND CROWD (Bold editorial ink-line speakers)
             ========================================================= */}
          <g
            style={{
              opacity: hasEntered ? 1 : 0,
              transform: hasEntered ? "translateY(0)" : "translateY(38px)",
              transition:
                "opacity 900ms cubic-bezier(0.22, 1, 0.36, 1) 360ms, transform 950ms cubic-bezier(0.22, 1, 0.36, 1) 360ms",
            }}
          >
            <g className={hasEntered ? "animate-crowd-front" : ""}>
              {/* Front 1 (Left): Woman with curly hair holding cue card (x ~ 160) */}
              <g transform="translate(110, 114)">
                {/* Cutout halo */}
                <path
                  d="M 10 185 C 14 114, 42 94, 82 94 C 122 94, 150 114, 154 185 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <circle cx="82" cy="54" r="44" fill="var(--bg)" stroke="var(--bg)" strokeWidth="12" />
                {/* Curly hair volume */}
                <circle cx="56" cy="48" r="24" fill="var(--ink)" />
                <circle cx="108" cy="48" r="24" fill="var(--ink)" />
                <circle cx="82" cy="30" r="25" fill="var(--ink)" />
                <circle cx="52" cy="72" r="18" fill="var(--ink)" />
                <circle cx="112" cy="72" r="18" fill="var(--ink)" />
                {/* Torso */}
                <path
                  d="M 16 185 C 20 118, 44 98, 82 98 C 120 98, 144 118, 148 185 Z"
                  fill="var(--ink)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Collar accent */}
                <path
                  d="M 60 98 L 82 122 L 104 98"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                {/* Face */}
                <circle
                  cx="82"
                  cy="56"
                  r="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Eyes, Smile & Subtle Nose Pin */}
                <circle cx="72" cy="56" r="2.4" fill="var(--ink)" />
                <circle cx="92" cy="56" r="2.4" fill="var(--ink)" />
                <circle cx="87" cy="63" r="1.4" fill="var(--terracotta)" />
                <path d="M 73 70 Q 82 76 91 70" fill="none" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />
                {/* Cue card in hand */}
                <rect
                  x="104"
                  y="134"
                  width="34"
                  height="24"
                  rx="4"
                  transform="rotate(-8 104 134)"
                  fill="var(--surface-elevated)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <path d="M 111 143 L 130 140 M 112 149 L 126 147" stroke="var(--olive)" strokeWidth="1.8" strokeLinecap="round" />
              </g>

              {/* Front 2 (Center-Left): Speaker with glasses & open-palm gesture (x ~ 355) */}
              <g transform="translate(295, 102)">
                <path
                  d="M 18 198 C 22 126, 48 106, 90 106 C 132 106, 158 126, 162 198 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <circle cx="90" cy="54" r="36" fill="var(--bg)" stroke="var(--bg)" strokeWidth="12" />
                {/* Shirt */}
                <path
                  d="M 22 198 C 26 128, 50 108, 90 108 C 130 108, 154 128, 158 198 Z"
                  fill="var(--surface-elevated)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* V-neck */}
                <path d="M 68 108 L 90 138 L 112 108" fill="none" stroke="var(--ink)" strokeWidth="2.6" />
                {/* Expressive raised open hand */}
                <path
                  d="M 24 166 C 8 156, 2 142, 6 135 C 9 131, 15 135, 19 142 C 18 134, 21 128, 25 129 C 29 130, 30 137, 29 143 C 33 137, 37 135, 40 138 C 43 141, 38 152, 34 162 Z"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {/* Head */}
                <circle
                  cx="90"
                  cy="58"
                  r="30"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Hair */}
                <path
                  d="M 59 50 C 60 22, 120 22, 121 52 C 106 36, 74 38, 59 50 Z"
                  fill="var(--ink)"
                />
                {/* Glasses */}
                <rect x="68" y="51" width="17" height="13" rx="4" fill="none" stroke="var(--ink)" strokeWidth="2.2" />
                <rect x="93" y="51" width="17" height="13" rx="4" fill="none" stroke="var(--ink)" strokeWidth="2.2" />
                <path d="M 85 57 H 93" stroke="var(--ink)" strokeWidth="2.2" />
                <circle cx="76.5" cy="57.5" r="2" fill="var(--ink)" />
                <circle cx="101.5" cy="57.5" r="2" fill="var(--ink)" />
                <path d="M 81 74 Q 90 80 99 74" fill="none" stroke="var(--ink)" strokeWidth="2.3" strokeLinecap="round" />
              </g>

              {/* Front 3 (Center): Confident woman with headscarf/hijab & warm expression (x ~ 545) */}
              <g transform="translate(505, 108)">
                <path
                  d="M 14 192 C 18 122, 44 102, 86 102 C 128 102, 154 122, 158 192 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <circle cx="86" cy="58" r="36" fill="var(--bg)" stroke="var(--bg)" strokeWidth="12" />
                {/* Hijab drape & torso */}
                <path
                  d="M 18 192 C 22 124, 46 104, 86 104 C 126 104, 150 124, 154 192 Z"
                  fill="var(--olive)"
                  fillOpacity="0.28"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                <path
                  d="M 48 64 C 48 22, 124 22, 124 64 C 124 96, 114 118, 86 126 C 58 118, 48 96, 48 64 Z"
                  fill="var(--surface)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Face */}
                <ellipse
                  cx="86"
                  cy="64"
                  rx="24"
                  ry="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.6"
                />
                <circle cx="77" cy="62" r="2.3" fill="var(--ink)" />
                <circle cx="95" cy="62" r="2.3" fill="var(--ink)" />
                <path d="M 78 76 Q 86 82 94 76" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
              </g>

              {/* Front 4 (Center-Right): Young man with beard, moustache & calm gaze (x ~ 735) */}
              <g transform="translate(690, 106)">
                <path
                  d="M 16 194 C 20 124, 44 104, 84 104 C 124 104, 148 124, 152 194 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <circle cx="84" cy="54" r="35" fill="var(--bg)" stroke="var(--bg)" strokeWidth="12" />
                {/* Shirt */}
                <path
                  d="M 20 194 C 24 126, 46 106, 84 106 C 122 106, 144 126, 148 194 Z"
                  fill="var(--ink)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                <path d="M 64 106 L 84 134 L 104 106" fill="var(--bg)" />
                {/* Face */}
                <circle
                  cx="84"
                  cy="56"
                  r="29"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Neat hair */}
                <path
                  d="M 55 50 C 56 24, 112 24, 113 50 C 98 38, 70 38, 55 50 Z"
                  fill="var(--ink)"
                />
                {/* Eyes, Moustache, Stubble */}
                <circle cx="74" cy="56" r="2.3" fill="var(--ink)" />
                <circle cx="94" cy="56" r="2.3" fill="var(--ink)" />
                <path d="M 73 68 Q 84 64 95 68" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M 76 74 Q 84 79 92 74" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
              </g>

              {/* Front 5 (Right): Young woman with side-part & explaining gesture (x ~ 925) */}
              <g transform="translate(880, 112)">
                <path
                  d="M 14 188 C 18 118, 44 98, 84 98 C 124 98, 150 118, 154 188 Z"
                  fill="var(--bg)"
                  stroke="var(--bg)"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <circle cx="84" cy="56" r="35" fill="var(--bg)" stroke="var(--bg)" strokeWidth="12" />
                {/* Shoulder hair */}
                <path
                  d="M 50 56 C 48 92, 46 112, 54 122 L 114 122 C 122 112, 120 92, 118 56 Z"
                  fill="var(--ink)"
                />
                {/* Blazer / Kurti */}
                <path
                  d="M 18 188 C 22 120, 46 100, 84 100 C 122 100, 146 120, 150 188 Z"
                  fill="var(--terracotta)"
                  fillOpacity="0.24"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                {/* Face */}
                <circle
                  cx="84"
                  cy="56"
                  r="27"
                  fill="var(--bg)"
                  stroke="var(--ink)"
                  strokeWidth="2.8"
                />
                <path
                  d="M 56 54 C 58 28, 110 28, 112 54 C 98 40, 72 42, 56 54 Z"
                  fill="var(--ink)"
                />
                <circle cx="75" cy="57" r="2.3" fill="var(--ink)" />
                <circle cx="93" cy="57" r="2.3" fill="var(--ink)" />
                <path d="M 76 70 Q 84 76 92 70" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            </g>
          </g>

          {/* =========================================================
              LAYER 4: ANIMATED CHECK / VOICE NODES ON KEY CHARACTERS
             ========================================================= */}
          <CheckNode cx={165} cy={140} delayMs={620} visible={hasEntered} />
          <CheckNode cx={386} cy={112} delayMs={780} visible={hasEntered} />
          <CheckNode cx={600} cy={118} delayMs={920} visible={hasEntered} />
          <CheckNode cx={855} cy={115} delayMs={1060} visible={hasEntered} />
          <CheckNode cx={1035} cy={140} delayMs={1180} visible={hasEntered} />
        </svg>
      </div>
    </div>
  );
}
