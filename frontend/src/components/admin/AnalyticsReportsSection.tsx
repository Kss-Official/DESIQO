"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  BarChart2,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  Megaphone,
  Printer,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { fastapiFetch } from "@/lib/api/fastapi";
import { SocialIconBadge, PlatformId } from "@/components/dashboard/SocialIconBadge";
import {
  AdminCampaignReportRow,
  AdminPlatformSummaryRow,
} from "./adminData";
import { printAnalyticsReportPdf } from "./analyticsPrintReport";

interface AnalyticsReportsSectionProps {
  onShowToast: (msg: string) => void;
}

type TrendMetricKey = "views" | "reach" | "impressions" | "engagement";
type ComparisonMetricKey = "reach" | "views" | "impressions" | "published";

interface TrendPoint {
  dateLabel: string;
  fullDate: string;
  value: number;
  formatted: string;
}

const TREND_SERIES: Record<
  TrendMetricKey,
  { label: string; unitLabel: string; maxY: number; points: TrendPoint[] }
> = {
  views: {
    label: "Views",
    unitLabel: "Views",
    maxY: 10000,
    points: [
      { dateLabel: "03 Nov", fullDate: "03 Nov 2026", value: 1850, formatted: "1,850" },
      { dateLabel: "06 Nov", fullDate: "06 Nov 2026", value: 3320, formatted: "3,320" },
      { dateLabel: "09 Nov", fullDate: "09 Nov 2026", value: 4080, formatted: "4,080" },
      { dateLabel: "12 Nov", fullDate: "12 Nov 2026", value: 2640, formatted: "2,640" },
      { dateLabel: "15 Nov", fullDate: "15 Nov 2026", value: 4460, formatted: "4,460" },
      { dateLabel: "18 Nov", fullDate: "18 Nov 2026", value: 4120, formatted: "4,120" },
      { dateLabel: "21 Nov", fullDate: "21 Nov 2026", value: 3860, formatted: "3,860" },
      { dateLabel: "24 Nov", fullDate: "24 Nov 2026", value: 4840, formatted: "4,840" },
      { dateLabel: "27 Nov", fullDate: "27 Nov 2026", value: 6020, formatted: "6,020" },
      { dateLabel: "30 Nov", fullDate: "30 Nov 2026", value: 8420, formatted: "8,420" },
    ],
  },
  reach: {
    label: "Reach",
    unitLabel: "Reach",
    maxY: 10000,
    points: [
      { dateLabel: "03 Nov", fullDate: "03 Nov 2026", value: 1420, formatted: "1,420" },
      { dateLabel: "06 Nov", fullDate: "06 Nov 2026", value: 2480, formatted: "2,480" },
      { dateLabel: "09 Nov", fullDate: "09 Nov 2026", value: 3150, formatted: "3,150" },
      { dateLabel: "12 Nov", fullDate: "12 Nov 2026", value: 2310, formatted: "2,310" },
      { dateLabel: "15 Nov", fullDate: "15 Nov 2026", value: 3740, formatted: "3,740" },
      { dateLabel: "18 Nov", fullDate: "18 Nov 2026", value: 3520, formatted: "3,520" },
      { dateLabel: "21 Nov", fullDate: "21 Nov 2026", value: 3290, formatted: "3,290" },
      { dateLabel: "24 Nov", fullDate: "24 Nov 2026", value: 4380, formatted: "4,380" },
      { dateLabel: "27 Nov", fullDate: "27 Nov 2026", value: 5610, formatted: "5,610" },
      { dateLabel: "30 Nov", fullDate: "30 Nov 2026", value: 7180, formatted: "7,180" },
    ],
  },
  impressions: {
    label: "Impressions",
    unitLabel: "Impressions",
    maxY: 10000,
    points: [
      { dateLabel: "03 Nov", fullDate: "03 Nov 2026", value: 2640, formatted: "2,640" },
      { dateLabel: "06 Nov", fullDate: "06 Nov 2026", value: 4120, formatted: "4,120" },
      { dateLabel: "09 Nov", fullDate: "09 Nov 2026", value: 5280, formatted: "5,280" },
      { dateLabel: "12 Nov", fullDate: "12 Nov 2026", value: 3890, formatted: "3,890" },
      { dateLabel: "15 Nov", fullDate: "15 Nov 2026", value: 5920, formatted: "5,920" },
      { dateLabel: "18 Nov", fullDate: "18 Nov 2026", value: 5610, formatted: "5,610" },
      { dateLabel: "21 Nov", fullDate: "21 Nov 2026", value: 5440, formatted: "5,440" },
      { dateLabel: "24 Nov", fullDate: "24 Nov 2026", value: 6820, formatted: "6,820" },
      { dateLabel: "27 Nov", fullDate: "27 Nov 2026", value: 8140, formatted: "8,140" },
      { dateLabel: "30 Nov", fullDate: "30 Nov 2026", value: 9480, formatted: "9,480" },
    ],
  },
  engagement: {
    label: "Engagement",
    unitLabel: "Engagements",
    maxY: 10000,
    points: [
      { dateLabel: "03 Nov", fullDate: "03 Nov 2026", value: 980, formatted: "980" },
      { dateLabel: "06 Nov", fullDate: "06 Nov 2026", value: 1640, formatted: "1,640" },
      { dateLabel: "09 Nov", fullDate: "09 Nov 2026", value: 2120, formatted: "2,120" },
      { dateLabel: "12 Nov", fullDate: "12 Nov 2026", value: 1750, formatted: "1,750" },
      { dateLabel: "15 Nov", fullDate: "15 Nov 2026", value: 2490, formatted: "2,490" },
      { dateLabel: "18 Nov", fullDate: "18 Nov 2026", value: 2380, formatted: "2,380" },
      { dateLabel: "21 Nov", fullDate: "21 Nov 2026", value: 2290, formatted: "2,290" },
      { dateLabel: "24 Nov", fullDate: "24 Nov 2026", value: 2940, formatted: "2,940" },
      { dateLabel: "27 Nov", fullDate: "27 Nov 2026", value: 3680, formatted: "3,680" },
      { dateLabel: "30 Nov", fullDate: "30 Nov 2026", value: 4520, formatted: "4,520" },
    ],
  },
};

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const CAMPAIGN_STATUS_STYLE: Record<
  AdminCampaignReportRow["status"],
  { wrap: string; dot: string }
> = {
  Active: {
    wrap: "bg-[#DCF5E6] text-[#15803D]",
    dot: "bg-[#16A34A]",
  },
  Scheduled: {
    wrap: "bg-[#FEF2C7] text-[#B45309]",
    dot: "bg-[#D97706]",
  },
  Completed: {
    wrap: "bg-[#EFEAE2] text-[#5B534B]",
    dot: "bg-[#7D746B]",
  },
};

/**
 * Renders the Admin Portal Analytics & Reports section matching the reference
 * layout: Performance Overview KPIs, Content Performance Trend curve,
 * Platform Performance Comparison bars, Platform Performance Summary table,
 * and Campaign Performance Report table.
 */
export function AnalyticsReportsSection({
  onShowToast,
}: AnalyticsReportsSectionProps) {
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  const [analyticsRange, setAnalyticsRange] = useState<"7d" | "30d" | "90d">("30d");
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("views");
  const [comparisonMetric, setComparisonMetric] =
    useState<ComparisonMetricKey>("reach");
  const [openMenu, setOpenMenu] = useState<"trend" | "comparison" | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showAllCampaigns, setShowAllCampaigns] = useState(false);
  const [selectedCampaign, setSelectedCampaign] =
    useState<AdminCampaignReportRow | null>(null);

  const [liveData, setLiveData] = useState<{
    kpis?: {
      totalPosts: number;
      publishedPosts: number;
      publishSuccessRate: number;
      totalViews: number;
      totalLikes: number;
      totalComments: number;
      engagementRate: number;
    };
    dailySeries?: Array<{
      date: string;
      dateLabel: string;
      postsCreated: number;
      views: number;
      interactions: number;
    }>;
    platformSummary?: Array<{
      platform: string;
      published: number;
      views: number;
      likes: number;
      comments: number;
    }>;
    campaignReports?: Array<{
      startup_id: string;
      startup_name: string;
      campaign: string;
      posts: number;
      published: number;
      views: number;
      interactions: number;
    }>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fastapiFetch(`/admin/analytics?range=${encodeURIComponent(analyticsRange)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setLiveData(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [analyticsRange]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setSelectedCampaign(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const kpis = useMemo(() => {
    const totalPosts = liveData?.kpis?.totalPosts ?? 0;
    const publishedPosts = liveData?.kpis?.publishedPosts ?? 0;
    const publishSuccessRate = liveData?.kpis?.publishSuccessRate ?? 0;
    const totalViews = liveData?.kpis?.totalViews ?? 0;
    const totalLikes = liveData?.kpis?.totalLikes ?? 0;
    const totalComments = liveData?.kpis?.totalComments ?? 0;
    const totalReach = Math.round(totalViews * 0.6 + totalLikes + totalComments);
    const engagementRate = liveData?.kpis?.engagementRate ?? 0;
    return {
      totalPosts,
      publishedPosts,
      publishSuccessRate,
      totalReach,
      engagementRate,
    };
  }, [liveData]);

  // Chart calculations (SVG viewBox 600x215)
  const chartW = 600;
  const chartH = 215;
  const padL = 36;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const activeSeries = useMemo(() => {
    const unitMap: Record<TrendMetricKey, { label: string; unitLabel: string }> = {
      views: { label: "Views", unitLabel: "Views" },
      reach: { label: "Reach", unitLabel: "Reach" },
      impressions: { label: "Impressions", unitLabel: "Impressions" },
      engagement: { label: "Engagement", unitLabel: "Engagements" },
    };
    const raw = liveData?.dailySeries ?? [];
    const points: TrendPoint[] =
      raw.length > 0
        ? raw.map((pt) => {
            const val =
              trendMetric === "views"
                ? pt.views
                : trendMetric === "reach"
                  ? Math.round(pt.views * 0.6 + pt.interactions)
                  : trendMetric === "impressions"
                    ? Math.round(pt.views * 1.25)
                    : pt.interactions;
            return {
              dateLabel: pt.dateLabel || pt.date,
              fullDate: pt.date,
              value: val,
              formatted: val.toLocaleString("en-US"),
            };
          })
        : [
            {
              dateLabel: "Today",
              fullDate: new Date().toISOString().slice(0, 10),
              value: 0,
              formatted: "0",
            },
          ];
    const maxVal = Math.max(10, ...points.map((p) => p.value));
    const maxY = Math.ceil(maxVal * 1.2);
    return {
      ...unitMap[trendMetric],
      maxY,
      points,
    };
  }, [liveData, trendMetric]);

  const coords = useMemo(() => {
    const count = activeSeries.points.length;
    return activeSeries.points.map((pt, idx) => {
      const x =
        count === 1
          ? padL + plotW / 2
          : padL + (idx / Math.max(1, count - 1)) * plotW;
      const ratio = Math.min(1, Math.max(0, pt.value / Math.max(1, activeSeries.maxY)));
      const y = padT + plotH - ratio * plotH;
      return { x, y, point: pt };
    });
  }, [activeSeries, plotW, plotH]);

  const linePath = useMemo(() => buildSmoothPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (coords.length === 0) return "";
    const baselineY = padT + plotH;
    return `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  }, [linePath, coords, plotH]);

  const highlightedIdx = hoveredIdx ?? coords.length - 1;
  const activeCoord = coords[highlightedIdx] ?? coords[coords.length - 1];

  const platformSummaryRows = useMemo<AdminPlatformSummaryRow[]>(() => {
    const byPlat = new Map(
      (liveData?.platformSummary ?? []).map((r) => [r.platform.toLowerCase(), r])
    );
    const ordered: Array<{ id: PlatformId; label: string }> = [
      { id: "instagram", label: "Instagram" },
      { id: "facebook", label: "Facebook" },
      { id: "linkedin", label: "LinkedIn" },
      { id: "twitter", label: "Twitter" },
    ];
    return ordered.map((item) => {
      const row = byPlat.get(item.id);
      const published = Number(row?.published ?? 0);
      const views = Number(row?.views ?? 0);
      const interactions = Number(row?.likes ?? 0) + Number(row?.comments ?? 0);
      const reach = Math.round(views * 0.6 + interactions);
      const impressions = Math.round(views * 1.25);
      const engagementRate =
        views > 0 ? `${((interactions / views) * 100).toFixed(1)}%` : "0.0%";
      return {
        id: item.id,
        platform: item.label,
        published,
        views,
        reach,
        impressions,
        engagementRate,
      };
    });
  }, [liveData]);

  const campaignReportRows = useMemo<AdminCampaignReportRow[]>(() => {
    return (liveData?.campaignReports ?? []).map((r, idx) => {
      const reach = Math.round(r.views * 0.6 + r.interactions);
      const eng =
        r.views > 0
          ? `${((r.interactions / r.views) * 100).toFixed(1)}%`
          : "0.0%";
      return {
        id: `${r.startup_id}-${idx}`,
        campaign: r.campaign || "Campaign",
        startup: r.startup_name || r.startup_id,
        avatarBg: "bg-[#590907] text-white",
        status: r.published > 0 ? "Active" : "Scheduled",
        posts: Number(r.posts ?? 0),
        published: Number(r.published ?? 0),
        reach,
        engagement: eng,
        duration:
          analyticsRange === "7d"
            ? "Last 7 Days"
            : analyticsRange === "90d"
              ? "Last 90 Days"
              : "Last 30 Days",
      };
    });
  }, [liveData, analyticsRange]);

  // Platform comparison bars
  const comparisonRows = useMemo(() => {
    const total = platformSummaryRows.reduce(
      (sum, row) => sum + row[comparisonMetric],
      0
    );
    const maxVal = Math.max(
      1,
      ...platformSummaryRows.map((r) => r[comparisonMetric])
    );
    return platformSummaryRows.map((row) => {
      const val = row[comparisonMetric];
      const sharePct = total > 0 ? ((val / total) * 100).toFixed(1) : "0.0";
      const barPct = Math.round((val / maxVal) * 100);
      return {
        ...row,
        val,
        sharePct,
        barPct: val > 0 ? Math.max(12, Math.min(100, Math.round(barPct * 0.85))) : 0,
      };
    });
  }, [comparisonMetric, platformSummaryRows]);

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push("Section,Metric / Name,Startup / Platform,Value,Details");
    lines.push(`Overview,Total Posts,All Startups,${kpis.totalPosts},`);
    lines.push(`Overview,Published Posts,All Startups,${kpis.publishedPosts},`);
    lines.push(
      `Overview,Publish Success Rate,All Startups,${kpis.publishSuccessRate.toFixed(1)}%,`
    );
    lines.push(`Overview,Total Reach,All Startups,${kpis.totalReach},`);
    lines.push(
      `Overview,Engagement Rate,All Startups,${kpis.engagementRate.toFixed(1)}%,`
    );
    platformSummaryRows.forEach((p) => {
      lines.push(
        `Platform Summary,${p.platform},${p.published} published,${p.reach} reach,"Views: ${p.views}, Impressions: ${p.impressions}, Engagement: ${p.engagementRate}"`
      );
    });
    campaignReportRows.forEach((c) => {
      lines.push(
        `Campaign Report,${c.campaign},${c.startup},${c.reach} reach,"Status: ${c.status}, Posts: ${c.published}/${c.posts}, Engagement: ${c.engagement}"`
      );
    });

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "desiqo-analytics-report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast("Exported Analytics & Reports summary to CSV.");
  };

  const handlePrintPdf = () => {
    printAnalyticsReportPdf({
      kpis,
      trendMetricLabel: activeSeries.label,
      trendUnitLabel: activeSeries.unitLabel,
      trendMaxY: activeSeries.maxY,
      trendCoords: coords.map((c) => ({
        x: c.x,
        y: c.y,
        dateLabel: c.point.dateLabel,
        fullDate: c.point.fullDate,
        formatted: c.point.formatted,
      })),
      trendLinePath: linePath,
      trendAreaPath: areaPath,
      highlightIndex: highlightedIdx,
      comparisonMetricLabel: comparisonMetric,
      comparisonRows,
      platformSummary: platformSummaryRows,
      campaigns: campaignReportRows,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
            Analytics &amp; Reports
          </h1>
          <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
            Monitor startup growth, social media performance, content engagement
            and campaign results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <div className="relative">
            <select
              aria-label="Analytics date range"
              value={analyticsRange}
              onChange={(e) =>
                setAnalyticsRange(e.target.value as "7d" | "30d" | "90d")
              }
              className="appearance-none rounded-xl border border-[#E5D7C4] bg-white pl-3 pr-8 py-2 text-xs font-bold text-[#220709] outline-none cursor-pointer"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D746B] pointer-events-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E5D7C4] hover:bg-[#FAF4EB] text-[#220709] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Download size={13} className="text-[#590907]" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Printer size={13} />
            <span>Print / PDF Report</span>
          </button>
        </div>
      </div>

      {/* Performance Overview */}
      <div className="space-y-2.5 print:break-inside-avoid">
        <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#590907]">
          <BarChart2 size={15} />
          <span>Performance Overview</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 print:grid-cols-5 gap-3.5 print:gap-2">
          {/* Total Posts */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 print:px-2.5 print:py-2.5 flex items-center gap-3.5 print:gap-2 shadow-2xs min-w-0">
            <div className="w-10 h-10 print:w-7 print:h-7 rounded-full bg-[#FDEEEF] text-[#9E2A3B] flex items-center justify-center shrink-0">
              <Archive size={17} className="print:w-3.5 print:h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] print:text-[9.5px] font-semibold text-[#6B655E] leading-tight">
                Total Posts
              </div>
              <div className="text-[22px] print:text-[15px] font-black text-[#4B0807] leading-tight mt-0.5">
                {kpis.totalPosts}
              </div>
            </div>
          </div>

          {/* Published Posts */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 print:px-2.5 print:py-2.5 flex items-center gap-3.5 print:gap-2 shadow-2xs min-w-0">
            <div className="w-10 h-10 print:w-7 print:h-7 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
              <ImageIcon size={17} className="print:w-3.5 print:h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] print:text-[9.5px] font-semibold text-[#6B655E] leading-tight">
                Published Posts
              </div>
              <div className="text-[22px] print:text-[15px] font-black text-[#4B0807] leading-tight mt-0.5">
                {kpis.publishedPosts}
              </div>
            </div>
          </div>

          {/* Publish Success Rate */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 print:px-2.5 print:py-2.5 flex items-center gap-3.5 print:gap-2 shadow-2xs min-w-0">
            <div className="w-10 h-10 print:w-7 print:h-7 rounded-full bg-[#FEF4D6] text-[#D97706] flex items-center justify-center shrink-0">
              <CheckCircle2 size={17} className="print:w-3.5 print:h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] print:text-[9.5px] font-semibold text-[#6B655E] leading-tight">
                Publish Success Rate
              </div>
              <div className="text-[22px] print:text-[15px] font-black text-[#4B0807] leading-tight mt-0.5">
                {kpis.publishSuccessRate.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Total Reach */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 print:px-2.5 print:py-2.5 flex items-center gap-3.5 print:gap-2 shadow-2xs min-w-0">
            <div className="w-10 h-10 print:w-7 print:h-7 rounded-full bg-[#F2ECFE] text-[#6D28D9] flex items-center justify-center shrink-0">
              <Megaphone size={17} className="print:w-3.5 print:h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] print:text-[9.5px] font-semibold text-[#6B655E] leading-tight">
                Total Reach
              </div>
              <div className="text-[22px] print:text-[15px] font-black text-[#4B0807] leading-tight mt-0.5">
                {kpis.totalReach.toLocaleString("en-US")}
              </div>
            </div>
          </div>

          {/* Engagement Rate */}
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 print:px-2.5 print:py-2.5 flex items-center gap-3.5 print:gap-2 shadow-2xs min-w-0">
            <div className="w-10 h-10 print:w-7 print:h-7 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
              <Users size={17} className="print:w-3.5 print:h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] print:text-[9.5px] font-semibold text-[#6B655E] leading-tight">
                Engagement Rate
              </div>
              <div className="text-[22px] print:text-[15px] font-black text-[#4B0807] leading-tight mt-0.5">
                {kpis.engagementRate.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row: Content Performance Trend + Platform Performance Comparison */}
      <div
        ref={dropdownContainerRef}
        className="grid grid-cols-1 xl:grid-cols-12 print:grid-cols-12 gap-4"
      >
        {/* Left: Content Performance Trend */}
        <div className="xl:col-span-7 print:col-span-7 print:break-inside-avoid bg-white border border-[#EDE0D0] rounded-2xl p-4 print:p-3.5 shadow-2xs flex flex-col justify-between gap-3.5 print:gap-2">
          <div className="flex flex-wrap print:flex-nowrap items-start justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <TrendingUp size={16} className="text-[#590907] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-[15px] print:text-[13px] font-extrabold text-[#590907] leading-snug">
                  Content Performance Trend
                </h2>
                <p className="text-xs print:text-[10px] text-[#7D746B] mt-0.5">
                  Performance over time for the selected period.
                </p>
              </div>
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === "trend"}
                onClick={() =>
                  setOpenMenu((prev) => (prev === "trend" ? null : "trend"))
                }
                className="min-w-[118px] print:min-w-0 px-3 print:px-2.5 py-1.5 print:py-1 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs print:text-[10px] font-semibold text-[#220709] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>{activeSeries.label}</span>
                <ChevronDown size={13} className="text-[#7D746B] print:hidden" />
              </button>

              {openMenu === "trend" && (
                <ul
                  role="listbox"
                  className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 w-36 rounded-2xl bg-white border border-[#E5D7C4] shadow-lg py-1.5"
                >
                  {(
                    [
                      { key: "views", label: "Views" },
                      { key: "reach", label: "Reach" },
                      { key: "impressions", label: "Impressions" },
                      { key: "engagement", label: "Engagement" },
                    ] as const
                  ).map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => {
                          setTrendMetric(item.key);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                          trendMetric === item.key
                            ? "bg-[#FAF3EA] text-[#590907] font-bold"
                            : "text-[#220709] hover:bg-[#FCF8F2]"
                        }`}
                      >
                        <span>{item.label}</span>
                        {trendMetric === item.key && (
                          <Check size={12} className="text-[#590907]" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Smooth SVG Area Curve */}
          <div className="relative w-full">
            {activeCoord && (
              <div className="flex justify-end mb-1.5 pr-2">
                <div className="rounded-xl border border-[#EDE0D0] bg-white px-3 py-1.5 shadow-sm text-center">
                  <div className="text-xs font-black text-[#4B0807] leading-tight">
                    {activeCoord.point.formatted} {activeSeries.unitLabel}
                  </div>
                  <div className="text-[10px] text-[#7D746B] mt-0.5">
                    {activeCoord.point.fullDate}
                  </div>
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Content Performance Trend Line Chart"
            >
              <defs>
                <linearGradient
                  id="desiqoAnalyticsGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#7B1818" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#7B1818" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid + Y-axis labels */}
              {[0, 0.2, 0.4, 0.6, 0.8, 1].map((ratio) => {
                const tick = Math.round(activeSeries.maxY * ratio);
                const y = padT + plotH - ratio * plotH;
                const label =
                  tick >= 1000
                    ? `${(tick / 1000).toFixed(tick % 1000 === 0 ? 0 : 1)}K`
                    : String(tick);
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#F3ECE3"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#8E857D] text-[9px] font-medium"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Vertical Grid */}
              {coords.map((c, idx) => (
                <line
                  key={c.point.dateLabel}
                  x1={c.x}
                  y1={padT}
                  x2={c.x}
                  y2={padT + plotH}
                  stroke={
                    idx === highlightedIdx ? "#D7C2B2" : "#F7F1E9"
                  }
                  strokeDasharray={idx === highlightedIdx ? "3 3" : undefined}
                  strokeWidth="1"
                />
              ))}

              {/* Area Fill */}
              <path d={areaPath} fill="url(#desiqoAnalyticsGrad)" />

              {/* Curve Stroke */}
              <path
                d={linePath}
                fill="none"
                stroke="#6E1312"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Interactive Data Points & X-axis labels */}
              {coords.map((c, idx) => {
                const isActive = idx === highlightedIdx;
                return (
                  <g key={c.point.dateLabel}>
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 4.5 : 3}
                      fill="#FFFFFF"
                      stroke="#6E1312"
                      strokeWidth={isActive ? 2.5 : 1.8}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                    <text
                      x={c.x}
                      y={chartH - 8}
                      textAnchor="middle"
                      className="fill-[#8E857D] text-[9px] font-medium"
                    >
                      {c.point.dateLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Platform Performance Comparison */}
        <div className="xl:col-span-5 print:col-span-5 print:break-inside-avoid bg-white border border-[#EDE0D0] rounded-2xl p-4 print:p-3.5 shadow-2xs flex flex-col justify-between gap-3.5 print:gap-2">
          <div className="flex flex-wrap print:flex-nowrap items-start justify-between gap-3">
            <div className="flex items-start gap-2 min-w-0">
              <BarChart2 size={16} className="text-[#590907] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-[15px] print:text-[13px] font-extrabold text-[#590907] leading-snug">
                  Platform Performance Comparison
                </h2>
                <p className="text-xs print:text-[10px] text-[#7D746B] mt-0.5">
                  Total {comparisonMetric} across social media platforms.
                </p>
              </div>
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === "comparison"}
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "comparison" ? null : "comparison"
                  )
                }
                className="min-w-[118px] print:min-w-0 px-3 print:px-2.5 py-1.5 print:py-1 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs print:text-[10px] font-semibold text-[#220709] flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="capitalize">{comparisonMetric}</span>
                <ChevronDown size={13} className="text-[#7D746B] print:hidden" />
              </button>

              {openMenu === "comparison" && (
                <ul
                  role="listbox"
                  className="absolute left-0 sm:left-auto sm:right-0 top-[calc(100%+6px)] z-30 w-36 rounded-2xl bg-white border border-[#E5D7C4] shadow-lg py-1.5"
                >
                  {(
                    [
                      { key: "reach", label: "Reach" },
                      { key: "views", label: "Views" },
                      { key: "impressions", label: "Impressions" },
                      { key: "published", label: "Published" },
                    ] as const
                  ).map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => {
                          setComparisonMetric(item.key);
                          setOpenMenu(null);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                          comparisonMetric === item.key
                            ? "bg-[#FAF3EA] text-[#590907] font-bold"
                            : "text-[#220709] hover:bg-[#FCF8F2]"
                        }`}
                      >
                        <span>{item.label}</span>
                        {comparisonMetric === item.key && (
                          <Check size={12} className="text-[#590907]" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-3.5 print:space-y-3">
            {comparisonRows.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[88px_1fr_auto] sm:grid-cols-[110px_1fr_auto] print:grid-cols-[78px_minmax(48px,1fr)_auto] items-center gap-2 sm:gap-3 print:gap-2"
              >
                <div className="flex items-center gap-2 sm:gap-2.5 print:gap-1.5 min-w-0">
                  <SocialIconBadge id={row.id} size="sm" />
                  <span className="text-[11px] sm:text-xs print:text-[10px] font-bold text-[#220709] truncate">
                    {row.platform}
                  </span>
                </div>

                <div className="h-3 print:h-2.5 rounded-full bg-[#F5EBE0] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#590907] transition-all duration-300"
                    style={{ width: `${row.barPct}%` }}
                  />
                </div>

                <div className="text-[11px] sm:text-xs print:text-[10px] font-bold text-[#220709] whitespace-nowrap text-right min-w-[74px] sm:min-w-[92px] print:min-w-[66px]">
                  {row.val.toLocaleString()}{" "}
                  <span className="text-[#6B655E] font-medium">
                    ({row.sharePct}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Platform Performance Summary */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 print:p-3.5 shadow-2xs space-y-3.5 print:space-y-2.5 print:break-inside-avoid">
        <div className="flex items-start gap-2">
          <Lock size={15} className="text-[#590907] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-[15px] print:text-[13px] font-extrabold text-[#590907] leading-snug">
              Platform Performance Summary
            </h2>
            <p className="text-xs print:text-[10px] text-[#7D746B] mt-0.5">
              Performance metrics by social platform.
            </p>
          </div>
        </div>

        <div className="border border-[#F1E6D8] rounded-2xl overflow-x-auto print:overflow-hidden">
          <table className="w-full text-left border-collapse min-w-[640px] print:min-w-0">
            <thead>
              <tr className="bg-[#FDF4F2] border-b border-[#F3E5DE] text-[11px] print:text-[10px] font-bold text-[#590907]">
                <th className="py-3 print:py-2 pl-5 print:pl-3 pr-3 print:pr-2 whitespace-nowrap">Platform</th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Published
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Views
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Reach
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Impressions
                </th>
                <th className="py-3 print:py-2 pl-3 print:pl-2 pr-5 print:pr-3 text-right whitespace-nowrap">
                  Engagement
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6EEE4] text-xs print:text-[10.5px] bg-white">
              {platformSummaryRows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-[#FCF9F4] transition-colors"
                >
                  <td className="py-3.5 print:py-2 pl-5 print:pl-3 pr-3 print:pr-2 whitespace-nowrap">
                    <div className="inline-flex items-center gap-2.5 font-bold text-[#220709]">
                      <SocialIconBadge id={row.id} size="sm" />
                      <span>{row.platform}</span>
                    </div>
                  </td>
                  <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                    {row.published}
                  </td>
                  <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                    {row.views.toLocaleString()}
                  </td>
                  <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                    {row.reach.toLocaleString()}
                  </td>
                  <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                    {row.impressions.toLocaleString()}
                  </td>
                  <td className="py-3.5 print:py-2 pl-3 print:pl-2 pr-5 print:pr-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#DCF5E6] text-[#15803D] text-[11px] print:text-[10px] font-bold">
                      {row.engagementRate}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campaign Performance Report */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 print:p-3.5 shadow-2xs space-y-3.5 print:space-y-2.5 print:break-inside-avoid">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Megaphone size={15} className="text-[#590907] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-[15px] print:text-[13px] font-extrabold text-[#590907] leading-snug">
                Campaign Performance Report
              </h2>
              <p className="text-xs print:text-[10px] text-[#7D746B] mt-0.5">
                Campaign-wise content, publishing and engagement performance.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAllCampaigns((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs font-bold text-[#220709] transition-colors cursor-pointer whitespace-nowrap print:hidden"
          >
            <span>
              {showAllCampaigns ? "Show Top Campaigns" : "View All Campaigns"}
            </span>
            <ArrowRight size={13} className="text-[#590907]" />
          </button>
        </div>

        <div className="border border-[#F1E6D8] rounded-2xl overflow-x-auto print:overflow-hidden">
          <table className="w-full text-left border-collapse min-w-[760px] print:min-w-0">
            <thead>
              <tr className="bg-[#FDF4F2] border-b border-[#F3E5DE] text-[11px] print:text-[10px] font-bold text-[#590907]">
                <th className="py-3 print:py-2 pl-5 print:pl-3 pr-3 print:pr-2 whitespace-nowrap">Campaign</th>
                <th className="py-3 print:py-2 px-3 print:px-2 whitespace-nowrap">Startup</th>
                <th className="py-3 print:py-2 px-3 print:px-2 whitespace-nowrap">Status</th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Posts
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Published
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 text-center whitespace-nowrap">
                  Reach
                </th>
                <th className="py-3 print:py-2 px-3 print:px-2 print:pr-3 text-center print:text-right whitespace-nowrap">
                  Engagement
                </th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap print:hidden">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6EEE4] text-xs print:text-[10px] bg-white">
              {campaignReportRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-xs text-[#7D746B]"
                  >
                    No campaigns recorded for this period.
                  </td>
                </tr>
              ) : (
                campaignReportRows.map((row, idx) => {
                const badge = CAMPAIGN_STATUS_STYLE[row.status];
                const isExtraCollapsedRow = !showAllCampaigns && idx >= 3;
                return (
                  <tr
                    key={row.id}
                    className={`${
                      isExtraCollapsedRow ? "hidden print:table-row" : ""
                    } hover:bg-[#FCF9F4] transition-colors`}
                  >
                    <td className="py-3.5 print:py-2 pl-5 print:pl-3 pr-3 print:pr-2 font-bold text-[#220709] whitespace-nowrap">
                      {row.campaign}
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 whitespace-nowrap">
                      <div className="flex items-center gap-2.5 print:gap-1.5">
                        <span
                          className={`w-7 h-7 print:w-5 print:h-5 rounded-lg print:rounded-md flex items-center justify-center text-[11px] print:text-[9.5px] font-black shrink-0 ${row.avatarBg}`}
                        >
                          {row.startup.charAt(0).toUpperCase()}
                        </span>
                        <span className="font-semibold text-[#220709]">
                          {row.startup}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 print:px-2 py-0.5 rounded-full text-[11px] print:text-[9.5px] font-bold ${badge.wrap}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}
                        />
                        <span>{row.status}</span>
                      </span>
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                      {row.posts}
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-semibold text-[#220709] whitespace-nowrap">
                      {row.published}
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 text-center font-bold text-[#220709] whitespace-nowrap">
                      {row.reach.toLocaleString()}
                    </td>

                    <td className="py-3.5 print:py-2 px-3 print:px-2 print:pr-3 text-center print:text-right whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 print:px-2 py-0.5 rounded-full bg-[#DCF5E6] text-[#15803D] text-[11px] print:text-[9.5px] font-bold">
                        {row.engagement}
                      </span>
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap print:hidden">
                      <button
                        type="button"
                        onClick={() => setSelectedCampaign(row)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-[11px] font-bold text-[#220709] transition-colors cursor-pointer"
                      >
                        <span>View</span>
                        <ExternalLink size={11} className="text-[#590907]" />
                      </button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campaign Report Detail Modal */}
      {selectedCampaign && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 print:hidden"
          onClick={() => setSelectedCampaign(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Campaign performance details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#EDE0D0] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#220709]">
                  {selectedCampaign.campaign}
                </h3>
                <p className="text-xs text-[#6B655E] mt-0.5">
                  {selectedCampaign.startup} · {selectedCampaign.duration}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close campaign report modal"
                onClick={() => setSelectedCampaign(null)}
                className="w-8 h-8 rounded-xl border border-[#E5D7C4] flex items-center justify-center text-[#4B0807] hover:bg-[#FAF4EB] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="border border-[#EDE0D0] rounded-2xl p-3.5">
                <div className="text-[11px] text-[#6B655E]">Total Posts</div>
                <div className="text-lg font-black text-[#4B0807] mt-0.5">
                  {selectedCampaign.posts}
                </div>
              </div>
              <div className="border border-[#EDE0D0] rounded-2xl p-3.5">
                <div className="text-[11px] text-[#6B655E]">Published</div>
                <div className="text-lg font-black text-[#4B0807] mt-0.5">
                  {selectedCampaign.published}
                </div>
              </div>
              <div className="border border-[#EDE0D0] rounded-2xl p-3.5">
                <div className="text-[11px] text-[#6B655E]">Total Reach</div>
                <div className="text-lg font-black text-[#4B0807] mt-0.5">
                  {selectedCampaign.reach.toLocaleString()}
                </div>
              </div>
              <div className="border border-[#EDE0D0] rounded-2xl p-3.5">
                <div className="text-[11px] text-[#6B655E]">Engagement</div>
                <div className="text-lg font-black text-[#15803D] mt-0.5">
                  {selectedCampaign.engagement}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
