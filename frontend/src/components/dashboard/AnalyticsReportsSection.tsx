"use client";

import React, { useEffect, useMemo, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  BarChart3,
  Briefcase,
  Calendar,
  ChevronDown,
  Compass,
  Download,
  Eye,
  PlayCircle,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { SocialIconBadge } from "./SocialIconBadge";
import {
  DashboardSectionId,
  PostItem,
  SocialChannelItem,
  TimeRangeKey,
} from "./dashboardData";

function computeNiceYScale(
  maxVal: number,
  isPercent?: boolean
): { yMax: number; yStep: number } {
  if (isPercent) {
    if (maxVal <= 25) return { yMax: 30, yStep: 5 };
    if (maxVal <= 50) return { yMax: 50, yStep: 10 };
    return { yMax: 100, yStep: 25 };
  }
  if (maxVal <= 0) return { yMax: 40, yStep: 10 };
  const rawStep = Math.ceil(maxVal / 4);
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(1, rawStep))));
  const norm = rawStep / magnitude;
  const niceMult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const yStep = Math.max(1, niceMult * magnitude);
  const yMax = Math.max(yStep * 4, Math.ceil(maxVal / yStep) * yStep);
  return { yMax, yStep };
}

interface AnalyticsReportsSectionProps {
  timeRange: TimeRangeKey;
  onTimeRangeChange: (next: TimeRangeKey) => void;
  posts?: PostItem[];
  channels?: SocialChannelItem[];
  analytics?: {
    startupId?: string;
    kpis?: {
      totalPosts?: number;
      publishedPosts?: number;
      totalViews?: number;
      totalImpressions?: number;
      totalReach?: number;
      totalLikes?: number;
      totalComments?: number;
      engagementRate?: number;
    };
    dailySeries?: Array<{
      date?: string;
      dateLabel?: string;
      views?: number;
      likes?: number;
      comments?: number;
      interactions?: number;
      posts?: number;
      postsCreated?: number;
    }>;
    platformBreakdown?: Array<{
      platform: string;
      totalPosts?: number;
      total_posts?: number;
      publishedPosts?: number;
      totalViews?: number;
      views?: number;
      totalLikes?: number;
      totalComments?: number;
      totalInteractions?: number;
    }>;
    topPosts?: Array<{
      id: string;
      title: string;
      platform: string;
      status: string;
      campaign?: string;
      views: number;
      likes: number;
      comments: number;
      interactions: number;
      reach: number;
      impressions: number;
      engagementRate: number;
    }>;
    campaignBreakdown?: Array<{
      campaign: string;
      posts: number;
      publishedPosts?: number;
      views: number;
      likes: number;
      comments: number;
      reach: number;
      engagementRate: number;
    }>;
  } | null;
  isDemo?: boolean;
  onNavigate: (section: DashboardSectionId) => void;
  onShowToast: (msg: string) => void;
}

type TrendMetricKey = "views" | "reach" | "impressions" | "engagement";

const BASE_DAILY_VIEWS_30D = [
  19, 22, 16, 25, 31, 24, 29, 35, 28, 33, 41, 37, 30, 26, 32, 38, 34, 29, 31,
  35, 42, 39, 33, 28, 35, 40, 44, 38, 31, 18,
];

const METRIC_META: Record<
  TrendMetricKey,
  {
    label: string;
    noun: string;
    factor: number;
    yMax: number;
    yStep: number;
    isPercent?: boolean;
  }
> = {
  views: {
    label: "Views",
    noun: "views",
    factor: 1,
    yMax: 50,
    yStep: 10,
  },
  reach: {
    label: "Reach",
    noun: "reach",
    factor: 446 / 943,
    yMax: 25,
    yStep: 5,
  },
  impressions: {
    label: "Impressions",
    noun: "impressions",
    factor: 1188 / 943,
    yMax: 60,
    yStep: 15,
  },
  engagement: {
    label: "Engagement",
    noun: "engagement",
    factor: 0.56,
    yMax: 30,
    yStep: 5,
    isPercent: true,
  },
};

const TIME_SCALE_META: Record<
  TimeRangeKey,
  { label: string; daysCount: number; scale: number }
> = {
  "7d": { label: "Last 7 Days", daysCount: 7, scale: 0.28 },
  "30d": { label: "Last 30 Days", daysCount: 30, scale: 1 },
  "90d": { label: "Last 90 Days", daysCount: 90, scale: 2.8 },
};

const X_TICK_LABELS_30D: Array<{ idx: number; label: string }> = [
  { idx: 0, label: "Nov 01" },
  { idx: 4, label: "Nov 05" },
  { idx: 8, label: "Nov 09" },
  { idx: 12, label: "Nov 13" },
  { idx: 16, label: "Nov 17" },
  { idx: 20, label: "Nov 21" },
  { idx: 24, label: "Nov 25" },
  { idx: 29, label: "Nov 30" },
];

/**
 * Renders the Customer Portal Analytics & Reports dashboard with KPIs,
 * Performance Trend area/line chart, Top Performing Posts, Campaign Performance,
 * and Platform Performance summary cards.
 */
export function AnalyticsReportsSection({
  timeRange,
  onTimeRangeChange,
  posts = [],
  channels = [],
  analytics,
  isDemo = false,
  onNavigate,
  onShowToast,
}: AnalyticsReportsSectionProps) {
  const [activeMetric, setActiveMetric] = useState<TrendMetricKey>("views");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [liveAnalytics, setLiveAnalytics] = useState(analytics ?? null);

  useEffect(() => {
    if (analytics !== undefined) {
      setLiveAnalytics(analytics);
      return;
    }
    let active = true;
    fastapiFetch(`/analytics?range=${encodeURIComponent(timeRange)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setLiveAnalytics(data);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [timeRange, analytics]);

  const rangeMeta = TIME_SCALE_META[timeRange];
  const kpiScale = rangeMeta.scale;
  const resolvedAnalytics = analytics !== undefined ? analytics : liveAnalytics;
  const isRealTenant = !isDemo;

  const kpis = useMemo(() => {
    const views = resolvedAnalytics?.kpis?.totalViews ?? 0;
    const likes = resolvedAnalytics?.kpis?.totalLikes ?? 0;
    const comments = resolvedAnalytics?.kpis?.totalComments ?? 0;
    if (isRealTenant || views > 0 || likes > 0 || comments > 0) {
      const impressions =
        resolvedAnalytics?.kpis?.totalImpressions ?? Math.round(views * 1.25);
      const reach =
        resolvedAnalytics?.kpis?.totalReach ?? Math.round(views * 0.6 + likes + comments);
      const engRate =
        resolvedAnalytics?.kpis?.engagementRate ??
        (views > 0 ? Number((((likes + comments) / views) * 100).toFixed(2)) : 0);
      return {
        impressions: impressions.toLocaleString("en-US"),
        reach: reach.toLocaleString("en-US"),
        views: views.toLocaleString("en-US"),
        engagementRate: `${engRate.toFixed(2)}%`,
      };
    }
    if (timeRange === "30d") {
      return {
        impressions: "1,188",
        reach: "446",
        views: "943",
        engagementRate: "19.73%",
      };
    }
    return {
      impressions: Math.round(1188 * kpiScale).toLocaleString("en-US"),
      reach: Math.round(446 * kpiScale).toLocaleString("en-US"),
      views: Math.round(943 * kpiScale).toLocaleString("en-US"),
      engagementRate: timeRange === "7d" ? "21.40%" : "18.85%",
    };
  }, [timeRange, kpiScale, resolvedAnalytics, isRealTenant]);

  const seriesPoints = useMemo(() => {
    const metricCfg = METRIC_META[activeMetric];
    const remoteSeries = resolvedAnalytics?.dailySeries;

    if (Array.isArray(remoteSeries) && remoteSeries.length > 0 && isRealTenant) {
      return remoteSeries.map((pt, idx) => {
        const views = Number(pt.views ?? 0);
        const likes = Number(pt.likes ?? 0);
        const comments = Number(pt.comments ?? 0);
        const interactions = Number(pt.interactions ?? likes + comments);
        let value = views;
        if (activeMetric === "reach") {
          value = Math.round(views * 0.6 + interactions);
        } else if (activeMetric === "impressions") {
          value = Math.round(views * 1.25);
        } else if (activeMetric === "engagement") {
          value =
            views > 0
              ? Number(((interactions / views) * 100).toFixed(1))
              : Number(interactions.toFixed(1));
        }
        const dateLabel =
          pt.dateLabel ||
          (pt.date
            ? new Date(`${pt.date}T00:00:00`).toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
              })
            : `Day ${idx + 1}`);
        return {
          idx,
          dateLabel,
          value,
        };
      });
    }

    if (isRealTenant) {
      const today = new Date();
      const count = timeRange === "7d" ? 7 : 30;
      return Array.from({ length: count }, (_, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() - (count - 1 - idx));
        return {
          idx,
          dateLabel: d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }),
          value: 0,
        };
      });
    }

    const baseSlice =
      timeRange === "7d"
        ? BASE_DAILY_VIEWS_30D.slice(-7)
        : BASE_DAILY_VIEWS_30D;
    return baseSlice.map((val, idx) => {
      const scaledVal = metricCfg.isPercent
        ? Number((val * metricCfg.factor).toFixed(1))
        : Math.max(1, Math.round(val * metricCfg.factor));
      const dayNumber = timeRange === "7d" ? 24 + idx : idx + 1;
      const dateLabel = `Nov ${String(dayNumber).padStart(2, "0")}`;
      return {
        idx,
        dateLabel,
        value: scaledVal,
      };
    });
  }, [activeMetric, timeRange, resolvedAnalytics, isRealTenant]);

  const baseMetricCfg = METRIC_META[activeMetric];
  const metricCfg = useMemo(() => {
    if (!isRealTenant) return baseMetricCfg;
    const peak = seriesPoints.reduce((max, pt) => Math.max(max, pt.value), 0);
    const { yMax, yStep } = computeNiceYScale(peak, baseMetricCfg.isPercent);
    return { ...baseMetricCfg, yMax, yStep };
  }, [baseMetricCfg, isRealTenant, seriesPoints]);

  const subtitleSummary = useMemo(() => {
    if (isRealTenant) {
      if (activeMetric === "engagement") {
        return `Daily engagement · ${seriesPoints.length} days · ${kpis.engagementRate} avg`;
      }
      const sumVal =
        activeMetric === "views"
          ? kpis.views
          : activeMetric === "reach"
            ? kpis.reach
            : kpis.impressions;
      return `Daily ${metricCfg.noun} · ${seriesPoints.length} days · ${sumVal} total`;
    }
    if (activeMetric === "views" && timeRange === "30d") {
      return "Daily views · 30 days · 943 total";
    }
    if (activeMetric === "reach" && timeRange === "30d") {
      return "Daily reach · 30 days · 446 total";
    }
    if (activeMetric === "impressions" && timeRange === "30d") {
      return "Daily impressions · 30 days · 1,188 total";
    }
    if (activeMetric === "engagement") {
      return `Daily engagement · ${rangeMeta.daysCount} days · ${kpis.engagementRate} avg`;
    }
    const sumVal =
      activeMetric === "views"
        ? kpis.views
        : activeMetric === "reach"
          ? kpis.reach
          : kpis.impressions;
    return `Daily ${metricCfg.noun} · ${rangeMeta.daysCount} days · ${sumVal} total`;
  }, [
    isRealTenant,
    seriesPoints.length,
    activeMetric,
    timeRange,
    rangeMeta.daysCount,
    kpis,
    metricCfg.noun,
  ]);

  const topPost = useMemo(() => {
    if (!isRealTenant && posts.length === 0) return null;
    const remoteTop = resolvedAnalytics?.topPosts?.[0];
    if (remoteTop) {
      return {
        id: remoteTop.id,
        title: remoteTop.title,
        platform: remoteTop.platform,
        status: remoteTop.status,
        tag: remoteTop.campaign || "Campaign",
        viewsStr: remoteTop.views.toLocaleString("en-US"),
        reachStr: remoteTop.reach.toLocaleString("en-US"),
        impressionsStr: remoteTop.impressions.toLocaleString("en-US"),
        engagementRateStr: `${remoteTop.engagementRate.toFixed(2)}%`,
      };
    }
    if (posts.length === 0) return null;
    const rank: Record<PostItem["status"], number> = {
      published: 0,
      scheduled: 1,
      approved: 2,
      pending: 3,
      draft: 4,
      failed: 5,
    };
    const best = [...posts].sort((a, b) => {
      const diffViews = (b.viewsCount ?? 0) - (a.viewsCount ?? 0);
      if (diffViews !== 0) return diffViews;
      return (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
    })[0];
    if (!best) return null;
    const v = best.viewsCount ?? 0;
    const inter = (best.likesCount ?? 0) + (best.commentsCount ?? 0);
    return {
      id: best.id,
      title: best.title,
      platform: best.platform,
      status: best.status,
      tag: best.tag || best.campaign || "Campaign",
      viewsStr: v.toLocaleString("en-US"),
      reachStr: Math.round(v * 0.6 + inter).toLocaleString("en-US"),
      impressionsStr: Math.round(v * 1.25).toLocaleString("en-US"),
      engagementRateStr: v > 0 ? `${((inter / v) * 100).toFixed(2)}%` : "0.00%",
    };
  }, [resolvedAnalytics, posts, isRealTenant]);

  const campaignSummaryRows = useMemo(() => {
    if (!isRealTenant && posts.length === 0) {
      return null;
    }
    if (
      Array.isArray(resolvedAnalytics?.campaignBreakdown) &&
      resolvedAnalytics.campaignBreakdown.length > 0
    ) {
      return resolvedAnalytics.campaignBreakdown.map((row) => ({
        name: row.campaign,
        posts: row.posts,
        views: row.views.toLocaleString("en-US"),
        reach: row.reach.toLocaleString("en-US"),
        engagement: `${row.engagementRate.toFixed(2)}%`,
      }));
    }
    const grouped = new Map<
      string,
      { count: number; views: number; interactions: number }
    >();
    posts.forEach((p) => {
      const name = p.campaign || p.tag || "General Campaign";
      const cur = grouped.get(name) ?? { count: 0, views: 0, interactions: 0 };
      grouped.set(name, {
        count: cur.count + 1,
        views: cur.views + (p.viewsCount ?? 0),
        interactions:
          cur.interactions + (p.likesCount ?? 0) + (p.commentsCount ?? 0),
      });
    });
    return Array.from(grouped.entries()).map(([name, agg]) => ({
      name,
      posts: agg.count,
      views: agg.views.toLocaleString("en-US"),
      reach: Math.round(agg.views * 0.6 + agg.interactions).toLocaleString(
        "en-US"
      ),
      engagement:
        agg.views > 0
          ? `${((agg.interactions / agg.views) * 100).toFixed(2)}%`
          : "0.00%",
    }));
  }, [resolvedAnalytics, posts, isRealTenant]);

  const platformBreakdownCards = useMemo(() => {
    const bdMap = new Map(
      (resolvedAnalytics?.platformBreakdown || []).map((row) => [
        row.platform.toLowerCase(),
        row,
      ])
    );
    const basePlatforms: Array<{
      id: "instagram" | "facebook" | "linkedin" | "twitter";
      name: string;
    }> = [
      { id: "instagram", name: "Instagram" },
      { id: "facebook", name: "Facebook" },
      { id: "linkedin", name: "LinkedIn" },
      { id: "twitter", name: "Twitter" },
    ];
    return basePlatforms.map((plat) => {
      const ch = channels.find((c) => c.id === plat.id);
      const isConnected = Boolean(ch?.connected);
      const bd = bdMap.get(plat.id);
      const platPosts = posts.filter((p) => p.platform === plat.id);
      const totalPosts = bd
        ? Number(bd.totalPosts ?? bd.total_posts ?? platPosts.length)
        : platPosts.length;
      const rawViews = bd
        ? Number(bd.totalViews ?? bd.views ?? 0)
        : platPosts.reduce((s, p) => s + (p.viewsCount ?? 0), 0);
      const rawEngagement = bd
        ? Number(
            bd.totalInteractions ??
              (bd.totalLikes ?? 0) + (bd.totalComments ?? 0)
          )
        : platPosts.reduce(
            (s, p) => s + (p.likesCount ?? 0) + (p.commentsCount ?? 0),
            0
          );

      const viewsVal =
        rawViews > 0
          ? rawViews.toLocaleString("en-US")
          : !isRealTenant && plat.id === "instagram"
            ? kpis.views
            : "0";
      const engagementVal =
        rawEngagement > 0
          ? rawEngagement.toLocaleString("en-US")
          : !isRealTenant && plat.id === "instagram"
            ? timeRange === "30d"
              ? "88"
              : String(Math.round(88 * kpiScale))
            : "0";

      return {
        id: plat.id,
        name: plat.name,
        statusLabel: isConnected ? "Connected" : "Not Connected",
        statusClass: isConnected
          ? "bg-[#E4F7EA] text-[#15803D]"
          : "bg-[#F3F4F6] text-[#6B7280]",
        dotClass: isConnected ? "bg-[#16A34A]" : "bg-[#9CA3AF]",
        postsVal: String(totalPosts),
        postsSub: totalPosts === 1 ? "Post" : "Posts",
        viewsVal,
        engagementVal,
        icon: <SocialIconBadge id={plat.id} size="md" />,
      };
    });
  }, [resolvedAnalytics, channels, posts, isRealTenant, kpis.views, timeRange, kpiScale]);

  // Use normalized SVG coordinates + CSS percentages so plot stretches edge-to-edge on any screen
  const svgW = 1000;
  const svgH = 164;

  const plotted = seriesPoints.map((pt, idx) => {
    const xPct =
      seriesPoints.length > 1 ? (idx / (seriesPoints.length - 1)) * 100 : 50;
    const clamped = Math.min(metricCfg.yMax, Math.max(0, pt.value));
    const yPct = 100 - (clamped / metricCfg.yMax) * 100;
    const x = (xPct / 100) * svgW;
    const y = (yPct / 100) * svgH;
    return { ...pt, xPct, yPct, x, y };
  });

  const linePath = plotted
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
    .join(" ");

  const areaPath =
    plotted.length > 0
      ? `${linePath} L ${plotted[plotted.length - 1].x.toFixed(2)} ${svgH} L ${plotted[0].x.toFixed(2)} ${svgH} Z`
      : "";

  const yTicks: number[] = [];
  for (let v = 0; v <= metricCfg.yMax; v += metricCfg.yStep) {
    yTicks.push(v);
  }

  const handleExportCsv = () => {
    const escapeCsv = (val: string) =>
      /[",\r\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
    const rows = [
      ["Metric", "Value", "Period"],
      ["Impressions", kpis.impressions, rangeMeta.label],
      ["Reach", kpis.reach, rangeMeta.label],
      ["Views", kpis.views, rangeMeta.label],
      ["Engagement Rate", kpis.engagementRate, rangeMeta.label],
      [],
      ["Date", metricCfg.label],
      ...seriesPoints.map((p) => [p.dateLabel, String(p.value)]),
    ];
    const csv = rows.map((r) => r.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `desiqo-analytics-${timeRange}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast(`Exported Analytics report (${rangeMeta.label}).`);
  };

  return (
    <div className="space-y-4">
      {/* Page Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[22px] font-black text-[#4B0807] tracking-tight">
            Analytics &amp; Reports
          </h1>
          <p className="text-xs text-[#6B655E] mt-0.5">
            Understand your social media performance, audience engagement and
            campaign results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 focus-within:border-[#590907]">
            <Calendar size={13} className="text-[#4B0807] shrink-0" />
            <select
              value={timeRange}
              onChange={(e) =>
                onTimeRangeChange(e.target.value as TimeRangeKey)
              }
              aria-label="Analytics time range"
              className="appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold text-[#220709] outline-none cursor-pointer"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download size={13} />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#F5E7DA] text-[#590907] flex items-center justify-center shrink-0">
            <Eye size={17} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#7A7269]">Impressions</p>
            <p className="text-xl font-black text-[#1E0808] leading-tight mt-0.5">
              {kpis.impressions}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#F7E0D9] text-[#8B3A2B] flex items-center justify-center shrink-0">
            <Users size={17} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#7A7269]">Reach</p>
            <p className="text-xl font-black text-[#1E0808] leading-tight mt-0.5">
              {kpis.reach}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#F8EAE0] text-[#7A4B2A] flex items-center justify-center shrink-0">
            <PlayCircle size={17} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#7A7269]">Views</p>
            <p className="text-xl font-black text-[#1E0808] leading-tight mt-0.5">
              {kpis.views}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#EEE2D2] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#F5E7DA] text-[#590907] flex items-center justify-center shrink-0">
            <Briefcase size={16} />
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#7A7269]">
              Engagement Rate
            </p>
            <p className="text-xl font-black text-[#1E0808] leading-tight mt-0.5">
              {kpis.engagementRate}
            </p>
          </div>
        </div>
      </div>

      {/* Performance Trend Line & Area Graph Card (Reference Image 2) */}
      <section className="bg-white border border-[#EEE2D2] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <TrendingUp
              size={16}
              className="text-[#590907] shrink-0 mt-0.5"
            />
            <div>
              <h2 className="text-sm font-black text-[#4B0807]">
                Performance Trend
              </h2>
              <p className="text-[11px] text-[#7A7269]">
                How your content performed over time.
              </p>
            </div>
          </div>

          <div className="bg-[#FAF6EF] border border-[#EEE2D2] rounded-xl p-1 inline-flex flex-wrap items-center gap-1 max-w-full">
            {(["views", "reach", "impressions", "engagement"] as TrendMetricKey[]).map(
              (metric) => {
                const active = activeMetric === metric;
                return (
                  <button
                    key={metric}
                    type="button"
                    onClick={() => setActiveMetric(metric)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${active
                      ? "bg-[#590907] text-[#FAF4EB] shadow-2xs"
                      : "text-[#5A534C] hover:text-[#4B0807]"
                      }`}
                  >
                    {active && metric === "views" && <PlayCircle size={11} />}
                    <span>{METRIC_META[metric].label}</span>
                  </button>
                );
              }
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <p className="text-[11px] font-bold text-[#6B1D1A]">
            {subtitleSummary}
          </p>
          {hoveredIdx !== null && plotted[hoveredIdx] && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF1E4] border border-[#DFC9B5] text-[10px] font-bold text-[#4B0807]">
              {plotted[hoveredIdx].dateLabel}: {plotted[hoveredIdx].value}
              {metricCfg.isPercent ? "%" : ""} {metricCfg.noun}
            </span>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <div className="w-full min-w-[600px] flex items-start gap-2.5 pt-2 pb-1 select-none">
            {/* Y-Axis Labels */}
            <div
              className="relative w-5 shrink-0 h-[170px]"
              aria-hidden="true"
            >
              {yTicks.map((tick) => {
                const topPct =
                  ((metricCfg.yMax - tick) / metricCfg.yMax) * 100;
                return (
                  <span
                    key={tick}
                    style={{ top: `${topPct}%` }}
                    className="absolute right-0 -translate-y-1/2 text-[10px] font-medium text-[#7A7269] leading-none"
                  >
                    {tick}
                  </span>
                );
              })}
            </div>

            {/* Full-Width Responsive Plot Area & X-Axis */}
            <div className="flex-1 min-w-0 pr-1.5">
              <div className="relative w-full h-[170px]">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Performance Trend ${metricCfg.label} Chart`}
                  className="w-full h-full block overflow-visible"
                >
                  <defs>
                    <linearGradient
                      id="analyticsAreaFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#691210" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="#691210" stopOpacity="0.03" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid Lines */}
                  {yTicks.map((tick) => {
                    const y = ((metricCfg.yMax - tick) / metricCfg.yMax) * svgH;
                    return (
                      <line
                        key={tick}
                        x1={0}
                        y1={y}
                        x2={svgW}
                        y2={y}
                        stroke="#ECE0D1"
                        strokeWidth="1"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}

                  {/* Area Fill & Connected Line */}
                  {areaPath && (
                    <path d={areaPath} fill="url(#analyticsAreaFill)" />
                  )}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#691210"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>

                {/* Crisp Circular Data Point Markers */}
                {plotted.map((pt) => {
                  const isHovered = hoveredIdx === pt.idx;
                  return (
                    <button
                      key={pt.idx}
                      type="button"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      onFocus={() => setHoveredIdx(pt.idx)}
                      onBlur={() => setHoveredIdx(null)}
                      aria-label={`${pt.dateLabel}: ${pt.value}${metricCfg.isPercent ? "%" : ""} ${metricCfg.noun}`}
                      style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`block rounded-full bg-[#691210] border-[1.5px] border-white transition-all ${isHovered ? "w-2.5 h-2.5" : "w-[7px] h-[7px]"
                          }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div className="relative h-5 mt-2 w-full">
                {(plotted.length <= 8
                  ? plotted.map((p) => ({ idx: p.idx, label: p.dateLabel }))
                  : isRealTenant
                    ? [
                      0,
                      Math.floor((plotted.length - 1) * 0.25),
                      Math.floor((plotted.length - 1) * 0.5),
                      Math.floor((plotted.length - 1) * 0.75),
                      plotted.length - 1,
                    ]
                      .filter((v, i, arr) => arr.indexOf(v) === i)
                      .map((idx) => ({
                        idx,
                        label: plotted[idx]?.dateLabel || "",
                      }))
                    : X_TICK_LABELS_30D
                ).map((tick) => {
                  const targetPt = plotted[tick.idx];
                  if (!targetPt) return null;
                  const alignClass =
                    tick.idx === 0
                      ? "translate-x-0"
                      : tick.idx === plotted.length - 1
                        ? "-translate-x-full"
                        : "-translate-x-1/2";
                  return (
                    <span
                      key={tick.label}
                      style={{ left: `${targetPt.xPct}%` }}
                      className={`absolute top-0 ${alignClass} text-[10px] font-medium text-[#7A7269] whitespace-nowrap`}
                    >
                      {tick.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Middle 2-Column Row: Top Performing Posts + Campaign Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Top Performing Posts */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <Zap size={15} className="text-[#590907] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-black text-[#4B0807]">
                    Top Performing Posts
                  </h2>
                  <p className="text-[11px] text-[#7A7269]">
                    Your best performing content in the selected period.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("my-posts")}
                className="text-[11px] font-bold text-[#4B0807] hover:underline whitespace-nowrap cursor-pointer"
              >
                View All Posts →
              </button>
            </div>

            {isRealTenant && !topPost ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[#DFC9B5] bg-[#FCF9F6] p-6 text-center text-xs text-[#7A7269]">
                No posts published or created yet in this workspace.
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-[#F0E4D6] bg-[#FCF9F6] p-3.5 flex flex-col sm:flex-row gap-3.5 items-center sm:items-stretch">
                <div className="w-full sm:w-44 h-28 rounded-xl overflow-hidden bg-gradient-to-br from-[#520807] via-[#3A0504] to-[#210202] p-2.5 flex flex-col justify-between shrink-0 relative">
                  <div className="flex items-center gap-1">
                    <span className="w-3.5 h-3.5 rounded bg-white text-[#4B0807] text-[8px] font-black flex items-center justify-center">
                      {(topPost?.title || "D").charAt(0).toUpperCase()}
                    </span>
                    <span className="text-[8px] font-bold tracking-wider text-white/95 uppercase">
                      {topPost?.tag || "CAMPAIGN"}
                    </span>
                  </div>
                  <div className="my-auto">
                    <p className="text-xs font-extrabold text-[#FAF4EB] leading-tight line-clamp-2">
                      {topPost?.title || "Diwali Festival Offer"}
                    </p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#E69A2B] text-[#220709] text-[7.5px] font-extrabold uppercase">
                      {topPost?.status || "Top Performing"}
                    </span>
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 top-2.5 w-3 h-3 rounded-full bg-[#FBBF24] shadow-[0_0_8px_#F59E0B]"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div>
                    <h3 className="text-sm font-bold text-[#220709]">
                      {topPost?.title || "Diwali Festival Celebration"}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FCECF2] text-[#BE185D] text-[10px] font-semibold capitalize">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#DB2777]" />
                        <span>{topPost?.platform || "Instagram"}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E4F7EA] text-[#15803D] text-[10px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                        <span>Top Performing</span>
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 text-[11px]">
                    <div>
                      <p className="font-bold text-[#220709]">
                        {topPost?.viewsStr ?? kpis.views}
                      </p>
                      <p className="text-[10px] text-[#7A7269]">Views</p>
                    </div>
                    <div>
                      <p className="font-bold text-[#220709]">
                        {topPost?.reachStr ?? kpis.reach}
                      </p>
                      <p className="text-[10px] text-[#7A7269]">Reach</p>
                    </div>
                    <div>
                      <p className="font-bold text-[#220709]">
                        {topPost?.impressionsStr ?? kpis.impressions}
                      </p>
                      <p className="text-[10px] text-[#7A7269]">Impressions</p>
                    </div>
                    <div>
                      <p className="font-bold text-[#15803D]">
                        {topPost?.engagementRateStr ?? kpis.engagementRate}
                      </p>
                      <p className="text-[10px] text-[#7A7269]">Engagement</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Campaign Performance */}
        <section className="bg-white border border-[#EEE2D2] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <Compass size={15} className="text-[#590907] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-black text-[#4B0807]">
                  Campaign Performance
                </h2>
                <p className="text-[11px] text-[#7A7269]">
                  How your campaigns are performing.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("event-calendar")}
              className="text-[11px] font-bold text-[#4B0807] hover:underline whitespace-nowrap cursor-pointer"
            >
              View All Campaigns →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EFE4D6] text-[10px] font-semibold text-[#7A7269]">
                  <th className="py-2 pr-2">Campaign</th>
                  <th className="py-2 px-2 text-center">Posts</th>
                  <th className="py-2 px-2 text-center">Views</th>
                  <th className="py-2 px-2 text-center">Reach</th>
                  <th className="py-2 pl-2 text-right">Engagement Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4ECE0]">
                {campaignSummaryRows !== null ? (
                  campaignSummaryRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-5 text-center text-xs text-[#7A7269]"
                      >
                        No campaigns recorded yet for this workspace.
                      </td>
                    </tr>
                  ) : (
                    campaignSummaryRows.map((row) => (
                      <tr key={row.name}>
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-md bg-[#4B0807] text-[#FAF4EB] text-[10px] font-black flex items-center justify-center shrink-0">
                              {row.name.charAt(0).toUpperCase()}
                            </span>
                            <span className="font-bold text-[#220709]">
                              {row.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold">
                          {row.posts}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold">
                          {row.views}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold">
                          {row.reach}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span className="px-2 py-0.5 rounded-full bg-[#E4F7EA] text-[#15803D] text-[10px] font-bold">
                            {row.engagement}
                          </span>
                        </td>
                      </tr>
                    ))
                  )
                ) : (
                  <>
                    <tr>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-[#4B0807] flex items-center justify-center shrink-0">
                            <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
                          </span>
                          <span className="font-bold text-[#220709]">
                            Diwali Festival Celebration
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold">1</td>
                      <td className="py-2.5 px-2 text-center font-semibold">
                        {kpis.views}
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold">
                        {kpis.reach}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-[#E4F7EA] text-[#15803D] text-[10px] font-bold">
                          {kpis.engagementRate}
                        </span>
                      </td>
                    </tr>

                    <tr>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-[#EFE8FF] text-[#6D28D9] text-[10px] font-black flex items-center justify-center shrink-0">
                            H
                          </span>
                          <span className="font-bold text-[#220709]">
                            Holi Color Campaign
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">0</td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">—</td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">—</td>
                      <td className="py-2.5 pl-2 text-right">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EF] text-[#8E857D] text-[10px] font-semibold">
                          —
                        </span>
                      </td>
                    </tr>

                    <tr>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-gradient-to-b from-[#FF9933] via-white to-[#138808] border border-[#E5D7C4] flex items-center justify-center shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
                          </span>
                          <span className="font-bold text-[#220709]">
                            Republic Day Campaign
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">0</td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">—</td>
                      <td className="py-2.5 px-2 text-center text-[#7A7269]">—</td>
                      <td className="py-2.5 pl-2 text-right">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FAF6EF] text-[#8E857D] text-[10px] font-semibold">
                          —
                        </span>
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Card: Platform Performance (6 Platforms) */}
      <section className="bg-white border border-[#EEE2D2] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-2.5">
          <BarChart3 size={15} className="text-[#590907] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-black text-[#4B0807]">
              Platform Performance
            </h2>
            <p className="text-[11px] text-[#7A7269]">
              Performance summary across your connected platforms.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {platformBreakdownCards.map((plat) => (
            <div
              key={plat.id}
              className="rounded-2xl border border-[#EFE4D6] bg-[#FCF9F6] px-4 py-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {plat.icon}
                  <span className="text-xs font-bold text-[#220709]">
                    {plat.name}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${plat.statusClass}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${plat.dotClass}`}
                  />
                  <span>{plat.statusLabel}</span>
                </span>
              </div>

              <div className="grid grid-cols-3 text-center pt-1">
                <div>
                  <p className="text-xs font-black text-[#220709]">
                    {plat.postsVal}
                  </p>
                  <p className="text-[10px] text-[#7A7269]">{plat.postsSub}</p>
                </div>
                <div>
                  <p className="text-xs font-black text-[#220709]">
                    {plat.viewsVal}
                  </p>
                  <p className="text-[10px] text-[#7A7269]">Views</p>
                </div>
                <div>
                  <p className="text-xs font-black text-[#220709]">
                    {plat.engagementVal}
                  </p>
                  <p className="text-[10px] text-[#7A7269]">Engagement</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
