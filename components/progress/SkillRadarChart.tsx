"use client";

import { useState } from "react";
import type {
  PersonalSkillSummary,
  ProgressSkillAverage,
  ProgressSkillKey,
} from "@/types/practice-ui";

interface SkillRadarChartProps {
  skillAverages: ProgressSkillAverage[];
  skillTrends?: PersonalSkillSummary[];
  lowestSkill: {
    key: ProgressSkillKey;
    label: string;
    averageScore: number;
  } | null;
}

const AXIS_ORDER: ProgressSkillKey[] = [
  "confidence",
  "fluency",
  "clarity",
  "grammar",
  "vocabulary",
];

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleRad: number,
): { x: number; y: number } {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

export function SkillRadarChart({
  skillAverages,
  skillTrends = [],
  lowestSkill,
}: SkillRadarChartProps) {
  const [hoveredKey, setHoveredKey] = useState<ProgressSkillKey | null>(null);

  const orderedSkills = AXIS_ORDER.map((key) => {
    const found = skillAverages.find((s) => s.key === key);
    const trend = skillTrends.find((t) => t.key === key);
    const current = found?.averageScore ?? null;
    const previous =
      current !== null &&
      trend?.recentDelta !== null &&
      trend?.recentDelta !== undefined
        ? Math.max(0, Math.min(100, current - trend.recentDelta))
        : null;
    return {
      key,
      label:
        found?.label ??
        key.charAt(0).toUpperCase() + key.slice(1),
      current,
      previous,
    };
  });

  const hasCurrentData = orderedSkills.some((s) => s.current !== null);
  const hasPreviousData = orderedSkills.every((s) => s.previous !== null);

  const size = 260;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const maxR = 76;

  const angles = orderedSkills.map(
    (_, idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / orderedSkills.length,
  );

  const currentPoints = orderedSkills
    .map((skill, idx) => {
      const val = skill.current ?? 0;
      const r = (Math.max(0, Math.min(100, val)) / 100) * maxR;
      const pt = polarToCartesian(cx, cy, r, angles[idx]);
      return `${pt.x},${pt.y}`;
    })
    .join(" ");

  const previousPoints = hasPreviousData
    ? orderedSkills
        .map((skill, idx) => {
          const val = skill.previous ?? 0;
          const r = (Math.max(0, Math.min(100, val)) / 100) * maxR;
          const pt = polarToCartesian(cx, cy, r, angles[idx]);
          return `${pt.x},${pt.y}`;
        })
        .join(" ")
    : null;

  return (
    <section
      aria-label="Skill breakdown"
      className="flex flex-col justify-between rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 shadow-xs dark:border-border-paper dark:bg-surface-elevated"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#737772] uppercase dark:text-ink-secondary">
            ASSESSMENT
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-[#161917] dark:text-ink">
            Skill breakdown
          </h2>
        </div>
        <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
          5 DOMAINS
        </span>
      </div>

      {!hasCurrentData ? (
        <div className="my-6 flex min-h-[190px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-5 py-6 text-center dark:border-border-paper dark:bg-bg/50">
          <p className="font-display text-sm font-medium text-[#161917] dark:text-ink">
            Skill radar unlocks after your first evaluation
          </p>
          <p className="mt-1 text-xs text-[#737772] dark:text-ink-secondary">
            Confidence, fluency, clarity, grammar, and vocabulary will appear here.
          </p>
        </div>
      ) : (
        <div className="mt-2 flex flex-col items-center">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label="Five-domain speaking skill radar chart"
            className="h-auto w-full max-w-[250px]"
          >
            {/* Concentric pentagon grid rings */}
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const ringPts = angles
                .map((a) => {
                  const pt = polarToCartesian(cx, cy, maxR * ratio, a);
                  return `${pt.x},${pt.y}`;
                })
                .join(" ");
              return (
                <polygon
                  key={ratio}
                  points={ringPts}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeWidth={1}
                />
              );
            })}

            {/* Axis spokes & labels */}
            {orderedSkills.map((skill, idx) => {
              const outer = polarToCartesian(cx, cy, maxR, angles[idx]);
              const labelPos = polarToCartesian(cx, cy, maxR + 22, angles[idx]);
              const anchor =
                Math.abs(labelPos.x - cx) < 10
                  ? "middle"
                  : labelPos.x > cx
                    ? "start"
                    : "end";
              return (
                <g key={skill.key}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="currentColor"
                    strokeOpacity={0.14}
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 3}
                    textAnchor={anchor}
                    className={`font-mono text-[9px] uppercase ${
                      hoveredKey === skill.key
                        ? "fill-[#134E43] font-semibold dark:fill-deep-green"
                        : "fill-[#737772] dark:fill-ink-secondary"
                    }`}
                  >
                    {skill.label}
                  </text>
                </g>
              );
            })}

            {/* Previous period dashed polygon */}
            {previousPoints && (
              <polygon
                points={previousPoints}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.45}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
            )}

            {/* Current period polygon */}
            <polygon
              points={currentPoints}
              fill="currentColor"
              fillOpacity={0.16}
              stroke="currentColor"
              strokeWidth={2}
              className="text-[#134E43] dark:text-deep-green"
            />

            {/* Interactive vertices */}
            {orderedSkills.map((skill, idx) => {
              const r =
                (Math.max(0, Math.min(100, skill.current ?? 0)) / 100) * maxR;
              const pt = polarToCartesian(cx, cy, r, angles[idx]);
              return (
                <circle
                  key={`pt-${skill.key}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredKey === skill.key ? 4.5 : 3}
                  onMouseEnter={() => setHoveredKey(skill.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="cursor-pointer fill-[#134E43] dark:fill-deep-green"
                >
                  <title>
                    {skill.label}: {skill.current ?? "—"}/100
                  </title>
                </circle>
              );
            })}
          </svg>

          <div className="mb-3 flex items-center gap-4 font-mono text-[10px] text-[#737772] dark:text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-[#134E43] dark:bg-deep-green" />
              Current
            </span>
            {hasPreviousData && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-[#737772] dark:border-ink-secondary" />
                Previous
              </span>
            )}
          </div>
        </div>
      )}

      {/* Numerical Breakdown List */}
      <div className="divide-y divide-[#E8E1D5]/70 border-t border-[#E8E1D5]/80 dark:divide-border-paper/60 dark:border-border-paper/70">
        {orderedSkills.map((skill) => {
          const isLowest = lowestSkill?.key === skill.key;
          return (
            <div
              key={skill.key}
              onMouseEnter={() => setHoveredKey(skill.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className="flex items-center justify-between py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#161917] dark:text-ink">
                  {skill.label}
                </span>
                {isLowest && (
                  <span className="rounded bg-[#F7EDE2] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#A15C25] uppercase dark:bg-terracotta/15 dark:text-terracotta">
                    Improve
                  </span>
                )}
              </div>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isLowest
                    ? "text-[#A15C25] dark:text-terracotta"
                    : "text-[#161917] dark:text-ink"
                }`}
              >
                {skill.current !== null ? skill.current : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
