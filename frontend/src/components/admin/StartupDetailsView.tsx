"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart2,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  MoreHorizontal,
  MoreVertical,
  MousePointerClick,
  Pencil,
  Send,
  Share2,
  User,
  Users,
  X,
} from "lucide-react";
import { SocialIconBadge, PlatformId } from "@/components/dashboard/SocialIconBadge";
import { AdminStartupItem } from "./adminData";
import { fastapiFetch } from "@/lib/api/fastapi";

type PerformanceRange = "30d" | "7d" | "90d";

interface PerformanceDataset {
  views: string;
  reach: string;
  impressions: string;
  engagement: string;
  points: { label: string; value: number }[];
}

interface ContentActivityRow {
  id: string;
  title: string;
  platform: PlatformId;
  createdOn: string;
  status: "Published" | "Under Review";
  thumbVariant: "tips" | "brand" | "case-study";
}

interface StartupEventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  format: string;
  status: "Upcoming" | "Completed";
  summary: string;
}

interface StartupDetailsViewProps {
  startup: AdminStartupItem;
  onBack: () => void;
  onUpdateStartup: (updated: AdminStartupItem) => void;
  onToggleStatus: (id: string) => void;
  onDeleteStartup?: (id: string) => void;
  onNavigateSection: (
    section: "social-management" | "content-campaigns" | "analytics"
  ) => void;
  onShowToast: (msg: string) => void;
}

function MiniPostThumbnail({ variant }: { variant: ContentActivityRow["thumbVariant"] }) {
  if (variant === "tips") {
    return (
      <div className="w-10 h-10 rounded-lg border border-[#E5D7C4] bg-[#F8EFE2] p-1.5 flex flex-col justify-between shrink-0">
        <div className="h-1.5 w-5 rounded-full bg-[#590907]" />
        <div className="space-y-0.5">
          <div className="h-1 w-full rounded-full bg-[#C7A993]" />
          <div className="h-1 w-4 rounded-full bg-[#DFC9B5]" />
        </div>
      </div>
    );
  }
  if (variant === "brand") {
    return (
      <div className="w-10 h-10 rounded-lg border border-[#DFC9B5] bg-gradient-to-br from-[#6E3B2C] to-[#2E140E] p-1.5 flex flex-col justify-end shrink-0">
        <div className="h-1 w-6 rounded-full bg-[#FAF4EB]" />
        <div className="h-1 w-4 rounded-full bg-[#E5C9A8] mt-0.5" />
      </div>
    );
  }
  return (
    <div className="w-10 h-10 rounded-lg border border-[#2C3A4E] bg-gradient-to-br from-[#1B2B41] to-[#0D1726] p-1.5 flex flex-col justify-between shrink-0">
      <div className="flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-[#60A5FA]" />
        <span className="h-1 w-4 rounded-full bg-[#93C5FD]/70" />
      </div>
      <div className="h-2.5 w-full rounded bg-white/15" />
    </div>
  );
}

/**
 * Renders the full Startup Details sub-page when an admin clicks View
 * in the All Startups directory, matching the reference layout & palette.
 */
export function StartupDetailsView({
  startup,
  onBack,
  onUpdateStartup,
  onToggleStatus,
  onDeleteStartup,
  onNavigateSection,
  onShowToast,
}: StartupDetailsViewProps) {
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editCompany, setEditCompany] = useState(startup.company);
  const [editIndustry, setEditIndustry] = useState(
    startup.industry || "Brand Design & Digital Commerce"
  );
  const [editOwner, setEditOwner] = useState(startup.owner);
  const [editContact, setEditContact] = useState(startup.contact);
  const [editEmail, setEditEmail] = useState(startup.email);

  const [channels, setChannels] = useState<
    { id: PlatformId; name: string; connected: boolean }[]
  >([
    { id: "instagram", name: "Instagram", connected: false },
    { id: "facebook", name: "Facebook", connected: false },
    { id: "linkedin", name: "LinkedIn", connected: false },
    { id: "twitter", name: "Twitter", connected: false },
  ]);

  const [perfRange, setPerfRange] = useState<PerformanceRange>("30d");
  const [referenceNowMs] = useState<number>(() => Date.now());
  const [hoveredPerfIdx, setHoveredPerfIdx] = useState<number | null>(null);
  const [contentRows, setContentRows] = useState<ContentActivityRow[]>([]);
  const [startupEvents, setStartupEvents] = useState<StartupEventItem[]>([]);
  const [perfSeries, setPerfSeries] = useState<
    Array<{ date?: string; label: string; postsCreated: number; views: number; interactions: number }>
  >([]);
  const [openPostMenuId, setOpenPostMenuId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<StartupEventItem | null>(
    null
  );
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [liveKpis, setLiveKpis] = useState<{
    totalPosts?: number;
    publishedPosts?: number;
    scheduledPosts?: number;
    eventsCount?: number;
    totalViews?: number;
    totalLikes?: number;
    totalComments?: number;
    engagementRate?: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const targetId = startup.startupId || startup.id;
    fastapiFetch(`/admin/startups/${encodeURIComponent(targetId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            kpis?: {
              totalPosts?: number;
              publishedPosts?: number;
              scheduledPosts?: number;
              eventsCount?: number;
              totalViews?: number;
              totalLikes?: number;
              totalComments?: number;
              engagementRate?: number;
            };
            performanceSeries?: Array<{
              date?: string;
              label: string;
              postsCreated: number;
              views: number;
              interactions: number;
            }>;
            events?: Array<{
              id: string;
              title: string;
              month?: string;
              day?: string;
              time?: string;
              description?: string;
              category?: string;
              dateIso?: string | null;
              status?: string;
            }>;
            profile?: {
              companyName?: string;
              industry?: string;
              ownerName?: string;
              contactNumber?: string;
              companyEmail?: string;
            } | null;
            socialAccounts?: Array<{
              platform: PlatformId;
              connectionStatus: string;
            }>;
            posts?: Array<{
              id: string;
              title: string;
              platform: PlatformId;
              status: string;
              created_at?: string;
            }>;
          } | null
        ) => {
          if (!active || !data) return;
          if (data.profile) {
            if (data.profile.companyName) setEditCompany(data.profile.companyName);
            if (data.profile.industry) setEditIndustry(data.profile.industry);
            if (data.profile.ownerName) setEditOwner(data.profile.ownerName);
            if (data.profile.contactNumber) setEditContact(data.profile.contactNumber);
            if (data.profile.companyEmail) setEditEmail(data.profile.companyEmail);
          }
          if (data.kpis) {
            setLiveKpis(data.kpis);
          }
          if (Array.isArray(data.performanceSeries)) {
            setPerfSeries(data.performanceSeries);
          }
          if (Array.isArray(data.events)) {
            setStartupEvents(
              data.events.map((ev) => ({
                id: ev.id,
                title: ev.title,
                date: ev.dateIso || `${ev.day || "--"} ${ev.month || ""}`.trim(),
                time: ev.time || "All Day",
                format: ev.category || "Campaign Event",
                status: ev.status === "completed" ? "Completed" : "Upcoming",
                summary:
                  ev.description || "Synced event from startup workspace calendar.",
              }))
            );
          }
          if (Array.isArray(data.socialAccounts)) {
            setChannels((prev) =>
              prev.map((ch) => {
                const match = data.socialAccounts?.find((s) => s.platform === ch.id);
                return {
                  ...ch,
                  connected: Boolean(match && match.connectionStatus === "connected"),
                };
              })
            );
          }
          if (Array.isArray(data.posts)) {
            setContentRows(
              data.posts.slice(0, 6).map((p, idx) => ({
                id: p.id,
                title: p.title,
                platform: p.platform || "instagram",
                createdOn: p.created_at
                  ? new Date(p.created_at).toLocaleString("en-US", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "Recently",
                status: p.status === "published" ? "Published" : "Under Review",
                thumbVariant:
                  idx % 3 === 0 ? "tips" : idx % 3 === 1 ? "brand" : "case-study",
              }))
            );
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [startup.startupId, startup.id]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        actionsMenuRef.current &&
        !actionsMenuRef.current.contains(e.target as Node)
      ) {
        setActionsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActionsOpen(false);
        setEditOpen(false);
        setSelectedEvent(null);
        setCalendarModalOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const connectedCount = channels.filter((c) => c.connected).length;
  const dataset = useMemo<PerformanceDataset>(() => {
    const windowDays = perfRange === "7d" ? 7 : perfRange === "90d" ? 90 : 30;
    const cutoff = referenceNowMs - windowDays * 24 * 60 * 60 * 1000;
    const filteredSeries = perfSeries.filter((pt) => {
      if (!pt.date) return true;
      const ms = Date.parse(pt.date);
      return Number.isNaN(ms) ? true : ms >= cutoff;
    });

    const totalViews =
      filteredSeries.length > 0
        ? filteredSeries.reduce((sum, p) => sum + p.views, 0)
        : liveKpis?.totalViews ?? 0;
    const totalInteractions =
      filteredSeries.length > 0
        ? filteredSeries.reduce((sum, p) => sum + p.interactions, 0)
        : (liveKpis?.totalLikes ?? 0) + (liveKpis?.totalComments ?? 0);
    const reach = Math.round(totalViews * 0.6 + totalInteractions);
    const impressions = Math.round(totalViews * 1.25);
    const engagement =
      totalViews > 0
        ? `${((totalInteractions / totalViews) * 100).toFixed(1)}%`
        : `${(liveKpis?.engagementRate ?? 0).toFixed(1)}%`;

    const points =
      filteredSeries.length > 0
        ? filteredSeries.map((pt) => ({
            label: pt.label,
            value: pt.views,
          }))
        : [
            { label: "Start", value: 0 },
            { label: "Today", value: totalViews },
          ];

    return {
      views: totalViews.toLocaleString("en-US"),
      reach: reach.toLocaleString("en-US"),
      impressions: impressions.toLocaleString("en-US"),
      engagement,
      points:
        points.length === 1 ? [{ label: "Start", value: 0 }, points[0]] : points,
    };
  }, [perfRange, perfSeries, liveKpis, referenceNowMs]);

  // Build smooth SVG curve path for Content Performance
  const chartGeom = useMemo(() => {
    const svgW = 540;
    const svgH = 148;
    const padL = 32;
    const padR = 14;
    const padT = 16;
    const padB = 24;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const maxVal = Math.max(
      10,
      ...dataset.points.map((p) => p.value * 1.2)
    );

    const pts = dataset.points.map((pt, i) => {
      const x =
        padL +
        (dataset.points.length === 1
          ? plotW / 2
          : (i / (dataset.points.length - 1)) * plotW);
      const y = padT + plotH - (Math.min(maxVal, pt.value) / maxVal) * plotH;
      return { ...pt, x, y };
    });

    const lineD = pts.reduce((acc, pt, idx) => {
      if (idx === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = pts[idx - 1];
      const cx = ((prev.x + pt.x) / 2).toFixed(1);
      return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    }, "");

    const first = pts[0];
    const last = pts[pts.length - 1];
    const areaD =
      pts.length > 0
        ? `${lineD} L ${last.x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${first.x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
        : "";

    return { svgW, svgH, padL, padR, padT, plotH, maxVal, pts, lineD, areaD };
  }, [dataset]);

  const statusPillStyle =
    startup.status === "Active"
      ? "bg-[#DCF7E8] text-[#15804B]"
      : startup.status === "Pending"
        ? "bg-[#FEF3D1] text-[#D97706]"
        : "bg-[#EAECEF] text-[#6B7280]";
  const statusDotColor =
    startup.status === "Active"
      ? "bg-[#15804B]"
      : startup.status === "Pending"
        ? "bg-[#D97706]"
        : "bg-[#6B7280]";

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCompany.trim()) return;
    onUpdateStartup({
      ...startup,
      company: editCompany.trim(),
      industry: editIndustry.trim(),
      owner: editOwner.trim() || startup.owner,
      contact: editContact.trim() || startup.contact,
      email: editEmail.trim() || startup.email,
    });
    setEditOpen(false);
    onShowToast(`Updated details for ${editCompany.trim()}.`);
  };

  const handleConnectChannel = (platformName: string) => {
    onShowToast(
      `Setup required: ${platformName} OAuth credentials must be connected by ${startup.company} or configured in platform integrations.`
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Startup Header Banner Card */}
      <section className="rounded-2xl bg-[#F3E9D8] border border-[#E5D5BF] px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to All Startups"
            className="w-9 h-9 rounded-xl bg-white border border-[#E2D2BE] hover:bg-[#FAF1E4] text-[#4B0807] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>

          <div className="w-12 h-12 rounded-xl bg-[#590907] text-[#FAF4EB] text-xl font-black flex items-center justify-center shrink-0 shadow-xs">
            {startup.company.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-black text-[#220709] tracking-tight">
                {startup.company}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusPillStyle}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor}`} />
                <span>{startup.status}</span>
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#6B655E] mt-0.5">
              {startup.startupId}
            </p>
            <p className="text-[11px] text-[#7A7269]">
              {startup.industry || "Brand Design & Digital Commerce"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="hidden md:block w-px h-10 bg-[#DFCEB8]" />

          <div className="flex items-start gap-2">
            <User size={14} className="text-[#590907] mt-0.5 shrink-0" />
            <div>
              <p className="text-[10.5px] text-[#7A7269] leading-tight">
                Founder
              </p>
              <p className="text-xs font-bold text-[#220709] mt-0.5">
                {startup.owner}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <Calendar size={14} className="text-[#590907] mt-0.5 shrink-0" />
            <div>
              <p className="text-[10.5px] text-[#7A7269] leading-tight">
                Registered On
              </p>
              <p className="text-xs font-bold text-[#220709] mt-0.5">
                {startup.registeredOn}
              </p>
            </div>
          </div>

          <div className="hidden md:block w-px h-10 bg-[#DFCEB8]" />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditCompany(startup.company);
                setEditIndustry(
                  startup.industry || "Brand Design & Digital Commerce"
                );
                setEditOwner(startup.owner);
                setEditContact(startup.contact);
                setEditEmail(startup.email);
                setEditOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD0BC] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
            >
              <Pencil size={13} />
              <span>Edit Details</span>
            </button>

            <div ref={actionsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setActionsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD0BC] hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] transition-colors cursor-pointer"
              >
                <MoreHorizontal size={14} />
                <span>Actions</span>
                <ChevronDown size={13} />
              </button>

              {actionsOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-30 w-44 bg-white border border-[#E5D7C4] rounded-xl shadow-lg py-1 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleStatus(startup.id);
                      setActionsOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
                  >
                    Cycle Status
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(startup.startupId);
                      onShowToast(`Copied ${startup.startupId}`);
                      setActionsOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
                  >
                    Copy Startup ID
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionsOpen(false);
                      onBack();
                    }}
                    className="w-full px-3.5 py-2 text-xs font-semibold text-[#590907] hover:bg-[#FAF4EB] text-left cursor-pointer"
                  >
                    Back to All Startups
                  </button>
                  {onDeleteStartup &&
                    startup.startupId !== "DSQ-STARTUP-0001" && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionsOpen(false);
                          onDeleteStartup(startup.id);
                        }}
                        className="w-full px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FDECE7] text-left cursor-pointer"
                      >
                        Delete Startup
                      </button>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Startup Overview 5 KPI Cards */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-[#220709]">Startup Overview</h2>

        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xs min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#FDECEF] text-[#B93848] flex items-center justify-center shrink-0">
              <Send size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                Total Posts
              </p>
              <p className="text-xl font-black text-[#4B0807] leading-tight mt-0.5">
                {liveKpis?.totalPosts ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xs min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#E7F6EC] text-[#15804B] flex items-center justify-center shrink-0">
              <Briefcase size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                Published Posts
              </p>
              <p className="text-xl font-black text-[#4B0807] leading-tight mt-0.5">
                {liveKpis?.publishedPosts ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xs min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#F0EBFE] text-[#6D28D9] flex items-center justify-center shrink-0">
              <Calendar size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                Scheduled Posts
              </p>
              <p className="text-xl font-black text-[#4B0807] leading-tight mt-0.5">
                {liveKpis?.scheduledPosts ?? 0}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xs min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#FDF0E3] text-[#C25E12] flex items-center justify-center shrink-0">
              <Share2 size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                Connected Accounts
              </p>
              <p className="text-xl font-black text-[#4B0807] leading-tight mt-0.5">
                {connectedCount}/4
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-2xs min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#E8F1FE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Calendar size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                Upcoming Events
              </p>
              <p className="text-xl font-black text-[#4B0807] leading-tight mt-0.5">
                {liveKpis?.eventsCount ?? startupEvents.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Middle Row: Social Media Accounts + Content Performance */}
      <div className="grid grid-cols-1 xl:grid-cols-[0.88fr_1.22fr] gap-4 min-w-0">
        {/* Social Media Accounts */}
        <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F4ECE1]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
              <Share2 size={16} className="text-[#590907]" />
              <h2>Social Media Accounts</h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSection("social-management")}
              className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
            >
              Manage Accounts ›
            </button>
          </div>

          <div className="divide-y divide-[#F4ECE1] flex-1 flex flex-col justify-center">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SocialIconBadge id={ch.id} size="md" />
                  <span className="text-xs font-bold text-[#220709] truncate">
                    {ch.name}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold ${
                      ch.connected
                        ? "bg-[#E5F7ED] text-[#15804B]"
                        : "bg-[#F2EFEA] text-[#7A7269]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        ch.connected ? "bg-[#15804B]" : "bg-[#9B8F84]"
                      }`}
                    />
                    <span>{ch.connected ? "Connected" : "Not Connected"}</span>
                  </span>

                  {ch.connected ? (
                    <button
                      type="button"
                      aria-label={`Open ${ch.name} integration`}
                      onClick={() =>
                        onShowToast(`${ch.name} integration is connected.`)
                      }
                      className="w-8 h-8 rounded-lg bg-white border border-[#E5D7C4] hover:bg-[#FAF1E4] text-[#7D746B] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ExternalLink size={13} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConnectChannel(ch.name)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#8C3B3A] hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] cursor-pointer"
                    >
                      <Link2 size={12} />
                      <span>Connect</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Content Performance */}
        <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
              <BarChart3 size={16} className="text-[#590907]" />
              <h2>Content Performance</h2>
            </div>

            <div className="relative">
              <select
                aria-label="Content performance time range"
                value={perfRange}
                onChange={(e) => {
                  setPerfRange(e.target.value as PerformanceRange);
                  setHoveredPerfIdx(null);
                }}
                className="appearance-none rounded-xl border border-[#E5D7C4] bg-white pl-3 pr-7 py-1.5 text-[11px] font-semibold text-[#4B0807] outline-none cursor-pointer"
              >
                <option value="30d">Last 30 Days</option>
                <option value="7d">Last 7 Days</option>
                <option value="90d">Last 90 Days</option>
              </select>
              <ChevronDown
                size={12}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B655E] pointer-events-none"
              />
            </div>
          </div>

          {/* 4 Mini Metric Boxes */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3.5">
            <div className="rounded-xl bg-[#FCF5EC] border border-[#EDE0D0] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#6B655E]">
                <Eye size={12} className="text-[#590907]" />
                <span>Total Views</span>
              </div>
              <p className="text-base font-black text-[#4B0807] mt-1">
                {dataset.views}
              </p>
            </div>

            <div className="rounded-xl bg-[#FCF5EC] border border-[#EDE0D0] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#6B655E]">
                <Users size={12} className="text-[#590907]" />
                <span>Reach</span>
              </div>
              <p className="text-base font-black text-[#4B0807] mt-1">
                {dataset.reach}
              </p>
            </div>

            <div className="rounded-xl bg-[#FCF5EC] border border-[#EDE0D0] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#6B655E]">
                <MousePointerClick size={12} className="text-[#590907]" />
                <span>Impressions</span>
              </div>
              <p className="text-base font-black text-[#4B0807] mt-1">
                {dataset.impressions}
              </p>
            </div>

            <div className="rounded-xl bg-[#FCF5EC] border border-[#EDE0D0] px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#6B655E]">
                <BarChart2 size={12} className="text-[#590907]" />
                <span>Engagement Rate</span>
              </div>
              <p className="text-base font-black text-[#4B0807] mt-1">
                {dataset.engagement}
              </p>
            </div>
          </div>

          {/* Smooth Line + Area Chart */}
          <div className="relative w-full mt-4">
            {hoveredPerfIdx !== null && chartGeom.pts[hoveredPerfIdx] && (
              <div className="absolute right-2 top-0 z-10 rounded-lg bg-[#4B0807] text-[#FAF4EB] px-2.5 py-1 text-[10px] font-semibold shadow-sm pointer-events-none">
                {chartGeom.pts[hoveredPerfIdx].label}:{" "}
                {chartGeom.pts[hoveredPerfIdx].value.toLocaleString()} views
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartGeom.svgW} ${chartGeom.svgH}`}
              role="img"
              aria-label="Content Performance chart"
              className="w-full h-auto overflow-visible"
            >
              <defs>
                <linearGradient id="contentPerfArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8C4E4B" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#FAF4EB" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 2000, 4000, 6000].map((val) => {
                const y =
                  chartGeom.padT +
                  chartGeom.plotH -
                  (val / chartGeom.maxVal) * chartGeom.plotH;
                return (
                  <g key={val}>
                    <line
                      x1={chartGeom.padL}
                      y1={y}
                      x2={chartGeom.svgW - chartGeom.padR}
                      y2={y}
                      stroke="#EFE4D6"
                      strokeWidth={1}
                    />
                    <text
                      x={chartGeom.padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#7A7269] text-[9px] font-medium"
                    >
                      {val === 0 ? "0" : `${val / 1000}K`}
                    </text>
                  </g>
                );
              })}

              {chartGeom.areaD && (
                <path d={chartGeom.areaD} fill="url(#contentPerfArea)" />
              )}

              {chartGeom.lineD && (
                <path
                  d={chartGeom.lineD}
                  fill="none"
                  stroke="#590907"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              )}

              {chartGeom.pts.map((pt, idx) => (
                <g
                  key={pt.label}
                  onMouseEnter={() => setHoveredPerfIdx(idx)}
                  onMouseLeave={() => setHoveredPerfIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredPerfIdx === idx ? 4.5 : 2.8}
                    fill="#590907"
                    stroke="#FAF4EB"
                    strokeWidth={1}
                  />
                  <text
                    x={pt.x}
                    y={chartGeom.padT + chartGeom.plotH + 16}
                    textAnchor="middle"
                    className="fill-[#7A7269] text-[8.5px] font-medium"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Content Activity + Event Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.32fr_1fr] gap-4 min-w-0">
        {/* Recent Content Activity */}
        <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
              <FileText size={16} className="text-[#590907]" />
              <h2>Recent Content Activity</h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSection("content-campaigns")}
              className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
            >
              View All Posts ›
            </button>
          </div>

          <div className="border border-[#F2E8DC] rounded-xl overflow-x-auto flex-1">
            <table className="w-full min-w-[460px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FBF3EF] text-[11px] font-bold text-[#4B0807] border-b border-[#EFE3D4]">
                  <th className="py-2.5 px-3.5">Post Title</th>
                  <th className="py-2.5 px-3 text-center">Platform</th>
                  <th className="py-2.5 px-3">Created On</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-2 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4ECE1] text-xs">
                {contentRows.map((post) => (
                  <tr
                    key={post.id}
                    className="hover:bg-[#FCF9F4] transition-colors"
                  >
                    <td className="py-3 px-3.5">
                      <div className="flex items-center gap-2.5">
                        <MiniPostThumbnail variant={post.thumbVariant} />
                        <span className="font-semibold text-[#220709] leading-snug">
                          {post.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex justify-center">
                        <SocialIconBadge id={post.platform} size="sm" />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-[#6B655E] whitespace-nowrap">
                      {post.createdOn}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                          post.status === "Published"
                            ? "bg-[#E5F7ED] text-[#15804B]"
                            : "bg-[#FEF3C7] text-[#B45309]"
                        }`}
                      >
                        {post.status}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right relative">
                      <button
                        type="button"
                        aria-label={`More actions for ${post.title}`}
                        onClick={() =>
                          setOpenPostMenuId((prev) =>
                            prev === post.id ? null : post.id
                          )
                        }
                        className="p-1.5 rounded-lg text-[#7D746B] hover:bg-[#FAF1E4] cursor-pointer"
                      >
                        <MoreVertical size={14} />
                      </button>

                      {openPostMenuId === post.id && (
                        <div className="absolute right-2 top-10 z-20 w-36 bg-white border border-[#E5D7C4] rounded-xl shadow-lg py-1 text-left">
                          <button
                            type="button"
                            onClick={() => {
                              const nextPublished = post.status !== "Published";
                              if (!post.id.startsWith("ca-")) {
                                fastapiFetch(
                                  `/admin/posts/${encodeURIComponent(post.id)}/moderate`,
                                  {
                                    method: "PATCH",
                                    body: JSON.stringify({
                                      action: nextPublished ? "publish" : "approve",
                                    }),
                                  }
                                ).catch(() => {});
                              }
                              setContentRows((prev) =>
                                prev.map((r) =>
                                  r.id === post.id
                                    ? {
                                        ...r,
                                        status: nextPublished
                                          ? "Published"
                                          : "Under Review",
                                      }
                                    : r
                                )
                              );
                              setOpenPostMenuId(null);
                              onShowToast(`Updated status for "${post.title}".`);
                            }}
                            className="w-full px-3 py-1.5 text-[11px] font-semibold text-[#220709] hover:bg-[#FAF4EB] text-left cursor-pointer"
                          >
                            Toggle Status
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Event Overview */}
        <section className="bg-white border border-[#EDE0D0] rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#4B0807]">
              <Calendar size={16} className="text-[#590907]" />
              <h2>Event Overview</h2>
            </div>

            <button
              type="button"
              onClick={() => setCalendarModalOpen(true)}
              className="text-[11px] font-bold text-[#590907] hover:underline cursor-pointer"
            >
              View Event Calendar ›
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[0.82fr_1.18fr] gap-3.5 flex-1">
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl bg-[#FCF8F2] border border-[#EDE0D0] px-4 py-3.5 flex items-center gap-3 flex-1">
                <div className="w-9 h-9 rounded-full bg-white border border-[#E5D7C4] text-[#590907] flex items-center justify-center shrink-0">
                  <Calendar size={15} />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                    Total Events
                  </p>
                  <p className="text-xl font-black text-[#4B0807] mt-0.5">
                    {startupEvents.length}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FCF8F2] border border-[#EDE0D0] px-4 py-3.5 flex items-center gap-3 flex-1">
                <div className="w-9 h-9 rounded-full bg-white border border-[#E5D7C4] text-[#590907] flex items-center justify-center shrink-0">
                  <CheckCircle2 size={15} />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#6B655E] leading-tight">
                    Completed Events
                  </p>
                  <p className="text-xl font-black text-[#4B0807] mt-0.5">
                    {startupEvents.filter((e) => e.status === "Completed").length}
                  </p>
                </div>
              </div>
            </div>

            {(() => {
              const nextEvt =
                startupEvents.find((e) => e.status === "Upcoming") ||
                startupEvents[0] ||
                null;
              if (!nextEvt) {
                return (
                  <div className="rounded-2xl bg-[#FDF2F2] border border-[#F5D8D8] p-4 flex flex-col justify-center text-center">
                    <p className="text-xs font-bold text-[#4B0807]">
                      No events scheduled
                    </p>
                    <p className="text-[11px] text-[#6B655E] mt-1">
                      Events uploaded by this startup appear here automatically.
                    </p>
                  </div>
                );
              }
              return (
                <div className="rounded-2xl bg-[#FDF2F2] border border-[#F5D8D8] p-4 flex flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#590907]">
                      <Calendar size={13} />
                      <span>Next Event</span>
                    </div>

                    <h3 className="text-sm font-black text-[#220709] leading-snug mt-2">
                      {nextEvt.title}
                    </h3>

                    <div className="space-y-1 mt-2.5 text-[11px] text-[#6B655E]">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={12} className="text-[#590907]" />
                        <span>{nextEvt.date}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-[#590907]" />
                        <span>{nextEvt.time}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedEvent(nextEvt)}
                    className="mt-4 px-5 py-2.5 rounded-full bg-[#590907] hover:bg-[#3B0605] text-xs font-bold text-[#FAF4EB] shadow-xs transition-colors inline-flex items-center justify-center gap-2 w-fit cursor-pointer"
                  >
                    <span>View Details</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              );
            })()}
          </div>
        </section>
      </div>

      {/* Edit Startup Details Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit Startup Details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#4B0807]">
                Edit Startup Details
              </h3>
              <button
                type="button"
                aria-label="Close edit dialog"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Industry
                </label>
                <input
                  type="text"
                  value={editIndustry}
                  onChange={(e) => setEditIndustry(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3.5 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Founder
                  </label>
                  <input
                    type="text"
                    value={editOwner}
                    onChange={(e) => setEditOwner(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                    Contact
                  </label>
                  <input
                    type="text"
                    value={editContact}
                    onChange={(e) => setEditContact(e.target.value)}
                    className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4B0807] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#DFD2C1] bg-white px-3 py-2 text-xs text-[#220709] outline-none focus:border-[#590907]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Event Details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    selectedEvent.status === "Upcoming"
                      ? "bg-[#FDF2F2] text-[#590907] border border-[#F5D8D8]"
                      : "bg-[#E5F7ED] text-[#15804B]"
                  }`}
                >
                  {selectedEvent.status}
                </span>
                <h3 className="text-base font-black text-[#4B0807] mt-1.5 leading-snug">
                  {selectedEvent.title}
                </h3>
                <p className="text-[11px] text-[#7A7269] mt-0.5">
                  {startup.company} · Hosted by {startup.owner}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close event details"
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-white border border-[#EFE3D3] p-3.5">
              <div>
                <p className="text-[10px] text-[#7A7269]">Date</p>
                <p className="font-bold text-[#220709] mt-0.5">
                  {selectedEvent.date}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#7A7269]">Time</p>
                <p className="font-bold text-[#220709] mt-0.5">
                  {selectedEvent.time}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] text-[#7A7269]">Format</p>
                <p className="font-bold text-[#220709] mt-0.5">
                  {selectedEvent.format}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] text-[#7A7269]">Agenda</p>
                <p className="text-[#4A433D] mt-0.5 leading-relaxed">
                  {selectedEvent.summary}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `${selectedEvent.title} (${selectedEvent.date}, ${selectedEvent.time})`
                  );
                  onShowToast("Copied event details to clipboard.");
                }}
                className="px-4 py-2 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-xs font-bold text-[#4B0807] cursor-pointer"
              >
                Copy Invite
              </button>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Startup Event Calendar Modal */}
      {calendarModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCalendarModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Startup Event Calendar"
            className="w-full max-w-lg bg-[#FCF8F2] border border-[#E5D7C4] rounded-3xl p-5 shadow-2xl space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-[#4B0807]">
                  Event Calendar
                </h3>
                <p className="text-[11px] text-[#6B655E]">
                  {startup.company} · {startupEvents.length} Total Events (
                  {startupEvents.filter((e) => e.status === "Upcoming").length} Upcoming,{" "}
                  {startupEvents.filter((e) => e.status === "Completed").length} Completed)
                </p>
              </div>
              <button
                type="button"
                aria-label="Close event calendar"
                onClick={() => setCalendarModalOpen(false)}
                className="p-1.5 rounded-full text-[#6B655E] hover:bg-[#EDE1D0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {startupEvents.length === 0 ? (
                <div className="rounded-2xl bg-white border border-dashed border-[#E5D7C4] p-5 text-center text-[#7A7269]">
                  No calendar events recorded for this startup yet.
                </div>
              ) : (
                startupEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-2xl bg-white border border-[#EDE0D0] px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-[#220709] truncate">
                        {evt.title}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 ${
                          evt.status === "Upcoming"
                            ? "bg-[#FDF2F2] text-[#590907]"
                            : "bg-[#E5F7ED] text-[#15804B]"
                        }`}
                      >
                        {evt.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B655E] mt-0.5">
                      {evt.date} · {evt.time}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarModalOpen(false);
                      setSelectedEvent(evt);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#DFC9B5] bg-white hover:bg-[#FAF1E4] text-[11px] font-bold text-[#4B0807] shrink-0 cursor-pointer"
                  >
                    View
                  </button>
                </div>
                ))
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCalendarModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#3B0605] text-[#FAF4EB] text-xs font-bold cursor-pointer"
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
