"use client";

interface AudioWaveformProps {
  active: boolean;
  levels?: number[];
  label?: string;
}

const DEFAULT_BARS = [
  0.25, 0.45, 0.35, 0.7, 0.55, 0.85, 0.4, 0.75, 0.9, 0.5, 0.65, 0.35, 0.8, 0.45, 0.6, 0.3,
];

export function AudioWaveform({
  active,
  levels,
  label = "Voice waveform",
}: AudioWaveformProps) {
  const bars = levels && levels.length > 0 ? levels : DEFAULT_BARS;

  return (
    <div className="w-full py-2">
      <svg
        viewBox="0 0 320 72"
        className="h-16 w-full sm:h-20"
        role="img"
        aria-label={label}
      >
        <line
          x1="4"
          y1="36"
          x2="316"
          y2="36"
          stroke="currentColor"
          className="text-border-paper/80"
          strokeWidth="1"
        />
        {bars.map((level, index) => {
          const clamped = Math.max(0.14, Math.min(1, level));
          const height = Math.round(clamped * 58);
          const x = 10 + index * 19.2;
          const y = (72 - height) / 2;
          const fillClass = !active
            ? "fill-olive/45"
            : index % 3 === 0
              ? "fill-terracotta"
              : "fill-deep-green";

          return (
            <rect
              key={index}
              x={x}
              y={y}
              width="7"
              height={height}
              rx="3.5"
              className={`${fillClass} transition-[height,y] duration-150 ${
                active && !levels ? "animate-wave-bar" : ""
              }`}
              style={
                active && !levels
                  ? { animationDelay: `${(index % 5) * 0.14}s` }
                  : undefined
              }
            />
          );
        })}
      </svg>
    </div>
  );
}
