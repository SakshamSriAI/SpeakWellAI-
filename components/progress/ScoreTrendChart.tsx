"use client";

import { useMemo, useState } from "react";
import type { ProgressTrendPoint } from "@/types/practice-ui";

interface ScoreTrendChartProps {
  points: ProgressTrendPoint[];
}

type TimeRange = "7d" | "30d" | "all";

const RANGE_OPTIONS: { value: TimeRange; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "all", label: "All" },
];

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function ScoreTrendChart({ points }: ScoreTrendChartProps) {
  const [range, setRange] = useState<TimeRange>("30d");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [referenceNowMs] = useState(() => Date.now());

  const { filteredPoints, previousDelta } = useMemo(() => {
    if (points.length === 0) {
      return { filteredPoints: [], previousDelta: null };
    }
    if (range === "all") {
      const first = points[0].overallScore;
      const last = points[points.length - 1].overallScore;
      return {
        filteredPoints: points,
        previousDelta: points.length >= 2 ? last - first : null,
      };
    }

    const days = range === "7d" ? 7 : 30;
    const cutoffMs = referenceNowMs - days * 24 * 60 * 60 * 1000;
    const prevCutoffMs = cutoffMs - days * 24 * 60 * 60 * 1000;

    const currentWindow = points.filter((p) => {
      const t = new Date(p.completedAt).getTime();
      return Number.isFinite(t) && t >= cutoffMs;
    });

    const prevWindow = points.filter((p) => {
      const t = new Date(p.completedAt).getTime();
      return Number.isFinite(t) && t >= prevCutoffMs && t < cutoffMs;
    });

    let delta: number | null = null;
    if (currentWindow.length > 0 && prevWindow.length > 0) {
      const curAvg =
        currentWindow.reduce((sum, p) => sum + p.overallScore, 0) /
        currentWindow.length;
      const prevAvg =
        prevWindow.reduce((sum, p) => sum + p.overallScore, 0) /
        prevWindow.length;
      delta = Math.round(curAvg - prevAvg);
    } else if (currentWindow.length >= 2) {
      delta =
        currentWindow[currentWindow.length - 1].overallScore -
        currentWindow[0].overallScore;
    }

    return { filteredPoints: currentWindow, previousDelta: delta };
  }, [points, range, referenceNowMs]);

  const width = 560;
  const height = 230;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 36;
  const padBottom = 34;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const coords = filteredPoints.map((point, index) => {
    const x =
      filteredPoints.length === 1
        ? padLeft + innerWidth / 2
        : padLeft + (index / (filteredPoints.length - 1)) * innerWidth;
    const clamped = Math.max(0, Math.min(100, point.overallScore));
    const y = padTop + ((100 - clamped) / 100) * innerHeight;
    return { x, y, point };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x},${padTop + innerHeight} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(" ") +
        ` L ${coords[coords.length - 1].x},${padTop + innerHeight} Z`
      : "";

  const resolvedIndex =
    coords.length === 0
      ? null
      : activeIndex !== null && activeIndex < coords.length
        ? activeIndex
        : coords.length - 1;

  const activeCoord =
    resolvedIndex !== null ? coords[resolvedIndex] ?? null : null;
  const activeSessionDelta =
    resolvedIndex !== null && resolvedIndex > 0
      ? coords[resolvedIndex].point.overallScore -
        coords[resolvedIndex - 1].point.overallScore
      : null;

  return (
    <section
      aria-label="Performance trajectory"
      className="flex flex-col justify-between rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 shadow-xs dark:border-border-paper dark:bg-surface-elevated"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#737772] uppercase dark:text-ink-secondary">
            PERFORMANCE TRAJECTORY
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-semibold text-[#161917] dark:text-ink">
              Score trend
            </h2>
            {previousDelta !== null && (
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                  previousDelta >= 0
                    ? "bg-[#EBF4F1] text-[#134E43] dark:bg-deep-green/15 dark:text-deep-green"
                    : "bg-[#F7EDE2] text-[#A15C25] dark:bg-terracotta/15 dark:text-terracotta"
                }`}
              >
                {previousDelta >= 0 ? `+${previousDelta}` : previousDelta} vs
                previous {range === "all" ? "start" : range.toUpperCase()}
              </span>
            )}
          </div>
        </div>

        <div
          role="group"
          aria-label="Score trend time range"
          className="inline-flex rounded-full border border-[#E8E1D5] bg-[#EFE9DD]/70 p-0.5 dark:border-border-paper dark:bg-bg"
        >
          {RANGE_OPTIONS.map((opt) => {
            const selected = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setRange(opt.value);
                  setActiveIndex(null);
                }}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:focus-visible:outline-deep-green ${
                  selected
                    ? "bg-[#134E43] text-[#F3EBDD] dark:bg-deep-green dark:text-[#292720]"
                    : "text-[#737772] hover:text-[#161917] dark:text-ink-secondary dark:hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {coords.length === 0 ? (
        <div className="mt-6 flex min-h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-6 py-8 text-center dark:border-border-paper dark:bg-bg/50">
          <p className="font-display text-base font-medium text-[#161917] dark:text-ink">
            {points.length === 0
              ? "No evaluated sessions yet"
              : `No evaluated sessions in the last ${range.toUpperCase()}`}
          </p>
          <p className="mt-1.5 max-w-sm text-sm text-[#737772] dark:text-ink-secondary">
            {points.length === 0
              ? "Complete a speaking session and review your feedback to see your score trend."
              : "Switch to All to view your complete speaking history."}
          </p>
        </div>
      ) : (
        <div className="mt-4 w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Interactive speaking score trend chart"
            className="h-auto w-full select-none"
          >
            <defs>
              <linearGradient
                id="scoreTrendGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#134E43"
                  stopOpacity="0.22"
                />
                <stop
                  offset="100%"
                  stopColor="#134E43"
                  stopOpacity="0.01"
                />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[25, 50, 75, 100].map((tick) => {
              const y = padTop + ((100 - tick) / 100) * innerHeight;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray={tick === 75 ? "4 4" : undefined}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#737772] font-mono text-[10px] dark:fill-ink-secondary"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {areaPath && (
              <path d={areaPath} fill="url(#scoreTrendGradient)" />
            )}

            {coords.length >= 2 && (
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
                className="text-[#134E43] dark:text-deep-green"
              />
            )}

            {/* Vertical guide line for active point */}
            {activeCoord && (
              <line
                x1={activeCoord.x}
                y1={activeCoord.y}
                x2={activeCoord.x}
                y2={padTop + innerHeight}
                stroke="currentColor"
                strokeOpacity={0.25}
                strokeDasharray="3 3"
              />
            )}

            {/* Interactive data points */}
            {coords.map((coord, idx) => {
              const isSelected = idx === resolvedIndex;
              const label = formatShortDate(coord.point.completedAt);
              return (
                <g
                  key={coord.point.sessionId}
                  tabIndex={0}
                  role="button"
                  aria-label={`Session ${idx + 1} on ${label}: score ${coord.point.overallScore} out of 100`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className="cursor-pointer focus:outline-none"
                >
                  <circle cx={coord.x} cy={coord.y} r={14} fill="transparent" />
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={isSelected ? 5.5 : 3.5}
                    className={
                      isSelected
                        ? "fill-[#134E43] stroke-[#FCFAF6] dark:fill-deep-green dark:stroke-bg"
                        : "fill-[#FCFAF6] stroke-[#134E43] dark:fill-bg dark:stroke-deep-green"
                    }
                    strokeWidth={2}
                  />
                </g>
              );
            })}

            {/* X-axis date labels */}
            {coords.map((coord, idx) => {
              const shouldShow =
                coords.length <= 5 ||
                idx === 0 ||
                idx === coords.length - 1 ||
                idx === Math.floor((coords.length - 1) / 2);
              if (!shouldShow) return null;
              return (
                <text
                  key={`x-${coord.point.sessionId}`}
                  x={coord.x}
                  y={height - 10}
                  textAnchor={
                    idx === 0 && coords.length > 1
                      ? "start"
                      : idx === coords.length - 1 && coords.length > 1
                        ? "end"
                        : "middle"
                  }
                  className="fill-[#737772] font-mono text-[10px] uppercase dark:fill-ink-secondary"
                >
                  {formatShortDate(coord.point.completedAt)}
                </text>
              );
            })}

            {/* Interactive floating tooltip */}
            {activeCoord &&
              resolvedIndex !== null &&
              (() => {
                const tooltipW = 184;
                const tooltipH = 24;
                const rawX = activeCoord.x - tooltipW / 2;
                const clampedX = Math.max(
                  padLeft,
                  Math.min(width - padRight - tooltipW, rawX),
                );
                const tooltipY = Math.max(4, activeCoord.y - 34);
                const deltaStr =
                  activeSessionDelta !== null
                    ? ` (${activeSessionDelta >= 0 ? `+${activeSessionDelta}` : activeSessionDelta})`
                    : "";
                const labelText = `${formatShortDate(activeCoord.point.completedAt)} · ${activeCoord.point.overallScore} pts${deltaStr}`;
                return (
                  <g pointerEvents="none">
                    <rect
                      x={clampedX}
                      y={tooltipY}
                      width={tooltipW}
                      height={tooltipH}
                      rx={12}
                      className="fill-[#134E43] dark:fill-deep-green"
                    />
                    <text
                      x={clampedX + tooltipW / 2}
                      y={tooltipY + 15.5}
                      textAnchor="middle"
                      className="fill-[#F3EBDD] font-mono text-[10px] font-medium dark:fill-[#292720]"
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })()}
          </svg>
        </div>
      )}
    </section>
  );
}
