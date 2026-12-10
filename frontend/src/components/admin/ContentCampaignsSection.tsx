"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { fastapiFetch } from "@/lib/api/fastapi";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Layers,
  Megaphone,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Share2,
  X,
} from "lucide-react";
import {
  PlatformId,
  SocialIconBadge,
} from "@/components/dashboard/SocialIconBadge";
import {
  AdminActiveCampaignRow,
  AdminPublishingQueueRow,
  AdminStartupItem,
  QueuePublishingStatus,
} from "./adminData";

interface ContentCampaignsSectionProps {
  startups: AdminStartupItem[];
  onShowToast: (msg: string) => void;
}

interface FilterOption {
  value: string;
  label: string;
}

interface DropdownProps {
  id: string;
  openId: string | null;
  onToggle: (id: string) => void;
  value: string;
  options: FilterOption[];
  onChange: (val: string) => void;
  ariaLabel: string;
  leadingIcon?: React.ReactNode;
}

function DropdownFilter({
  id,
  openId,
  onToggle,
  value,
  options,
  onChange,
  ariaLabel,
  leadingIcon,
}: DropdownProps) {
  const isOpen = openId === id;
  const selected = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div className="relative min-w-[132px]">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={() => onToggle(id)}
        className={`w-full border rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
          isOpen
            ? "border-[#590907] bg-[#FCF8F2] text-[#4B0807] shadow-2xs"
            : "border-[#E5D7C4] bg-white hover:bg-[#FCF9F4] text-[#220709]"
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {leadingIcon && (
            <span className="text-[#590907] shrink-0">{leadingIcon}</span>
          )}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          size={13}
          className={`text-[#7D746B] shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-[#590907]" : ""
          }`}
        />
      </button>

      {isOpen && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl bg-white border border-[#E5D7C4] shadow-[0_12px_28px_rgba(89,9,7,0.12)] py-1.5 max-h-60 overflow-y-auto"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => onChange(opt.value)}
                  className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FAF3EA] text-[#590907] font-bold"
                      : "text-[#220709] hover:bg-[#FCF8F2] font-medium"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && (
                    <Check size={13} className="text-[#590907] shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const PLATFORM_CARDS: Array<{ id: PlatformId; label: string }> = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "X (Twitter)" },
];

const QUEUE_STATUS_BADGE: Record<
  QueuePublishingStatus,
  { wrap: string; icon: React.ReactNode }
> = {
  Scheduled: {
    wrap: "bg-[#FEF2C7] text-[#B45309]",
    icon: <Clock size={11} />,
  },
  Published: {
    wrap: "bg-[#DCF5E6] text-[#15803D]",
    icon: <CheckCircle2 size={11} />,
  },
  Failed: {
    wrap: "bg-[#FEE2E2] text-[#DC2626]",
    icon: <AlertTriangle size={11} />,
  },
};

const CAMPAIGN_PAGE_SIZE = 3;
const QUEUE_PAGE_SIZE = 3;

/**
 * Renders the Admin Portal Content & Campaigns section matching the reference
 * layout: 5 summary KPI cards, Global Publishing Control, Platform Status,
 * Active Campaigns table with progress bars, and Cross-Startup Publishing Queue.
 */
export function ContentCampaignsSection({
  startups,
  onShowToast,
}: ContentCampaignsSectionProps) {
  const queueFilterRef = useRef<HTMLDivElement>(null);

  const [globalPublishingActive, setGlobalPublishingActive] = useState(true);
  const [platformActive, setPlatformActive] = useState<
    Record<PlatformId, boolean>
  >({
    instagram: true,
    facebook: true,
    linkedin: true,
    twitter: true,
  });

  // Publishing Queue state loaded from FastAPI
  const [queueRows, setQueueRows] = useState<AdminPublishingQueueRow[]>([]);
  const [showAllCampaigns, setShowAllCampaigns] = useState(false);
  const [campaignPage, setCampaignPage] = useState(1);
  const [queueSearch, setQueueSearch] = useState("");
  const [startupFilter, setStartupFilter] = useState("all");
  const [campaignFilter, setCampaignFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [queuePage, setQueuePage] = useState(1);
  const [selectedQueueItem, setSelectedQueueItem] =
    useState<AdminPublishingQueueRow | null>(null);

  const campaigns = useMemo<AdminActiveCampaignRow[]>(() => {
    const grouped = new Map<
      string,
      {
        startup: string;
        avatarBg: string;
        campaign: string;
        platforms: Set<PlatformId>;
        totalPosts: number;
        publishedPosts: number;
      }
    >();
    queueRows.forEach((row) => {
      const key = `${row.startup}::${row.campaign}`;
      const existing = grouped.get(key) || {
        startup: row.startup,
        avatarBg: row.avatarBg,
        campaign: row.campaign,
        platforms: new Set<PlatformId>(),
        totalPosts: 0,
        publishedPosts: 0,
      };
      existing.platforms.add(row.platformId);
      existing.totalPosts += 1;
      if (row.publishingStatus === "Published") {
        existing.publishedPosts += 1;
      }
      grouped.set(key, existing);
    });
    return Array.from(grouped.values()).map((entry, idx) => ({
      id: `camp-${idx + 1}`,
      sno: String(idx + 1).padStart(2, "0"),
      startup: entry.startup,
      avatarBg: entry.avatarBg,
      campaign: entry.campaign,
      duration: "Active Window",
      platforms: Array.from(entry.platforms),
      totalPosts: entry.totalPosts,
      publishedPosts: entry.publishedPosts,
    }));
  }, [queueRows]);

  useEffect(() => {
    let active = true;
    fastapiFetch("/admin/content-queue")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            posts?: Array<{
              id: string;
              startupName?: string;
              campaign?: string;
              title: string;
              platform: PlatformId;
              status: string;
              scheduled_for?: string | null;
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(data?.posts)) return;
          setQueueRows(
            data.posts.map((p, idx) => ({
              id: p.id,
              sno: String(idx + 1).padStart(2, "0"),
              startup: p.startupName || "Startup",
              avatarBg: "bg-[#590907]",
              campaign: p.campaign || "Campaign",
              postTopic: p.title,
              platformId: p.platform || "instagram",
              platformLabel:
                (p.platform || "instagram").charAt(0).toUpperCase() +
                (p.platform || "instagram").slice(1),
              approval:
                p.status === "pending"
                  ? "Pending Review"
                  : p.status === "rejected"
                    ? "Rejected"
                    : "Approved",
              publishingStatus:
                p.status === "published"
                  ? "Published"
                  : p.status === "failed"
                    ? "Failed"
                    : "Scheduled",
              scheduledAt: p.scheduled_for || "Pending Schedule",
              dateBucket: "today",
            }))
          );
        }
      )
      .catch(() => {});

    fastapiFetch("/admin/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            settings?: {
              globalPublishingActive?: boolean;
              platformChannelsActive?: Record<PlatformId, boolean>;
            };
          } | null
        ) => {
          if (!active || !data?.settings) return;
          if (typeof data.settings.globalPublishingActive === "boolean") {
            setGlobalPublishingActive(data.settings.globalPublishingActive);
          }
          if (data.settings.platformChannelsActive) {
            setPlatformActive(data.settings.platformChannelsActive);
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        queueFilterRef.current &&
        !queueFilterRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setSelectedQueueItem(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Campaign pagination
  const campaignTotalPages = Math.max(
    1,
    Math.ceil(campaigns.length / CAMPAIGN_PAGE_SIZE)
  );
  const safeCampaignPage = Math.min(campaignPage, campaignTotalPages);
  const visibleCampaigns = showAllCampaigns
    ? campaigns
    : campaigns.slice(
        (safeCampaignPage - 1) * CAMPAIGN_PAGE_SIZE,
        safeCampaignPage * CAMPAIGN_PAGE_SIZE
      );
  const campaignFrom = showAllCampaigns
    ? 1
    : (safeCampaignPage - 1) * CAMPAIGN_PAGE_SIZE + 1;
  const campaignTo = showAllCampaigns
    ? campaigns.length
    : Math.min(campaigns.length, safeCampaignPage * CAMPAIGN_PAGE_SIZE);

  // Publishing Queue filters
  const startupOptions: FilterOption[] = useMemo(() => {
    const unique = new Set<string>();
    queueRows.forEach((r) => unique.add(r.startup));
    startups.forEach((s) => unique.add(s.company));
    return [
      { value: "all", label: "All Startups" },
      ...[...unique].map((name) => ({ value: name, label: name })),
    ];
  }, [queueRows, startups]);

  const campaignOptions: FilterOption[] = useMemo(() => {
    const unique = new Set<string>(campaigns.map((c) => c.campaign));
    queueRows.forEach((r) => unique.add(r.campaign));
    return [
      { value: "all", label: "All Campaigns" },
      ...[...unique].map((c) => ({ value: c, label: c })),
    ];
  }, [campaigns, queueRows]);

  const platformOptions: FilterOption[] = [
    { value: "all", label: "All Platforms" },
    { value: "instagram", label: "Instagram" },
    { value: "facebook", label: "Facebook" },
    { value: "linkedin", label: "LinkedIn" },
    { value: "twitter", label: "X (Twitter)" },
  ];

  const statusOptions: FilterOption[] = [
    { value: "all", label: "All Statuses" },
    { value: "Scheduled", label: "Scheduled" },
    { value: "Published", label: "Published" },
    { value: "Failed", label: "Failed" },
  ];

  const dateOptions: FilterOption[] = [
    { value: "all", label: "Date Range" },
    { value: "today", label: "Today" },
    { value: "7d", label: "Last 7 Days" },
    { value: "30d", label: "Last 30 Days" },
  ];

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return queueRows.filter((row) => {
      if (
        q &&
        !row.postTopic.toLowerCase().includes(q) &&
        !row.campaign.toLowerCase().includes(q) &&
        !row.startup.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (startupFilter !== "all" && row.startup !== startupFilter) return false;
      if (campaignFilter !== "all" && row.campaign !== campaignFilter)
        return false;
      if (platformFilter !== "all" && row.platformId !== platformFilter)
        return false;
      if (statusFilter !== "all" && row.publishingStatus !== statusFilter)
        return false;
      if (dateFilter === "today" && row.dateBucket !== "today") return false;
      if (dateFilter === "7d" && row.dateBucket === "30d") return false;
      return true;
    });
  }, [
    queueRows,
    queueSearch,
    startupFilter,
    campaignFilter,
    platformFilter,
    statusFilter,
    dateFilter,
  ]);

  const queueTotalPages = Math.max(
    1,
    Math.ceil(filteredQueue.length / QUEUE_PAGE_SIZE)
  );
  const safeQueuePage = Math.min(queuePage, queueTotalPages);
  const visibleQueue = filteredQueue.slice(
    (safeQueuePage - 1) * QUEUE_PAGE_SIZE,
    safeQueuePage * QUEUE_PAGE_SIZE
  );
  const queueFrom =
    filteredQueue.length === 0 ? 0 : (safeQueuePage - 1) * QUEUE_PAGE_SIZE + 1;
  const queueTo = (safeQueuePage - 1) * QUEUE_PAGE_SIZE + visibleQueue.length;

  const isQueueFiltered =
    queueSearch.trim() !== "" ||
    startupFilter !== "all" ||
    campaignFilter !== "all" ||
    platformFilter !== "all" ||
    statusFilter !== "all" ||
    dateFilter !== "all";

  // Top KPI values computed directly from live FastAPI queue rows
  const kpiActiveCampaigns = campaigns.length;
  const kpiGeneratedPosts = queueRows.length;
  const kpiPendingPublishing = queueRows.filter(
    (r) => r.publishingStatus === "Scheduled"
  ).length;
  const kpiPublishedPosts = queueRows.filter(
    (r) => r.publishingStatus === "Published"
  ).length;
  const kpiFailedPosts = queueRows.filter(
    (r) => r.publishingStatus === "Failed"
  ).length;

  const handleToggleGlobalPublishing = () => {
    const next = !globalPublishingActive;
    setGlobalPublishingActive(next);
    fastapiFetch("/admin/settings", {
      method: "PUT",
      body: JSON.stringify({ globalPublishingActive: next }),
    }).catch(() => {});
    onShowToast(
      next
        ? "Global publishing resumed across all startups and platforms."
        : "Global publishing paused across all startups and platforms."
    );
  };

  const handleTogglePlatform = (id: PlatformId, label: string) => {
    const next = !platformActive[id];
    const nextMap = { ...platformActive, [id]: next };
    setPlatformActive(nextMap);
    fastapiFetch("/admin/settings", {
      method: "PUT",
      body: JSON.stringify({ platformChannelsActive: nextMap }),
    }).catch(() => {});
    onShowToast(`${label} publishing ${next ? "activated" : "paused"}.`);
  };

  const handleModeratePost = async (
    row: AdminPublishingQueueRow,
    action: "approve" | "reject" | "publish"
  ) => {
    try {
      const res = await fastapiFetch(
        `/admin/posts/${encodeURIComponent(row.id)}/moderate`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action,
            reason:
              action === "reject" ? "Requested revision by platform admin." : undefined,
          }),
        }
      );
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        published?: boolean;
        setupRequired?: boolean;
        connectionRequired?: boolean;
        reauthRequired?: boolean;
        message?: string;
        detail?: string;
        post?: { status?: string; publish_error?: string | null };
      } | null;

      if (!res.ok) {
        if (action === "publish") {
          setQueueRows((prev) =>
            prev.map((item) =>
              item.id === row.id
                ? {
                    ...item,
                    publishingStatus: "Failed",
                  }
                : item
            )
          );
        }
        onShowToast(data?.detail || data?.message || `Failed to ${action} "${row.postTopic}".`);
        return;
      }

      if (action === "publish" && !data?.published) {
        onShowToast(
          data?.message ||
            `Setup required: ${row.platformLabel} OAuth authorization required before live publish.`
        );
        return;
      }

      const nextApproval: AdminPublishingQueueRow["approval"] =
        action === "reject" ? "Rejected" : "Approved";
      const nextPub: AdminPublishingQueueRow["publishingStatus"] =
        action === "publish" ? "Published" : row.publishingStatus;

      setQueueRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, approval: nextApproval, publishingStatus: nextPub }
            : item
        )
      );
      if (selectedQueueItem?.id === row.id) {
        setSelectedQueueItem({
          ...row,
          approval: nextApproval,
          publishingStatus: nextPub,
        });
      }
      onShowToast(
        action === "approve"
          ? `Approved "${row.postTopic}".`
          : action === "reject"
            ? `Rejected "${row.postTopic}".`
            : data?.message ||
              (row.publishingStatus === "Failed"
                ? `Retried & published "${row.postTopic}" on ${row.platformLabel}.`
                : `Published "${row.postTopic}" to ${row.platformLabel}.`)
      );
    } catch {
      onShowToast(`Could not complete ${action} on "${row.postTopic}".`);
    }
  };

  const handleRetryOrPublish = (row: AdminPublishingQueueRow) => {
    void handleModeratePost(row, "publish");
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-[26px] font-black text-[#220709] tracking-tight leading-tight">
          Content &amp; Campaigns
        </h1>
        <p className="text-xs sm:text-[13px] text-[#7D746B] mt-1">
          Monitor campaigns, content generation and publishing operations across
          all startups.
        </p>
      </div>

      {/* 5 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {/* Active Campaigns */}
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#FDEEEF] text-[#9E2A3B] flex items-center justify-center shrink-0">
            <Layers size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#6B655E] truncate">
              Active Campaigns
            </div>
            <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {kpiActiveCampaigns}
            </div>
          </div>
        </div>

        {/* Generated Posts */}
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
            <ImageIcon size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#6B655E] truncate">
              Generated Posts
            </div>
            <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {kpiGeneratedPosts}
            </div>
          </div>
        </div>

        {/* Pending Publishing */}
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#FEF4D6] text-[#D97706] flex items-center justify-center shrink-0">
            <Clock size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#6B655E] truncate">
              Pending Publishing
            </div>
            <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {kpiPendingPublishing}
            </div>
          </div>
        </div>

        {/* Published Posts */}
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#E8F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#6B655E] truncate">
              Published Posts
            </div>
            <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {kpiPublishedPosts}
            </div>
          </div>
        </div>

        {/* Failed Posts */}
        <div className="bg-white border border-[#EDE0D0] rounded-2xl px-4 py-3.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-full bg-[#FDEEEF] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#6B655E] truncate">
              Failed Posts
            </div>
            <div className="text-[22px] font-black text-[#4B0807] leading-tight mt-0.5">
              {kpiFailedPosts}
            </div>
          </div>
        </div>
      </div>

      {/* Global Publishing Control */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FDF2EC] border border-[#F3E2D5] text-[#590907] flex items-center justify-center shrink-0">
            <Megaphone size={17} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#590907] leading-snug">
              Global Publishing Control
            </h2>
            <p className="text-xs text-[#6B655E] mt-0.5">
              Control publishing operations across all startups and platforms.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 lg:gap-6 shrink-0">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                globalPublishingActive
                  ? "bg-[#E2F7EB] text-[#15803D]"
                  : "bg-[#FEF2C7] text-[#B45309]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  globalPublishingActive ? "bg-[#16A34A]" : "bg-[#D97706]"
                }`}
              />
              <span>
                {globalPublishingActive
                  ? "Publishing Active"
                  : "Publishing Paused"}
              </span>
            </span>
            <p className="text-[11px] text-[#6B655E] mt-1 max-w-[270px] leading-snug">
              {globalPublishingActive
                ? "All scheduled and manual publishing operations are running normally."
                : "All scheduled and manual publishing queues are temporarily paused."}
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleGlobalPublishing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#590907] hover:bg-[#420605] text-[#FAF4EB] text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            {globalPublishingActive ? (
              <>
                <PauseCircle size={15} />
                <span>Pause All Publishing</span>
              </>
            ) : (
              <>
                <PlayCircle size={15} />
                <span>Resume All Publishing</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Platform Status */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 text-[13px] font-extrabold text-[#590907]">
          <Share2 size={15} />
          <span>Platform Status</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {PLATFORM_CARDS.map((card) => {
            const active = platformActive[card.id];
            return (
              <div
                key={card.id}
                className="border border-[#EDE0D0] rounded-xl px-4 py-3 flex items-center justify-between gap-3 bg-white"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SocialIconBadge id={card.id} size="md" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#220709] truncate">
                      {card.label}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePlatform(card.id, card.label)}
                      className={`mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                        active
                          ? "bg-[#E2F7EB] text-[#15803D] hover:bg-[#CBEED9]"
                          : "bg-[#FEF2C7] text-[#B45309] hover:bg-[#FDE68A]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          active ? "bg-[#16A34A]" : "bg-[#D97706]"
                        }`}
                      />
                      <span>{active ? "Active" : "Paused"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Campaigns (8) */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Layers size={16} className="text-[#590907] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-[15px] font-extrabold text-[#590907] leading-snug">
                Active Campaigns ({campaigns.length})
              </h2>
              <p className="text-xs text-[#7D746B] mt-0.5">
                Ongoing and scheduled campaigns across all startups.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAllCampaigns((prev) => !prev);
              setCampaignPage(1);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs font-bold text-[#220709] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              {showAllCampaigns ? "Show Paged View" : "View All Campaigns"}
            </span>
            <ArrowRight size={13} className="text-[#590907]" />
          </button>
        </div>

        <div className="border border-[#F1E6D8] rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[#FDF4F2] border-b border-[#F3E5DE] text-[11px] font-bold text-[#590907]">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">S.No</th>
                <th className="py-3 px-3 whitespace-nowrap">Startup</th>
                <th className="py-3 px-3 whitespace-nowrap">Campaign</th>
                <th className="py-3 px-3 whitespace-nowrap">Duration</th>
                <th className="py-3 px-3 whitespace-nowrap">Platforms</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">
                  Posts
                </th>
                <th className="py-3 pl-3 pr-5 whitespace-nowrap min-w-[175px]">
                  Publishing Progress
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6EEE4] text-xs bg-white">
              {visibleCampaigns.map((row) => {
                const pct = Math.round(
                  (row.publishedPosts / Math.max(1, row.totalPosts)) * 100
                );
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-[#FCF9F4] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 font-medium text-[#7D746B] whitespace-nowrap">
                      {row.sno}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 ${row.avatarBg}`}
                        >
                          {row.startup.charAt(0).toUpperCase()}
                        </span>
                        <span className="font-bold text-[#220709]">
                          {row.startup}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 font-medium text-[#220709] whitespace-nowrap">
                      {row.campaign}
                    </td>

                    <td className="py-3.5 px-3 text-[#6B655E] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-[11px]">
                        <Calendar size={12} className="text-[#8E857D]" />
                        <span>{row.duration}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {row.platforms.map((pid) => (
                          <SocialIconBadge key={pid} id={pid} size="sm" />
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-center font-bold text-[#220709] whitespace-nowrap">
                      {row.totalPosts}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 whitespace-nowrap">
                      <div className="w-full max-w-[165px]">
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#220709] mb-1.5">
                          <span>
                            {row.publishedPosts} / {row.totalPosts}
                          </span>
                          <span className="text-[#6B655E] font-semibold">
                            {pct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#EFE5D8] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#590907] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Campaigns Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="text-xs text-[#6B655E]">
            Showing {campaignFrom} – {campaignTo} of {campaigns.length} campaigns
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous campaigns page"
              disabled={showAllCampaigns || safeCampaignPage <= 1}
              onClick={() => setCampaignPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft size={14} />
            </button>

            {Array.from({ length: campaignTotalPages }, (_, idx) => idx + 1).map(
              (pageNum) => {
                const active = !showAllCampaigns && pageNum === safeCampaignPage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    disabled={showAllCampaigns}
                    onClick={() => setCampaignPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                      active
                        ? "bg-[#590907] text-white shadow-2xs"
                        : "border border-[#E5D7C4] bg-white text-[#220709] hover:bg-[#FAF4EB]"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              }
            )}

            <button
              type="button"
              aria-label="Next campaigns page"
              disabled={
                showAllCampaigns || safeCampaignPage >= campaignTotalPages
              }
              onClick={() =>
                setCampaignPage((p) => Math.min(campaignTotalPages, p + 1))
              }
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Cross-Startup Publishing Queue (124) */}
      <div className="bg-white border border-[#EDE0D0] rounded-2xl p-4 shadow-2xs space-y-3.5">
        <div className="flex items-start gap-2.5">
          <Calendar size={16} className="text-[#590907] mt-0.5 shrink-0" />
          <div>
            <h2 className="text-[15px] font-extrabold text-[#590907] leading-snug">
              Cross-Startup Publishing Queue (
              {isQueueFiltered ? filteredQueue.length : kpiGeneratedPosts})
            </h2>
            <p className="text-xs text-[#7D746B] mt-0.5">
              All posts across startups with their approval and publishing
              status.
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div
          ref={queueFilterRef}
          className="flex flex-wrap items-center gap-2.5"
        >
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={14}
              className="text-[#8E857D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={queueSearch}
              onChange={(e) => {
                setQueueSearch(e.target.value);
                setQueuePage(1);
              }}
              placeholder="Search by post topic, campaign..."
              aria-label="Search publishing queue"
              className="w-full rounded-xl border border-[#E5D7C4] bg-white pl-9 pr-3 py-2 text-xs text-[#220709] placeholder:text-[#8E857D] outline-none focus:border-[#590907]"
            />
          </div>

          <DropdownFilter
            id="queue-startup"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={startupFilter}
            options={startupOptions}
            onChange={(val) => {
              setStartupFilter(val);
              setQueuePage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter queue by startup"
          />

          <DropdownFilter
            id="queue-campaign"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={campaignFilter}
            options={campaignOptions}
            onChange={(val) => {
              setCampaignFilter(val);
              setQueuePage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter queue by campaign"
          />

          <DropdownFilter
            id="queue-platform"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={platformFilter}
            options={platformOptions}
            onChange={(val) => {
              setPlatformFilter(val);
              setQueuePage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter queue by platform"
          />

          <DropdownFilter
            id="queue-status"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={statusFilter}
            options={statusOptions}
            onChange={(val) => {
              setStatusFilter(val);
              setQueuePage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter queue by status"
          />

          <DropdownFilter
            id="queue-date"
            openId={openDropdown}
            onToggle={(id) =>
              setOpenDropdown((prev) => (prev === id ? null : id))
            }
            value={dateFilter}
            options={dateOptions}
            onChange={(val) => {
              setDateFilter(val);
              setQueuePage(1);
              setOpenDropdown(null);
            }}
            ariaLabel="Filter queue by date range"
            leadingIcon={<Calendar size={13} />}
          />
        </div>

        {/* Queue Table */}
        <div className="border border-[#F1E6D8] rounded-2xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#FDF4F2] border-b border-[#F3E5DE] text-[11px] font-bold text-[#590907]">
                <th className="py-3 pl-5 pr-3 whitespace-nowrap">S.No</th>
                <th className="py-3 px-3 whitespace-nowrap">Startup</th>
                <th className="py-3 px-3 whitespace-nowrap">Post Topic</th>
                <th className="py-3 px-3 whitespace-nowrap">Platform</th>
                <th className="py-3 px-3 whitespace-nowrap">Approval</th>
                <th className="py-3 px-3 whitespace-nowrap">
                  Publishing Status
                </th>
                <th className="py-3 px-3 whitespace-nowrap">
                  Scheduled / Published
                </th>
                <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F6EEE4] text-xs bg-white">
              {visibleQueue.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-xs font-medium text-[#7D746B]"
                  >
                    No posts match the current filters.
                  </td>
                </tr>
              ) : (
                visibleQueue.map((row) => {
                  const statusBadge = QUEUE_STATUS_BADGE[row.publishingStatus];
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FCF9F4] transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-3 font-medium text-[#7D746B] whitespace-nowrap">
                        {row.sno}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 ${row.avatarBg}`}
                          >
                            {row.startup.charAt(0).toUpperCase()}
                          </span>
                          <span className="font-bold text-[#220709]">
                            {row.startup}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-medium text-[#220709] whitespace-nowrap">
                        {row.postTopic}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 font-semibold text-[#220709]">
                          <SocialIconBadge id={row.platformId} size="sm" />
                          <span>{row.platformLabel}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            row.approval === "Approved"
                              ? "bg-[#DCF5E6] text-[#15803D]"
                              : row.approval === "Rejected"
                                ? "bg-[#FDE2E1] text-[#B91C1C]"
                                : "bg-[#FEF3C7] text-[#B45309]"
                          }`}
                        >
                          <CheckCircle2 size={11} />
                          <span>{row.approval}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusBadge.wrap}`}
                        >
                          {statusBadge.icon}
                          <span>{row.publishingStatus}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-[11px] text-[#6B655E] whitespace-nowrap">
                        {row.scheduledAt}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {row.approval === "Pending Review" && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleModeratePost(row, "approve")}
                                className="px-2.5 py-1 rounded-lg bg-[#15803D] hover:bg-[#116430] text-white text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleModeratePost(row, "reject")}
                                className="px-2.5 py-1 rounded-lg border border-[#F5C6C5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {row.publishingStatus === "Failed" && (
                            <button
                              type="button"
                              onClick={() => handleRetryOrPublish(row)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#590907] hover:bg-[#420605] text-white text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              <RefreshCw size={11} />
                              <span>Retry</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedQueueItem(row)}
                            className="px-3 py-1 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-[11px] font-bold text-[#220709] transition-colors cursor-pointer"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Queue Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="text-xs text-[#6B655E]">
            Showing {queueFrom} – {queueTo} of{" "}
            {isQueueFiltered ? filteredQueue.length : kpiGeneratedPosts} posts
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous queue page"
              disabled={safeQueuePage <= 1}
              onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronLeft size={14} />
            </button>

            {Array.from({ length: queueTotalPages }, (_, idx) => idx + 1).map(
              (pageNum) => {
                const active = pageNum === safeQueuePage;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setQueuePage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#590907] text-white shadow-2xs"
                        : "border border-[#E5D7C4] bg-white text-[#220709] hover:bg-[#FAF4EB]"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              }
            )}

            <button
              type="button"
              aria-label="Next queue page"
              disabled={safeQueuePage >= queueTotalPages}
              onClick={() =>
                setQueuePage((p) => Math.min(queueTotalPages, p + 1))
              }
              className="w-8 h-8 rounded-lg border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] disabled:opacity-45 inline-flex items-center justify-center text-[#7D746B] cursor-pointer disabled:cursor-default"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Queue Post Quick View Modal */}
      {selectedQueueItem && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setSelectedQueueItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Publishing post details"
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#EDE0D0] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-black text-[#220709]">
                  {selectedQueueItem.postTopic}
                </h3>
                <p className="text-xs text-[#6B655E] mt-0.5">
                  {selectedQueueItem.startup} · {selectedQueueItem.campaign}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close post details"
                onClick={() => setSelectedQueueItem(null)}
                className="w-8 h-8 rounded-xl border border-[#E5D7C4] flex items-center justify-center text-[#4B0807] hover:bg-[#FAF4EB] cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            <div className="border border-[#EDE0D0] rounded-2xl p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Platform</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-[#220709]">
                  <SocialIconBadge
                    id={selectedQueueItem.platformId}
                    size="sm"
                  />
                  <span>{selectedQueueItem.platformLabel}</span>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Approval</span>
                <span className="font-bold text-[#15803D]">
                  {selectedQueueItem.approval}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Publishing Status</span>
                <span className="font-bold text-[#220709]">
                  {selectedQueueItem.publishingStatus}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#6B655E]">Scheduled / Published</span>
                <span className="font-bold text-[#220709]">
                  {selectedQueueItem.scheduledAt}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {selectedQueueItem.approval === "Pending Review" && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleModeratePost(selectedQueueItem, "approve")}
                    className="px-3.5 py-2 rounded-xl bg-[#15803D] hover:bg-[#116430] text-white text-xs font-bold cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModeratePost(selectedQueueItem, "reject")}
                    className="px-3.5 py-2 rounded-xl border border-[#F5C6C5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                </>
              )}
              {selectedQueueItem.publishingStatus !== "Published" && (
                <button
                  type="button"
                  onClick={() => handleRetryOrPublish(selectedQueueItem)}
                  className="px-4 py-2 rounded-xl bg-[#590907] hover:bg-[#420605] text-white text-xs font-bold cursor-pointer"
                >
                  {selectedQueueItem.publishingStatus === "Failed"
                    ? "Retry Publish"
                    : "Publish Now"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedQueueItem(null)}
                className="px-4 py-2 rounded-xl border border-[#E5D7C4] bg-white hover:bg-[#FAF4EB] text-xs font-bold text-[#220709] cursor-pointer"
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
