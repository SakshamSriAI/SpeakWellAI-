"use client";

import type { ProgressTrendPoint } from "@/types/practice-ui";
import { practiceService } from "@/lib/practice/practice-service";

interface ScoreTrendChartProps {
  points: ProgressTrendPoint[];
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function ScoreTrendChart({ points }: ScoreTrendChartProps) {
  if (points.length === 0) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-border-paper bg-bg/50 px-6 py-8 text-center">
        <p className="font-display text-base font-medium text-ink">
          No evaluated sessions yet
        </p>
        <p className="mt-1.5 max-w-sm text-sm text-ink-secondary">
          Complete a speaking session and review your feedback to see your
          overall score trend over time.
        </p>
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? padLeft + innerWidth / 2
        : padLeft + (index / (points.length - 1)) * innerWidth;
    const clampedScore = Math.max(0, Math.min(100, point.overallScore));
    const y = padTop + ((100 - clampedScore) / 100) * innerHeight;
    return { x, y, point };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPath =
    coords.length >= 2
      ? `M ${coords[0].x},${padTop + innerHeight} ` +
        coords.map((c) => `L ${c.x},${c.y}`).join(" ") +
        ` L ${coords[coords.length - 1].x},${padTop + innerHeight} Z`
      : "";

  const firstScore = points[0].overallScore;
  const latestScore = points[points.length - 1].overallScore;
  const delta = points.length >= 2 ? latestScore - firstScore : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <span>
            {points.length} completed{" "}
            {points.length === 1 ? "session" : "sessions"}
          </span>
          {delta !== null && (
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${
                delta > 0
                  ? "bg-deep-green/12 text-deep-green"
                  : delta < 0
                    ? "bg-terracotta/15 text-terracotta"
                    : "bg-surface text-ink-secondary"
              }`}
            >
              {delta > 0 ? `+${delta} pts` : delta < 0 ? `${delta} pts` : "0 pts"}{" "}
              overall
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-ink-muted">
          Scale 0–100
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Overall speaking score trend across completed sessions"
          className="h-auto w-full"
        >
          {[0, 50, 100].map((tick) => {
            const y = padTop + ((100 - tick) / 100) * innerHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeDasharray={tick === 50 ? "4 4" : undefined}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-ink-muted font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath && (
            <path
              d={areaPath}
              className="fill-deep-green/10"
            />
          )}

          {coords.length >= 2 && (
            <polyline
              fill="none"
              stroke="var(--color-deep-green)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          )}

          {coords.map(({ x, y, point }, idx) => {
            const categoryTitle = practiceService.getCategoryById(
              point.category,
            ).title;
            return (
              <g key={point.sessionId}>
                <circle
                  cx={x}
                  cy={y}
                  r={points.length === 1 ? 6 : 4.5}
                  className="fill-surface-elevated stroke-deep-green"
                  strokeWidth="2.5"
                >
                  <title>
                    {`${categoryTitle}: ${point.overallScore}/100 on ${formatShortDate(point.completedAt)}`}
                  </title>
                </circle>
                {(points.length <= 6 ||
                  idx === 0 ||
                  idx === coords.length - 1) && (
                  <text
                    x={x}
                    y={y - 10}
                    textAnchor="middle"
                    className="fill-ink font-mono text-[10px] font-medium"
                  >
                    {point.overallScore}
                  </text>
                )}
              </g>
            );
          })}

          {coords.length === 1 ? (
            <text
              x={coords[0].x}
              y={height - 10}
              textAnchor="middle"
              className="fill-ink-muted font-mono text-[10px]"
            >
              {formatShortDate(coords[0].point.completedAt)}
            </text>
          ) : (
            <>
              <text
                x={coords[0].x}
                y={height - 10}
                textAnchor="start"
                className="fill-ink-muted font-mono text-[10px]"
              >
                {formatShortDate(coords[0].point.completedAt)}
              </text>
              <text
                x={coords[coords.length - 1].x}
                y={height - 10}
                textAnchor="end"
                className="fill-ink-muted font-mono text-[10px]"
              >
                {formatShortDate(coords[coords.length - 1].point.completedAt)}
              </text>
            </>
          )}
        </svg>
      </div>

      {points.length === 1 && (
        <p className="mt-2 text-xs text-ink-muted">
          Complete one more speaking session to connect your trend line.
        </p>
      )}
    </div>
  );
}
