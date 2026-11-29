const WAVE_BARS = [
  { h: 24, tone: "olive", delay: "0s" },
  { h: 42, tone: "olive", delay: "0.15s" },
  { h: 30, tone: "terracotta", delay: "0.3s" },
  { h: 64, tone: "deep", delay: "0.45s" },
  { h: 86, tone: "deep", delay: "0.2s" },
  { h: 52, tone: "olive", delay: "0.6s" },
  { h: 94, tone: "terracotta", delay: "0.1s" },
  { h: 72, tone: "deep", delay: "0.5s" },
  { h: 44, tone: "olive", delay: "0.35s" },
  { h: 88, tone: "deep", delay: "0.7s" },
  { h: 100, tone: "terracotta", delay: "0.25s" },
  { h: 68, tone: "olive", delay: "0.55s" },
  { h: 82, tone: "deep", delay: "0.4s" },
  { h: 48, tone: "olive", delay: "0.65s" },
  { h: 92, tone: "terracotta", delay: "0.15s" },
  { h: 60, tone: "deep", delay: "0.45s" },
  { h: 76, tone: "olive", delay: "0.3s" },
  { h: 38, tone: "terracotta", delay: "0.75s" },
  { h: 58, tone: "deep", delay: "0.2s" },
  { h: 34, tone: "olive", delay: "0.5s" },
  { h: 46, tone: "olive", delay: "0.35s" },
  { h: 22, tone: "terracotta", delay: "0.6s" },
];

export function HeroWaveform() {
  return (
    <div className="relative w-full py-2">
      {/* Subtle archival baseline ruler */}
      <div
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border-paper/80"
        aria-hidden="true"
      />

      <svg
        viewBox="0 0 440 120"
        className="relative z-10 h-24 w-full sm:h-28"
        role="img"
        aria-label="Animated voice waveform illustration"
      >
        {WAVE_BARS.map((bar, index) => {
          const x = 10 + index * 19.5;
          const height = bar.h;
          const y = (120 - height) / 2;
          const fillClass =
            bar.tone === "terracotta"
              ? "fill-terracotta"
              : bar.tone === "deep"
                ? "fill-deep-green"
                : "fill-olive";

          return (
            <rect
              key={index}
              x={x}
              y={y}
              width="7"
              height={height}
              rx="3.5"
              className={`${fillClass} animate-wave-bar opacity-90`}
              style={{ animationDelay: bar.delay }}
            />
          );
        })}
      </svg>

      {/* Timecode scale underneath */}
      <div
        className="mt-1 flex items-center justify-between font-mono text-[10px] tracking-wider text-ink-secondary/80"
        aria-hidden="true"
      >
        <span>00:00</span>
        <span>00:15</span>
        <span>00:30</span>
        <span>00:42</span>
      </div>
    </div>
  );
}
