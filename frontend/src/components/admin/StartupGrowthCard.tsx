"use client";

import React, { useState } from "react";
import { BarChart3, ChevronDown, Rocket, TrendingUp, Users } from "lucide-react";
import { AdminStartupItem, AdminTimeRange } from "./adminData";

type GrowthRange = "6m" | "3m" | "12m" | "7d" | "30d" | "90d";

interface StartupGrowthCardProps {
  timeRange?: AdminTimeRange;
  customDays?: number;
  startups?: AdminStartupItem[];
  totalStartupsCount?: number;
}

interface GrowthPoint {
  month: string;
  startups: number;
  growth: number;
  startupsLabel: string;
  growthLabel: string;
}

interface RangeDataset {
  totalStartups: string;
  totalDelta: string;
  newRegistrations: string;
  newDelta: string;
  growthRate: string;
  growthDelta: string;
  points: GrowthPoint[];
}

const mapGlobalRangeToGrowth = (
  timeRange: AdminTimeRange,
  customDays: number
): GrowthRange => {
  if (timeRange === "7d") return "7d";
  if (timeRange === "30d") return "30d";
  if (timeRange === "90d") return "90d";
  if (timeRange === "custom") {
    if (customDays <= 10) return "7d";
    if (customDays <= 45) return "30d";
    return "90d";
  }
  return "6m";
};

function formatCompactCount(val: number): string {
  if (val >= 1000) {
    return `${(val / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return String(val);
}

/**
 * Renders the Startup Growth overview card displaying both Startups (bars)
 * and Growth (trend line + area) data with KPI highlights, legend, and tooltips.
 */
export function StartupGrowthCard({
  timeRange = "today",
  customDays = 7,
  startups,
  totalStartupsCount,
}: StartupGrowthCardProps) {
  const [localSelection, setLocalSelection] = useState<{
    syncedTimeRange: AdminTimeRange;
    syncedCustomDays: number;
    range: GrowthRange;
  } | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [referenceNowMs] = useState<number>(() => Date.now());

  const syncedRange = mapGlobalRangeToGrowth(timeRange, customDays);
  const range =
    localSelection &&
    localSelection.syncedTimeRange === timeRange &&
    localSelection.syncedCustomDays === customDays
      ? localSelection.range
      : syncedRange;

  const data: RangeDataset = React.useMemo(() => {
    const list = startups ?? [];
    const total = totalStartupsCount ?? list.length;
    const now = referenceNowMs;
    const windowDays =
      range === "7d"
        ? 7
        : range === "30d"
          ? 30
          : range === "90d"
            ? 90
            : range === "3m"
              ? 90
              : range === "12m"
                ? 365
                : 180;
    const cutoff = now - windowDays * 24 * 60 * 60 * 1000;
    const newRegs = list.filter((s) => {
      const ts = s.createdAt ? Date.parse(s.createdAt) : Date.parse(s.registeredOn);
      return Number.isNaN(ts) ? true : ts >= cutoff;
    }).length;
    const growthPct = total > 0 ? Math.round((newRegs / total) * 100) : 0;

    const bucketMap = new Map<string, number>();
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const parsedDates = list.map((s) => {
      const ts = s.createdAt ? Date.parse(s.createdAt) : Date.parse(s.registeredOn);
      return Number.isNaN(ts) ? new Date() : new Date(ts);
    });

    if (range === "7d") {
      const keys: { key: string; startMs: number; endMs: number }[] = [];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(now);
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - i);
        const startMs = d.getTime();
        const endMs = startMs + 24 * 60 * 60 * 1000;
        const label = dayNames[d.getDay()];
        keys.push({ key: label, startMs, endMs });
        bucketMap.set(label, 0);
      }
      parsedDates.forEach((d) => {
        const ms = d.getTime();
        const match = keys.find((k) => ms >= k.startMs && ms < k.endMs);
        if (match) {
          bucketMap.set(match.key, (bucketMap.get(match.key) ?? 0) + 1);
        }
      });
    } else if (range === "30d") {
      const keys: { key: string; startMs: number; endMs: number }[] = [];
      for (let i = 3; i >= 0; i -= 1) {
        const end = new Date(now);
        end.setHours(23, 59, 59, 999);
        end.setDate(end.getDate() - i * 7);
        const start = new Date(end);
        start.setDate(start.getDate() - 7);
        const label = `Wk ${4 - i}`;
        keys.push({ key: label, startMs: start.getTime(), endMs: end.getTime() });
        bucketMap.set(label, 0);
      }
      parsedDates.forEach((d) => {
        const ms = d.getTime();
        const match = keys.find((k) => ms >= k.startMs && ms <= k.endMs);
        if (match) {
          bucketMap.set(match.key, (bucketMap.get(match.key) ?? 0) + 1);
        }
      });
    } else {
      const monthCount = range === "3m" || range === "90d" ? 3 : range === "12m" ? 12 : 6;
      for (let i = monthCount - 1; i >= 0; i -= 1) {
        const d = new Date(now);
        d.setDate(1);
        d.setMonth(d.getMonth() - i);
        const label = monthNames[d.getMonth()];
        bucketMap.set(label, 0);
      }
      parsedDates.forEach((d) => {
        const key = monthNames[d.getMonth()];
        if (bucketMap.has(key)) {
          bucketMap.set(key, (bucketMap.get(key) ?? 0) + 1);
        }
      });
    }

    const totalInBuckets = Array.from(bucketMap.values()).reduce((a, b) => a + b, 0);
    let running = Math.max(0, total - totalInBuckets);
    const points: GrowthPoint[] = Array.from(bucketMap.entries()).map(
      ([month, added]) => {
        running += added;
        return {
          month,
          startups: running,
          growth: running,
          startupsLabel: formatCompactCount(running),
          growthLabel: formatCompactCount(running),
        };
      }
    );

    return {
      totalStartups: String(total),
      totalDelta: "Live",
      newRegistrations: String(newRegs),
      newDelta: `${windowDays}d`,
      growthRate: `${growthPct}%`,
      growthDelta: `${newRegs} new`,
      points,
    };
  }, [range, startups, totalStartupsCount, referenceNowMs]);
  const points = data.points;

  // SVG chart coordinates
  const svgW = 540;
  const svgH = 212;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 30;
  const padBottom = 24;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const rawMax = Math.max(4, ...points.map((p) => Math.max(p.startups, p.growth)));
  const tickStep = Math.max(1, Math.ceil(rawMax / 4));
  const maxVal = tickStep * 4;
  const yTicks = [0, 1, 2, 3, 4].map((i) => {
    const value = i * tickStep;
    return { value, label: formatCompactCount(value) };
  });

  const yForValue = (val: number) =>
    padTop + plotH - (Math.min(maxVal, Math.max(0, val)) / maxVal) * plotH;

  const slotW = plotW / points.length;
  const barW = Math.min(44, slotW * 0.56);

  const coords = points.map((pt, idx) => {
    const cx = padLeft + slotW * idx + slotW / 2;
    const barY = yForValue(pt.startups);
    const barH = padTop + plotH - barY;
    const lineY = yForValue(pt.growth);
    return { ...pt, cx, barY, barH, lineY };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.cx.toFixed(1)} ${c.lineY.toFixed(1)}`)
    .join(" ");

  const first = coords[0];
  const last = coords[coords.length - 1];
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${last.cx.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${first.cx.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <section className="bg-white border border-[#EDE0D0] rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
          <BarChart3 size={16} className="text-[#590907]" />
          <h2>Startup Growth</h2>
        </div>

        <div className="relative">
          <select
            aria-label="Startup growth time range"
            value={range}
            onChange={(e) => {
              setLocalSelection({
                syncedTimeRange: timeRange,
                syncedCustomDays: customDays,
                range: e.target.value as GrowthRange,
              });
              setHoveredIdx(null);
            }}
            className="appearance-none rounded-full border border-[#E5D7C4] bg-[#FCF8F2] hover:bg-[#FAF1E4] pl-3.5 pr-8 py-1.5 text-[11px] font-semibold text-[#4B0807] outline-none transition-colors cursor-pointer"
          >
            <option value="6m">Last 6 Months</option>
            <option value="3m">Last 3 Months</option>
            <option value="12m">Last 12 Months</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
          </select>
          <ChevronDown
            size={12}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
          />
        </div>
      </div>

      {/* 3 Compact Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3.5">
        <div className="rounded-xl bg-[#FAF3EA] border border-[#EDE0D0] px-3.5 py-2.5">
          <Rocket size={15} className="text-[#590907]" />
          <div className="text-lg font-black text-[#4B0807] leading-tight mt-1">
            {data.totalStartups}
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] mt-0.5">
            <span className="text-[#6B655E] font-medium">Total Startups</span>
            <span className="font-bold text-[#15804B]">{data.totalDelta}</span>
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF3EA] border border-[#EDE0D0] px-3.5 py-2.5">
          <Users size={15} className="text-[#590907]" />
          <div className="text-lg font-black text-[#4B0807] leading-tight mt-1">
            {data.newRegistrations}
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] mt-0.5">
            <span className="text-[#6B655E] font-medium">New Registrations</span>
            <span className="font-bold text-[#15804B]">{data.newDelta}</span>
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF3EA] border border-[#EDE0D0] px-3.5 py-2.5">
          <TrendingUp size={15} className="text-[#590907]" />
          <div className="text-lg font-black text-[#4B0807] leading-tight mt-1">
            {data.growthRate}
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] mt-0.5">
            <span className="text-[#6B655E] font-medium">Growth Rate</span>
            <span className="font-bold text-[#15804B]">{data.growthDelta}</span>
          </div>
        </div>
      </div>

      {/* Centered Legend */}
      <div className="flex items-center justify-center gap-6 mt-4 mb-1 text-[11px] font-semibold text-[#4B0807]">
        <div className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#590907]" />
          <span>Growth</span>
        </div>
        <div className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D9B397]" />
          <span>Startups</span>
        </div>
      </div>

      {/* Combo Bar + Trend Line Chart */}
      <div className="relative w-full mt-1">
        {activePoint && (
          <div className="absolute right-2 top-0 z-10 rounded-xl bg-[#4B0807] border border-[#DFC9B5]/30 text-[#FAF4EB] px-2.5 py-1.5 text-[10px] shadow-md pointer-events-none">
            <div className="font-bold">{activePoint.month}</div>
            <div className="flex items-center gap-2 mt-0.5">
              <span>Startups: {activePoint.startups.toLocaleString()}</span>
              <span>•</span>
              <span>Growth: {activePoint.growth.toLocaleString()}</span>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label="Startup Growth chart showing Startups and Growth trends"
          className="w-full h-auto overflow-visible"
        >
          <defs>
            <linearGradient id="growthAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C88A75" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#FAF4EB" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="startupsBarFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EBD6C3" />
              <stop offset="100%" stopColor="#D9B397" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {yTicks.map((tick) => {
            const y = yForValue(tick.value);
            return (
              <g key={tick.value}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgW - padRight}
                  y2={y}
                  stroke="#EFE4D6"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#6B655E] text-[10px] font-semibold"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Shaded Growth Area */}
          {areaPath && <path d={areaPath} fill="url(#growthAreaFill)" />}

          {/* Startups Bars + Bar Value Labels */}
          {coords.map((c, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={c.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={c.cx - barW / 2}
                  y={c.barY}
                  width={barW}
                  height={Math.max(2, c.barH)}
                  rx={5}
                  fill="url(#startupsBarFill)"
                  stroke="#CFA687"
                  strokeWidth={0.7}
                  opacity={isHovered ? 1 : 0.94}
                />
                {c.barH >= 22 && (
                  <text
                    x={c.cx}
                    y={c.barY + 15}
                    textAnchor="middle"
                    className="fill-[#4B0807] text-[10px] font-bold pointer-events-none"
                  >
                    {c.startupsLabel}
                  </text>
                )}
                <text
                  x={c.cx}
                  y={padTop + plotH + 17}
                  textAnchor="middle"
                  className="fill-[#6B655E] text-[10.5px] font-semibold"
                >
                  {c.month}
                </text>
              </g>
            );
          })}

          {/* Growth Trend Line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#590907"
              strokeWidth={2.3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Growth Markers & Labels */}
          {coords.map((c, idx) => {
            const isLast = idx === coords.length - 1;
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={`${c.month}-dot`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={c.cx}
                  cy={c.lineY}
                  r={isHovered ? 5.5 : 4.2}
                  fill="#590907"
                  stroke="#FAF4EB"
                  strokeWidth={1.3}
                />
                {isLast ? (
                  <g transform={`translate(${c.cx - 21}, ${c.lineY - 26})`}>
                    <rect
                      x={0}
                      y={0}
                      width={42}
                      height={19}
                      rx={5}
                      fill="#590907"
                    />
                    <text
                      x={21}
                      y={12.8}
                      textAnchor="middle"
                      className="fill-[#FAF4EB] text-[10px] font-bold"
                    >
                      {c.growthLabel}
                    </text>
                  </g>
                ) : (
                  <text
                    x={c.cx}
                    y={c.lineY - 9}
                    textAnchor="middle"
                    className="fill-[#4B0807] text-[10px] font-semibold"
                  >
                    {c.growthLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
