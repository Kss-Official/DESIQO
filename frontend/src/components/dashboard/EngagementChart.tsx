"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Check, ChevronDown, Heart, MessageSquare, Share2 } from "lucide-react";
import { TIME_RANGE_OPTIONS, TimeRangeKey } from "./dashboardData";

interface SeriesPoint {
  label: string;
  value: number;
}

const ENGAGEMENT_SERIES: Record<
  TimeRangeKey,
  {
    label: string;
    total: string;
    likes: string;
    comments: string;
    shares: string;
    points: SeriesPoint[];
  }
> = {
  "7d": {
    label: "Last 7 Days",
    total: "412",
    likes: "286",
    comments: "74",
    shares: "52",
    points: [
      { label: "Nov 22", value: 42 },
      { label: "Nov 23", value: 58 },
      { label: "Nov 24", value: 51 },
      { label: "Nov 25", value: 64 },
      { label: "Nov 26", value: 72 },
      { label: "Nov 27", value: 61 },
      { label: "Nov 28", value: 84 },
    ],
  },
  "30d": {
    label: "Last 30 Days",
    total: "1,248",
    likes: "842",
    comments: "216",
    shares: "190",
    points: [
      { label: "Oct 29", value: 82 },
      { label: "Nov 2", value: 124 },
      { label: "Nov 6", value: 138 },
      { label: "Nov 10", value: 204 },
      { label: "Nov 14", value: 232 },
      { label: "Nov 18", value: 184 },
      { label: "Nov 22", value: 182 },
      { label: "Nov 26", value: 266 },
    ],
  },
  "90d": {
    label: "Last 90 Days",
    total: "3,890",
    likes: "2,610",
    comments: "695",
    shares: "585",
    points: [
      { label: "Sep 01", value: 290 },
      { label: "Sep 15", value: 360 },
      { label: "Oct 01", value: 410 },
      { label: "Oct 15", value: 480 },
      { label: "Nov 01", value: 540 },
      { label: "Nov 12", value: 610 },
      { label: "Nov 20", value: 590 },
      { label: "Nov 28", value: 710 },
    ],
  },
};

/**
 * Generates a smooth Catmull-Rom cubic bezier SVG path string across points.
 */
function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(i - 1, 0)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(i + 2, coords.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

interface EngagementChartCardProps {
  range?: TimeRangeKey;
  onRangeChange?: (next: TimeRangeKey) => void;
}

/**
 * Social Media Engagement summary & interactive area chart card.
 */
export function EngagementChartCard({
  range: controlledRange,
  onRangeChange,
  analytics,
  isDemo = true,
}: EngagementChartCardProps & {
  analytics?: {
    kpis?: {
      totalViews?: number;
      totalLikes?: number;
      totalComments?: number;
    };
    dailySeries?: Array<{
      date?: string;
      dateLabel?: string;
      views?: number;
      interactions?: number;
    }>;
  } | null;
  isDemo?: boolean;
} = {}) {
  const [internalRange, setInternalRange] = useState<TimeRangeKey>("30d");
  const range = controlledRange ?? internalRange;

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const baseSeries = ENGAGEMENT_SERIES[range];
  const current = useMemo(() => {
    const liveSeries = analytics?.dailySeries;
    const hasRealStats =
      Boolean(analytics?.kpis) &&
      (!isDemo ||
        (analytics?.kpis?.totalViews ?? 0) > 0 ||
        (analytics?.kpis?.totalLikes ?? 0) > 0 ||
        (analytics?.kpis?.totalComments ?? 0) > 0 ||
        (liveSeries?.some((pt) => (pt.interactions ?? 0) > 0 || (pt.views ?? 0) > 0) ??
          false));

    if (!hasRealStats) {
      return isDemo
        ? baseSeries
        : {
            ...baseSeries,
            total: "0",
            likes: "0",
            comments: "0",
            shares: "0",
            points: baseSeries.points.map((pt) => ({ ...pt, value: 0 })),
          };
    }

    const likesNum = analytics?.kpis?.totalLikes ?? 0;
    const commentsNum = analytics?.kpis?.totalComments ?? 0;
    const viewsNum = analytics?.kpis?.totalViews ?? 0;
    const totalInteractions = likesNum + commentsNum;
    const mappedPoints =
      liveSeries && liveSeries.length > 0
        ? liveSeries.map((pt) => ({
            label:
              pt.dateLabel ||
              (pt.date
                ? new Date(pt.date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                : "Day"),
            value: Number(pt.interactions ?? pt.views ?? 0),
          }))
        : baseSeries.points.map((pt) => ({ ...pt, value: 0 }));

    return {
      ...baseSeries,
      total: (totalInteractions > 0 ? totalInteractions : viewsNum).toLocaleString(
        "en-US"
      ),
      likes: likesNum.toLocaleString("en-US"),
      comments: commentsNum.toLocaleString("en-US"),
      shares: "0",
      points:
        mappedPoints.length === 1
          ? [{ label: "Start", value: 0 }, mappedPoints[0]]
          : mappedPoints,
    };
  }, [analytics, baseSeries, isDemo]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleSelectRange = (next: TimeRangeKey) => {
    if (onRangeChange) {
      onRangeChange(next);
    } else {
      setInternalRange(next);
    }
    setHoveredIdx(null);
    setDropdownOpen(false);
  };

  const chart = useMemo(() => {
    const w = 360;
    const h = 148;
    const padL = 20;
    const padR = 20;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const vals = current.points.map((p) => p.value);
    const minVal = Math.min(...vals) * 0.45;
    const maxVal = Math.max(...vals) * 1.15;

    const coords = current.points.map((pt, i) => {
      const x = padL + (i / Math.max(current.points.length - 1, 1)) * plotW;
      const ratio = (pt.value - minVal) / Math.max(maxVal - minVal, 1);
      const y = padT + plotH - ratio * plotH;
      return { ...pt, x, y };
    });

    const linePath = buildSmoothPath(coords);
    const baseY = padT + plotH;
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;

    return { w, h, padL, padR, padT, baseY, coords, linePath, areaPath };
  }, [current]);

  const activePoint = hoveredIdx !== null ? chart.coords[hoveredIdx] : null;

  return (
    <section className="min-w-0 bg-white border border-[#EEE2D2] rounded-2xl p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(89,9,7,0.03)] flex flex-col justify-between h-full">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#F2E9DC]">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#FAF2E7] text-[#590907] flex items-center justify-center shrink-0 mt-0.5">
            <BarChart3 size={16} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#4B0807] leading-tight">
              Social Media Engagement
            </h2>
            <p className="text-[11px] text-[#7A7269] mt-0.5 leading-snug">
              Overall performance across your connected accounts.
            </p>
          </div>
        </div>

        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-label="Select engagement time range"
            aria-haspopup="listbox"
            aria-expanded={dropdownOpen}
            className="inline-flex items-center gap-1.5 bg-[#FBF6EE] hover:bg-[#F5EBD9] border border-[#E7D8C3] rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#590907] outline-none cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>{current.label}</span>
            <ChevronDown
              size={12}
              className={`text-[#6B655E] transition-transform duration-150 ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Time period options"
              className="absolute right-0 mt-1.5 z-30 w-36 rounded-xl bg-[#FAF4EB] border border-[#E2D3BE] shadow-[0_10px_25px_rgba(89,9,7,0.14)] py-1 overflow-hidden"
            >
              {TIME_RANGE_OPTIONS.map((opt) => {
                const selected = range === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelectRange(opt.value)}
                    className={`w-full px-3 py-2 text-left text-[11px] flex items-center justify-between transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#590907] text-[#FAF4EB] font-bold"
                        : "text-[#4B0807] font-medium hover:bg-[#EFE2CE]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={11} strokeWidth={2.8} />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Metrics + SVG Curve */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end pt-2.5 min-w-0">
        {/* Left Totals & Breakdown */}
        <div className="sm:col-span-4 min-w-0 space-y-2">
          <div>
            <p className="text-[11px] font-medium text-[#7A7269]">
              Total Engagements
            </p>
            <p className="text-2xl sm:text-[26px] font-black text-[#4B0807] tracking-tight leading-tight mt-0.5">
              {current.total}
            </p>
          </div>

          <div className="space-y-1 pt-1 border-t border-[#F4ECE0] text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#7A7269]">
                <Heart size={12} className="text-[#9E7872]" />
                <span>Likes</span>
              </span>
              <span className="font-bold text-[#4B0807]">{current.likes}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#7A7269]">
                <MessageSquare size={12} className="text-[#9E7872]" />
                <span>Comments</span>
              </span>
              <span className="font-bold text-[#4B0807]">{current.comments}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#7A7269]">
                <Share2 size={12} className="text-[#9E7872]" />
                <span>Shares</span>
              </span>
              <span className="font-bold text-[#4B0807]">{current.shares}</span>
            </div>
          </div>
        </div>

        {/* Right Smooth Area Chart */}
        <div className="sm:col-span-8 min-w-0 relative">
          {activePoint && (
            <div className="absolute -top-2 right-1 z-10 px-2.5 py-1 rounded-lg bg-[#4B0807] text-[#FAF4EB] text-[10px] font-semibold shadow-sm pointer-events-none">
              {activePoint.label}: {activePoint.value} engagements
            </div>
          )}

          <svg
            viewBox={`0 0 ${chart.w} ${chart.h}`}
            className="w-full h-auto min-h-[116px] max-h-[160px] overflow-visible select-none"
            role="img"
            aria-label="Social media engagement trend chart"
          >
            <defs>
              <linearGradient id="engagementFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#590907" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#590907" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal subtle grid lines */}
            {[0.25, 0.55, 0.85].map((ratio, idx) => {
              const y = chart.padT + (chart.baseY - chart.padT) * ratio;
              return (
                <line
                  key={idx}
                  x1={chart.padL}
                  x2={chart.w - chart.padR}
                  y1={y}
                  y2={y}
                  stroke="#EFE6D8"
                  strokeWidth="1"
                />
              );
            })}

            {/* Area Under Curve */}
            <path d={chart.areaPath} fill="url(#engagementFill)" />

            {/* Curve Line */}
            <path
              d={chart.linePath}
              fill="none"
              stroke="#590907"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Data Points + Labels */}
            {chart.coords.map((pt, idx) => {
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
                  className="cursor-pointer"
                >
                  <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 4 : 2.8}
                    fill="#FFFFFF"
                    stroke="#590907"
                    strokeWidth={isHovered ? 2.2 : 1.7}
                  />
                  <text
                    x={pt.x}
                    y={chart.h - 6}
                    textAnchor="middle"
                    className="fill-[#8E857D] text-[8.5px] font-medium"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
